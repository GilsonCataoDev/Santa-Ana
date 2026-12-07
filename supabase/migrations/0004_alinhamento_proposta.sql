-- =============================================================================
-- Farmácia Santa Ana - Alinhamento 100% à Proposta Comercial
-- Migration: 0004_alinhamento_proposta.sql
-- =============================================================================

-- 1. WhatsApp e prefixo de CEP por filial + permissões admin em filial/zona_entrega
ALTER TABLE public.filial
  ADD COLUMN whatsapp text NOT NULL DEFAULT '5581999990000',
  ADD COLUMN cep_prefixo text;

CREATE POLICY "filial_atualizacao_admin"
  ON public.filial FOR UPDATE
  TO authenticated
  USING (
    public.meu_papel_loja() = 'admin'
    AND id = public.minha_filial_loja()
  )
  WITH CHECK (
    public.meu_papel_loja() = 'admin'
    AND id = public.minha_filial_loja()
  );

CREATE POLICY "zona_entrega_insercao_admin"
  ON public.zona_entrega FOR INSERT
  TO authenticated
  WITH CHECK (
    public.meu_papel_loja() = 'admin'
    AND filial_id = public.minha_filial_loja()
  );

CREATE POLICY "zona_entrega_atualizacao_admin"
  ON public.zona_entrega FOR UPDATE
  TO authenticated
  USING (
    public.meu_papel_loja() = 'admin'
    AND filial_id = public.minha_filial_loja()
  )
  WITH CHECK (
    public.meu_papel_loja() = 'admin'
    AND filial_id = public.minha_filial_loja()
  );

CREATE POLICY "zona_entrega_exclusao_admin"
  ON public.zona_entrega FOR DELETE
  TO authenticated
  USING (
    public.meu_papel_loja() = 'admin'
    AND filial_id = public.minha_filial_loja()
  );

-- 2. View catalogo_filial:
--    - RDC 44: remédios com receita nunca exibem preço promocional
--    - Antimicrobianos aparecem com vendavel_app = false ("Disponível apenas na loja")
--    - Controlados permanecem ocultos
CREATE OR REPLACE VIEW public.catalogo_filial AS
SELECT
  p.id AS produto_id,
  f.id AS filial_id,
  f.nome AS filial_nome,
  f.cidade AS filial_cidade,
  p.ean,
  p.nome,
  p.marca,
  p.categoria,
  p.imagem_url,
  p.tipo_regulatorio,
  p.exige_receita,
  e.qtd,
  e.preco,
  CASE WHEN p.exige_receita THEN NULL::numeric(10, 2) ELSE e.preco_promo END AS preco_promo,
  e.atualizado_em,
  p.vendavel_app
FROM public.produto p
JOIN public.estoque_filial e ON e.produto_id = p.id
JOIN public.filial f ON f.id = e.filial_id
WHERE e.qtd >= 2
  AND f.ativa = true
  AND p.tipo_regulatorio <> 'controlado'
  AND (p.vendavel_app = true OR p.tipo_regulatorio = 'antimicrobiano');

REVOKE ALL ON public.catalogo_filial FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.catalogo_filial TO anon, authenticated;

-- 3. Atualiza criar_pedido para garantir que itens com receita não recebam preco_promo
CREATE OR REPLACE FUNCTION public.criar_pedido(
  p_filial_id uuid,
  p_tipo_entrega text,
  p_forma_pagamento text,
  p_itens jsonb,
  p_endereco_id uuid DEFAULT NULL,
  p_troco_para numeric DEFAULT NULL,
  p_observacao text DEFAULT NULL
)
RETURNS public.pedido
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_cliente_id uuid := auth.uid();
  v_filial public.filial%ROWTYPE;
  v_end public.endereco%ROWTYPE;
  v_zona public.zona_entrega%ROWTYPE;
  v_item record;
  v_prod record;
  v_preco_unit numeric(10, 2);
  v_subtotal numeric(10, 2) := 0;
  v_frete numeric(10, 2) := 0;
  v_total numeric(10, 2) := 0;
  v_troco_para numeric(10, 2) := NULL;
  v_exige_receita_algum boolean := false;
  v_endereco_snapshot jsonb := NULL;
  v_status public.status_pedido;
  v_pedido public.pedido%ROWTYPE;
