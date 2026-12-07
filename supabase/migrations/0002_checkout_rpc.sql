-- =============================================================================
-- Farmácia Santa Ana - Checkout Transacional (RPC criar_pedido)
-- Migration: 0002_checkout_rpc.sql
-- =============================================================================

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

  -- Valida e reserva estoque em ordem determinística de produto_id para evitar deadlocks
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

    v_preco_unit := COALESCE(v_prod.preco_promo, v_prod.preco);
    v_subtotal := v_subtotal + round(v_preco_unit * v_item.qtd, 2);
    v_exige_receita_algum := v_exige_receita_algum OR v_prod.exige_receita;
  END LOOP;

  -- Cálculo de entrega/zona no servidor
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
    COALESCE(e.preco_promo, e.preco),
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
