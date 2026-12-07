-- =============================================================================
-- Farmácia Santa Ana - Realtime em Pagamentos e Expiração Automática
-- Migration: 0005_pix_expiracao_e_pdv.sql
-- =============================================================================

-- 1. Realtime na tabela pagamento para confirmar Pix ao vivo na tela do cliente
ALTER PUBLICATION supabase_realtime ADD TABLE public.pagamento;

-- 2. Rotina para expirar pedidos Pix ou aguardando receita vencidos
--    Ao mudar status -> 'expirado', trg_estornar_estoque_cancelamento estorna o estoque
--    e trg_registrar_evento_pedido grava a auditoria automaticamente.
CREATE OR REPLACE FUNCTION public.expirar_pedidos_pendentes(
  p_min_pix integer DEFAULT 30,
  p_horas_receita integer DEFAULT 24
)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_total integer := 0;
BEGIN
  IF p_min_pix <= 0 OR p_horas_receita <= 0 THEN
    RAISE EXCEPTION 'Limites de expiração devem ser positivos.'
      USING ERRCODE = 'check_violation';
  END IF;

  WITH expirados AS (
    UPDATE public.pedido
       SET status = 'expirado'
     WHERE (
       status = 'aguardando_pagamento'
       AND forma_pagamento = 'pix'
       AND created_at < now() - make_interval(mins => p_min_pix)
     )
     OR (
       status = 'aguardando_receita'
       AND created_at < now() - make_interval(hours => p_horas_receita)
     )
    RETURNING id
  )
  SELECT count(*)::integer INTO v_total FROM expirados;

  RETURN v_total;
END;
$$;

REVOKE ALL ON FUNCTION public.expirar_pedidos_pendentes(integer, integer) FROM PUBLIC, anon, authenticated;