BEGIN
  IF v_cliente_id IS NULL THEN
    RAISE EXCEPTION 'Usuário precisa estar autenticado para finalizar o pedido.'
      USING ERRCODE = 'insufficient_privilege';
  END IF;

  IF NOT EXISTS (SELECT 1 FROM public.cliente WHERE id = v_cliente_id) THEN
    RAISE EXCEPTION 'Complete seu cadastro no Perfil antes de finalizar o pedido.'
      USING ERRCODE = 'check_violation';
  END IF;

  SELECT *
    INTO v_filial
    FROM public.filial
   WHERE id = p_filial_id
     AND ativa = true;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Filial inválida ou inativa.'
      USING ERRCODE = 'check_violation';
  END IF;

  IF p_tipo_entrega NOT IN ('entrega', 'retirada') THEN
    RAISE EXCEPTION 'Tipo de entrega inválido.'
      USING ERRCODE = 'check_violation';
  END IF;

  IF p_forma_pagamento NOT IN ('pix', 'cartao_entrega', 'dinheiro') THEN
    RAISE EXCEPTION 'Forma de pagamento inválida.'
      USING ERRCODE = 'check_violation';
  END IF;

  IF p_itens IS NULL OR jsonb_typeof(p_itens) <> 'array' OR jsonb_array_length(p_itens) = 0 THEN
    RAISE EXCEPTION 'Adicione ao menos um item ao pedido.'
      USING ERRCODE = 'check_violation';
  END IF;

  IF EXISTS (
    SELECT 1
      FROM jsonb_to_recordset(p_itens) AS x(produto_id uuid, qtd integer)
     WHERE x.produto_id IS NULL OR x.qtd IS NULL OR x.qtd <= 0
  ) THEN
    RAISE EXCEPTION 'Itens do pedido possuem produto ou quantidade inválida.'
      USING ERRCODE = 'check_violation';
  END IF;

  FOR v_item IN
    SELECT x.produto_id, sum(x.qtd)::integer AS qtd
      FROM jsonb_to_recordset(p_itens) AS x(produto_id uuid, qtd integer)
     GROUP BY x.produto_id
     ORDER BY x.produto_id
  LOOP
    SELECT
      p.id,
      p.nome,
      p.tipo_regulatorio,
      p.exige_receita,
      p.vendavel_app,
      e.qtd AS estoque_qtd,
      e.preco,
      e.preco_promo
      INTO v_prod
      FROM public.estoque_filial e
      JOIN public.produto p ON p.id = e.produto_id
     WHERE e.produto_id = v_item.produto_id
       AND e.filial_id = p_filial_id
       FOR UPDATE OF e;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'Produto indisponível na filial selecionada.'
        USING ERRCODE = 'check_violation';
    END IF;

    IF v_prod.tipo_regulatorio IN ('controlado', 'antimicrobiano') OR NOT v_prod.vendavel_app THEN
      RAISE EXCEPTION 'Produto "%" não pode ser vendido pelo aplicativo.', v_prod.nome
        USING ERRCODE = 'check_violation';
    END IF;

    IF v_prod.estoque_qtd < v_item.qtd THEN
      RAISE EXCEPTION 'Estoque insuficiente para "%". Disponível: %.', v_prod.nome, v_prod.estoque_qtd
        USING ERRCODE = 'check_violation';
    END IF;

    UPDATE public.estoque_filial
       SET qtd = qtd - v_item.qtd
     WHERE produto_id = v_item.produto_id
       AND filial_id = p_filial_id;

    v_preco_unit := CASE
      WHEN v_prod.exige_receita THEN v_prod.preco
      ELSE COALESCE(v_prod.preco_promo, v_prod.preco)
    END;
    v_subtotal := v_subtotal + round(v_preco_unit * v_item.qtd, 2);
    v_exige_receita_algum := v_exige_receita_algum OR v_prod.exige_receita;
  END LOOP;

  IF p_tipo_entrega = 'entrega' THEN
    IF p_endereco_id IS NULL THEN
      RAISE EXCEPTION 'Selecione um endereço de entrega.'
        USING ERRCODE = 'check_violation';
    END IF;

    SELECT *
      INTO v_end
      FROM public.endereco
     WHERE id = p_endereco_id
       AND cliente_id = v_cliente_id;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'Endereço não encontrado para o cliente autenticado.'
        USING ERRCODE = 'check_violation';
    END IF;

    SELECT *
      INTO v_zona
      FROM public.zona_entrega
     WHERE filial_id = p_filial_id
       AND lower(trim(bairro)) = lower(trim(v_end.bairro))
     LIMIT 1;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'O bairro "%" ainda não é atendido para entrega por "%". Escolha Retirada na loja ou outro endereço.',
        v_end.bairro, v_filial.nome
        USING ERRCODE = 'check_violation';
    END IF;

    IF v_subtotal < v_zona.pedido_minimo THEN
      RAISE EXCEPTION 'Pedido mínimo para entrega no bairro "%" é R$ %.',
        v_zona.bairro, to_char(v_zona.pedido_minimo, 'FM999990D00')
        USING ERRCODE = 'check_violation';
    END IF;

    v_frete := v_zona.taxa;
    v_endereco_snapshot := jsonb_build_object(
      'cep', v_end.cep,
      'logradouro', v_end.logradouro,
      'numero', v_end.numero,
      'bairro', v_end.bairro,
      'cidade', v_end.cidade,
      'referencia', v_end.referencia,
      'prazo_min', v_zona.prazo_min
    );
  END IF;

  v_total := v_subtotal + v_frete;

  IF p_forma_pagamento = 'dinheiro' AND p_troco_para IS NOT NULL THEN
    IF p_troco_para < v_total THEN
      RAISE EXCEPTION 'Valor para troco deve ser maior ou igual ao total do pedido.'
        USING ERRCODE = 'check_violation';
    END IF;
    v_troco_para := p_troco_para;
  END IF;

  IF v_exige_receita_algum THEN
    v_status := 'aguardando_receita';
  ELSIF p_forma_pagamento = 'pix' THEN
    v_status := 'aguardando_pagamento';
  ELSE
    v_status := 'confirmado';
  END IF;

  INSERT INTO public.pedido (
    cliente_id,
    filial_id,
    endereco_snapshot,
    tipo_entrega,
    status,
    subtotal,
    frete,
    desconto,
    total,
    forma_pagamento,
    troco_para,
    observacao
  )
  VALUES (
    v_cliente_id,
    p_filial_id,
    v_endereco_snapshot,
    p_tipo_entrega,
    v_status,
    v_subtotal,
    v_frete,
    0,
    v_total,
    p_forma_pagamento,
    v_troco_para,
    NULLIF(trim(COALESCE(p_observacao, '')), '')
  )
  RETURNING * INTO v_pedido;

  INSERT INTO public.item_pedido (
    pedido_id,
    produto_id,
    nome_snapshot,
    qtd,
    preco_unit,
    exige_receita
  )
  SELECT
    v_pedido.id,
    agg.produto_id,
    p.nome,
    agg.qtd,
    CASE
      WHEN p.exige_receita THEN e.preco
      ELSE COALESCE(e.preco_promo, e.preco)
    END,
    p.exige_receita
  FROM (
    SELECT x.produto_id, sum(x.qtd)::integer AS qtd
      FROM jsonb_to_recordset(p_itens) AS x(produto_id uuid, qtd integer)
     GROUP BY x.produto_id
  ) agg
  JOIN public.produto p ON p.id = agg.produto_id
  JOIN public.estoque_filial e ON e.produto_id = agg.produto_id AND e.filial_id = p_filial_id;

  RETURN v_pedido;
