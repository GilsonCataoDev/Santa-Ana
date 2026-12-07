-- =============================================================================
-- Farmácia Santa Ana - Operação do Painel, Receitas e Estorno de Estoque
-- Migration: 0003_operacao_e_receitas.sql
-- =============================================================================

-- 1. Idempotência de pagamentos por gateway + gateway_id
CREATE UNIQUE INDEX idx_pagamento_gateway_id_unico
  ON public.pagamento (gateway, gateway_id)
  WHERE gateway_id IS NOT NULL;

-- 2. Realtime também na tabela receita (painel do farmacêutico e cliente)
ALTER PUBLICATION supabase_realtime ADD TABLE public.receita;

-- 3. Trigger única para estornar estoque ao cancelar ou expirar pedido
CREATE OR REPLACE FUNCTION public.estornar_estoque_cancelamento()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF OLD.status NOT IN ('cancelado', 'expirado')
     AND NEW.status IN ('cancelado', 'expirado') THEN
    UPDATE public.estoque_filial e
       SET qtd = e.qtd + ip.qtd
      FROM public.item_pedido ip
     WHERE ip.pedido_id = NEW.id
       AND e.produto_id = ip.produto_id
       AND e.filial_id = NEW.filial_id;
  END IF;

  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_estornar_estoque_cancelamento
  AFTER UPDATE OF status
  ON public.pedido
  FOR EACH ROW
  EXECUTE FUNCTION public.estornar_estoque_cancelamento();

-- 4. RPC: registrar acesso do farmacêutico à receita (auditoria LGPD/sanitária)
CREATE OR REPLACE FUNCTION public.registrar_acesso_receita(p_receita_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_filial_id uuid;
BEGIN
  SELECT p.filial_id
    INTO v_filial_id
    FROM public.receita r
    JOIN public.pedido p ON p.id = r.pedido_id
   WHERE r.id = p_receita_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Receita não encontrada.'
      USING ERRCODE = 'check_violation';
  END IF;

  IF NOT public.eh_farmaceutico_da_filial(v_filial_id) THEN
    RAISE EXCEPTION 'Apenas o farmacêutico da filial pode acessar receitas.'
      USING ERRCODE = 'insufficient_privilege';
  END IF;

  INSERT INTO public.log_acesso_receita (receita_id, usuario_id)
  VALUES (p_receita_id, auth.uid());
END;
$$;

-- 5. RPC: farmacêutico avalia receita (aprovada | rejeitada | ajuste_solicitado)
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
         expira_em = p_expira_em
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

-- 6. RPC: conferência física da receita na entrega/retirada (sem expor imagem ao entregador)
CREATE OR REPLACE FUNCTION public.confirmar_conferencia_receita_entrega(p_pedido_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_pedido public.pedido%ROWTYPE;
BEGIN
  SELECT *
    INTO v_pedido
    FROM public.pedido
   WHERE id = p_pedido_id
     FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Pedido não encontrado.'
      USING ERRCODE = 'check_violation';
  END IF;

  IF public.minha_filial_loja() IS DISTINCT FROM v_pedido.filial_id THEN
    RAISE EXCEPTION 'Usuário sem permissão para conferir receita deste pedido.'
      USING ERRCODE = 'insufficient_privilege';
  END IF;

  IF NOT EXISTS (
    SELECT 1
      FROM public.receita
     WHERE pedido_id = p_pedido_id
       AND status = 'aprovada'
  ) THEN
    RAISE EXCEPTION 'Não há receita aprovada pelo farmacêutico para este pedido.'
      USING ERRCODE = 'check_violation';
  END IF;

  UPDATE public.receita
     SET conferida_entrega = true
   WHERE pedido_id = p_pedido_id
     AND status = 'aprovada';
END;
$$;

-- 7. RPC: avanço seguro de status do pedido no painel da loja
CREATE OR REPLACE FUNCTION public.avancar_status_pedido(
  p_pedido_id uuid,
  p_novo_status public.status_pedido
)
RETURNS public.pedido
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_pedido public.pedido%ROWTYPE;
  v_papel public.papel_loja;
BEGIN
  SELECT *
    INTO v_pedido
    FROM public.pedido
   WHERE id = p_pedido_id
     FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Pedido não encontrado.'
      USING ERRCODE = 'check_violation';
  END IF;

  IF public.minha_filial_loja() IS DISTINCT FROM v_pedido.filial_id THEN
    RAISE EXCEPTION 'Pedido não pertence à sua filial.'
      USING ERRCODE = 'insufficient_privilege';
  END IF;

  v_papel := public.meu_papel_loja();

  IF v_papel = 'entregador' AND p_novo_status NOT IN ('saiu_para_entrega', 'entregue') THEN
    RAISE EXCEPTION 'Entregador só pode registrar saída para entrega ou entrega concluída.'
      USING ERRCODE = 'insufficient_privilege';
  END IF;

  IF v_pedido.status IN ('entregue', 'retirado', 'cancelado', 'expirado') THEN
    RAISE EXCEPTION 'Pedidos finalizados ou cancelados não podem ser alterados.'
      USING ERRCODE = 'check_violation';
  END IF;

  IF v_pedido.status = 'aguardando_receita'
     AND p_novo_status NOT IN ('cancelado', 'expirado')
     AND NOT EXISTS (
       SELECT 1
         FROM public.receita
        WHERE pedido_id = p_pedido_id
          AND status = 'aprovada'
     ) THEN
    RAISE EXCEPTION 'O pedido aguarda aprovação da receita pelo farmacêutico.'
      USING ERRCODE = 'check_violation';
  END IF;

  IF p_novo_status IN ('entregue', 'retirado')
     AND EXISTS (
       SELECT 1
         FROM public.item_pedido
        WHERE pedido_id = p_pedido_id
          AND exige_receita = true
     )
     AND NOT EXISTS (
       SELECT 1
         FROM public.receita
        WHERE pedido_id = p_pedido_id
          AND status = 'aprovada'
          AND conferida_entrega = true
     ) THEN
    RAISE EXCEPTION 'Confirme a conferência da receita física antes de concluir a entrega/retirada.'
      USING ERRCODE = 'check_violation';
  END IF;

  UPDATE public.pedido
     SET status = p_novo_status
   WHERE id = p_pedido_id
   RETURNING * INTO v_pedido;

  RETURN v_pedido;
END;
$$;

-- 8. Permissões explícitas das novas RPCs
REVOKE ALL ON FUNCTION public.registrar_acesso_receita(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.registrar_acesso_receita(uuid) TO authenticated;

REVOKE ALL ON FUNCTION public.avaliar_receita(uuid, public.status_receita, text, timestamptz) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.avaliar_receita(uuid, public.status_receita, text, timestamptz) TO authenticated;

REVOKE ALL ON FUNCTION public.confirmar_conferencia_receita_entrega(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.confirmar_conferencia_receita_entrega(uuid) TO authenticated;

REVOKE ALL ON FUNCTION public.avancar_status_pedido(uuid, public.status_pedido) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.avancar_status_pedido(uuid, public.status_pedido) TO authenticated;