END;
$$;

REVOKE ALL ON FUNCTION public.criar_pedido(uuid, text, text, jsonb, uuid, numeric, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.criar_pedido(uuid, text, text, jsonb, uuid, numeric, text) TO authenticated;

-- 4. Retenção LGPD de 6 meses para receitas + rotina de expurgo
ALTER TABLE public.receita
  ALTER COLUMN expira_em SET DEFAULT (now() + interval '6 months');

UPDATE public.receita
   SET expira_em = now() + interval '6 months'
 WHERE expira_em IS NULL;

CREATE OR REPLACE FUNCTION public.avaliar_receita(
  p_receita_id uuid,
  p_decisao public.status_receita,
  p_motivo text DEFAULT NULL,
  p_expira_em timestamptz DEFAULT NULL
)
RETURNS public.receita
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_receita public.receita%ROWTYPE;
  v_pedido public.pedido%ROWTYPE;
  v_motivo text := NULLIF(trim(COALESCE(p_motivo, '')), '');
BEGIN
  SELECT r.*
    INTO v_receita
    FROM public.receita r
   WHERE r.id = p_receita_id
     FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Receita não encontrada.'
      USING ERRCODE = 'check_violation';
  END IF;

  SELECT *
    INTO v_pedido
    FROM public.pedido
   WHERE id = v_receita.pedido_id
     FOR UPDATE;

  IF NOT public.eh_farmaceutico_da_filial(v_pedido.filial_id) THEN
    RAISE EXCEPTION 'Apenas o farmacêutico da filial pode validar esta receita.'
      USING ERRCODE = 'insufficient_privilege';
  END IF;

  IF p_decisao NOT IN ('aprovada', 'rejeitada', 'ajuste_solicitado') THEN
    RAISE EXCEPTION 'Decisão de receita inválida.'
      USING ERRCODE = 'check_violation';
  END IF;

  IF p_decisao IN ('rejeitada', 'ajuste_solicitado') AND v_motivo IS NULL THEN
    RAISE EXCEPTION 'Informe o motivo da decisão.'
      USING ERRCODE = 'check_violation';
  END IF;

  UPDATE public.receita
     SET status = p_decisao,
         farmaceutico_id = auth.uid(),
         motivo = v_motivo,
         validada_em = CASE WHEN p_decisao = 'aprovada' THEN now() ELSE NULL END,
         expira_em = COALESCE(p_expira_em, expira_em, now() + interval '6 months')
   WHERE id = p_receita_id
   RETURNING * INTO v_receita;

  IF v_pedido.status = 'aguardando_receita' THEN
    IF p_decisao = 'aprovada' THEN
      UPDATE public.pedido
         SET status = CASE
                        WHEN forma_pagamento = 'pix' THEN 'aguardando_pagamento'::public.status_pedido
                        ELSE 'confirmado'::public.status_pedido
                      END
       WHERE id = v_pedido.id;
    ELSIF p_decisao = 'rejeitada' THEN
      UPDATE public.pedido
         SET status = 'cancelado'
       WHERE id = v_pedido.id;
    END IF;
  END IF;

  RETURN v_receita;
END;
$$;

CREATE OR REPLACE FUNCTION public.expurgar_receitas_expiradas()
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, storage
AS $$
DECLARE
  v_total integer := 0;
BEGIN
  DELETE FROM storage.objects o
   USING public.receita r
   WHERE o.bucket_id = 'receitas'
     AND o.name = r.storage_path
     AND r.expira_em IS NOT NULL
     AND r.expira_em <= now();

  WITH removidas AS (
    DELETE FROM public.receita
     WHERE expira_em IS NOT NULL
       AND expira_em <= now()
    RETURNING id
  )
  SELECT count(*)::integer INTO v_total FROM removidas;

  RETURN v_total;
END;
$$;

REVOKE ALL ON FUNCTION public.expurgar_receitas_expiradas() FROM PUBLIC, anon, authenticated;

-- 5. RPC de resumo mensal para o admin da filial (Proposta pág. 6)
CREATE OR REPLACE FUNCTION public.resumo_mensal_filial(
  p_filial_id uuid,
  p_ano integer,
  p_mes integer
)
RETURNS TABLE (
  total_pedidos bigint,
  pedidos_concluidos bigint,
  pedidos_cancelados bigint,
  faturamento_bruto numeric,
  ticket_medio numeric
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_inicio timestamptz;
  v_fim timestamptz;
BEGIN
  IF public.meu_papel_loja() IS DISTINCT FROM 'admin'
     OR public.minha_filial_loja() IS DISTINCT FROM p_filial_id THEN
    RAISE EXCEPTION 'Apenas o admin da filial pode consultar o resumo mensal.'
      USING ERRCODE = 'insufficient_privilege';
  END IF;

  IF p_mes < 1 OR p_mes > 12 OR p_ano < 2020 OR p_ano > 2100 THEN
    RAISE EXCEPTION 'Mês ou ano inválido.'
      USING ERRCODE = 'check_violation';
  END IF;

  v_inicio := make_timestamptz(p_ano, p_mes, 1, 0, 0, 0, 'America/Recife');
  v_fim := v_inicio + interval '1 month';

  RETURN QUERY
  SELECT
    count(*)::bigint AS total_pedidos,
    count(*) FILTER (WHERE p.status IN ('entregue', 'retirado'))::bigint AS pedidos_concluidos,
    count(*) FILTER (WHERE p.status IN ('cancelado', 'expirado'))::bigint AS pedidos_cancelados,
    COALESCE(sum(p.total) FILTER (WHERE p.status NOT IN ('cancelado', 'expirado')), 0)::numeric(12, 2) AS faturamento_bruto,
    COALESCE(round(avg(p.total) FILTER (WHERE p.status NOT IN ('cancelado', 'expirado')), 2), 0)::numeric(12, 2) AS ticket_medio
  FROM public.pedido p
  WHERE p.filial_id = p_filial_id
    AND p.created_at >= v_inicio
    AND p.created_at < v_fim;
END;
$$;

REVOKE ALL ON FUNCTION public.resumo_mensal_filial(uuid, integer, integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.resumo_mensal_filial(uuid, integer, integer) TO authenticated;
