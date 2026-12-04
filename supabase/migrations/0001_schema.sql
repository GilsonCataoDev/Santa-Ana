-- =============================================================================
-- Farmácia Santa Ana - Schema Inicial
-- Migration: 0001_schema.sql
-- =============================================================================

-- 1. Enums
CREATE TYPE public.tipo_regulatorio AS ENUM (
  'livre',
  'mip',
  'tarja_vermelha',
  'antimicrobiano',
  'controlado'
);

CREATE TYPE public.status_pedido AS ENUM (
  'criado',
  'aguardando_receita',
  'aguardando_pagamento',
  'confirmado',
  'em_separacao',
  'pronto',
  'saiu_para_entrega',
  'entregue',
  'aguardando_retirada',
  'retirado',
  'cancelado',
  'expirado'
);

CREATE TYPE public.status_receita AS ENUM (
  'pendente',
  'aprovada',
  'rejeitada',
  'ajuste_solicitado'
);

CREATE TYPE public.papel_loja AS ENUM (
  'atendente',
  'farmaceutico',
  'entregador',
  'admin'
);

-- 2. Tabelas base
CREATE TABLE public.filial (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  nome text NOT NULL,
  cnpj text NOT NULL UNIQUE,
  afe text NOT NULL,
  farmaceutico_nome text NOT NULL,
  crf text NOT NULL,
  endereco text NOT NULL,
  cidade text NOT NULL,
  lat double precision,
  lng double precision,
  horarios jsonb NOT NULL DEFAULT '{}'::jsonb,
  ativa boolean NOT NULL DEFAULT true
);

CREATE TABLE public.zona_entrega (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  filial_id uuid NOT NULL REFERENCES public.filial(id) ON DELETE CASCADE,
  bairro text NOT NULL,
  cidade text NOT NULL,
  taxa numeric(10, 2) NOT NULL CHECK (taxa >= 0),
  prazo_min integer NOT NULL CHECK (prazo_min > 0),
  pedido_minimo numeric(10, 2) NOT NULL DEFAULT 0 CHECK (pedido_minimo >= 0),
  UNIQUE (filial_id, bairro, cidade)
);

CREATE TABLE public.cliente (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  nome text NOT NULL,
  telefone text NOT NULL,
  cpf text,
  consentimentos jsonb NOT NULL DEFAULT '{}'::jsonb
);

CREATE UNIQUE INDEX idx_cliente_cpf_unico
  ON public.cliente (cpf)
  WHERE cpf IS NOT NULL;

CREATE TABLE public.endereco (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  cliente_id uuid NOT NULL REFERENCES public.cliente(id) ON DELETE CASCADE,
  cep text NOT NULL,
  logradouro text NOT NULL,
  numero text NOT NULL,
  bairro text NOT NULL,
  cidade text NOT NULL,
  referencia text,
  lat double precision,
  lng double precision
);

CREATE TABLE public.produto (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  ean text NOT NULL UNIQUE,
  nome text NOT NULL,
  marca text NOT NULL,
  categoria text NOT NULL,
  imagem_url text,
  tipo_regulatorio public.tipo_regulatorio NOT NULL DEFAULT 'livre',
  exige_receita boolean NOT NULL DEFAULT false,
  vendavel_app boolean NOT NULL DEFAULT true,
  CONSTRAINT chk_produto_exige_receita_regulatorio CHECK (
    tipo_regulatorio NOT IN ('tarja_vermelha', 'antimicrobiano', 'controlado')
    OR exige_receita = true
  ),
  CONSTRAINT chk_produto_restrito_nao_vendavel_app CHECK (
    tipo_regulatorio NOT IN ('antimicrobiano', 'controlado')
    OR vendavel_app = false
  )
);

CREATE TABLE public.estoque_filial (
  produto_id uuid NOT NULL REFERENCES public.produto(id) ON DELETE CASCADE,
  filial_id uuid NOT NULL REFERENCES public.filial(id) ON DELETE CASCADE,
  qtd integer NOT NULL DEFAULT 0 CHECK (qtd >= 0),
  preco numeric(10, 2) NOT NULL CHECK (preco >= 0),
  preco_promo numeric(10, 2) CHECK (preco_promo IS NULL OR preco_promo >= 0),
  atualizado_em timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (produto_id, filial_id)
);

CREATE TABLE public.usuario_loja (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  filial_id uuid NOT NULL REFERENCES public.filial(id) ON DELETE RESTRICT,
  papel public.papel_loja NOT NULL,
  nome text NOT NULL
);

CREATE TABLE public.pedido (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  numero bigint GENERATED ALWAYS AS IDENTITY UNIQUE NOT NULL,
  cliente_id uuid NOT NULL REFERENCES public.cliente(id) ON DELETE RESTRICT,
  filial_id uuid NOT NULL REFERENCES public.filial(id) ON DELETE RESTRICT,
  endereco_snapshot jsonb,
  tipo_entrega text NOT NULL CHECK (tipo_entrega IN ('entrega', 'retirada')),
  status public.status_pedido NOT NULL DEFAULT 'criado',
  subtotal numeric(10, 2) NOT NULL CHECK (subtotal >= 0),
  frete numeric(10, 2) NOT NULL DEFAULT 0 CHECK (frete >= 0),
  desconto numeric(10, 2) NOT NULL DEFAULT 0 CHECK (desconto >= 0),
  total numeric(10, 2) NOT NULL CHECK (total >= 0),
  forma_pagamento text NOT NULL CHECK (forma_pagamento IN ('pix', 'cartao_entrega', 'dinheiro')),
  troco_para numeric(10, 2) CHECK (troco_para IS NULL OR troco_para >= 0),
  observacao text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.item_pedido (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  pedido_id uuid NOT NULL REFERENCES public.pedido(id) ON DELETE CASCADE,
  produto_id uuid NOT NULL REFERENCES public.produto(id) ON DELETE RESTRICT,
  nome_snapshot text NOT NULL,
  qtd integer NOT NULL CHECK (qtd > 0),
  preco_unit numeric(10, 2) NOT NULL CHECK (preco_unit >= 0),
  exige_receita boolean NOT NULL DEFAULT false
);

CREATE TABLE public.receita (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  pedido_id uuid NOT NULL REFERENCES public.pedido(id) ON DELETE CASCADE,
  cliente_id uuid NOT NULL REFERENCES public.cliente(id) ON DELETE RESTRICT,
  storage_path text NOT NULL,
  status public.status_receita NOT NULL DEFAULT 'pendente',
  farmaceutico_id uuid REFERENCES public.usuario_loja(id) ON DELETE SET NULL,
  motivo text,
  validada_em timestamptz,
  conferida_entrega boolean NOT NULL DEFAULT false,
  expira_em timestamptz
);

CREATE TABLE public.pagamento (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  pedido_id uuid NOT NULL REFERENCES public.pedido(id) ON DELETE CASCADE,
  gateway text NOT NULL,
  gateway_id text,
  status text NOT NULL,
  valor numeric(10, 2) NOT NULL CHECK (valor >= 0),
  payload jsonb NOT NULL DEFAULT '{}'::jsonb
);

CREATE TABLE public.evento_pedido (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  pedido_id uuid NOT NULL REFERENCES public.pedido(id) ON DELETE CASCADE,
  de public.status_pedido,
  para public.status_pedido NOT NULL,
  usuario_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.log_acesso_receita (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  receita_id uuid NOT NULL REFERENCES public.receita(id) ON DELETE CASCADE,
  usuario_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- 3. Índices úteis
CREATE INDEX idx_zona_entrega_filial ON public.zona_entrega (filial_id);
CREATE INDEX idx_endereco_cliente ON public.endereco (cliente_id);
CREATE INDEX idx_estoque_filial_filial ON public.estoque_filial (filial_id);
CREATE INDEX idx_pedido_filial_status_data ON public.pedido (filial_id, status, created_at DESC);
CREATE INDEX idx_pedido_cliente_data ON public.pedido (cliente_id, created_at DESC);
CREATE INDEX idx_item_pedido_pedido ON public.item_pedido (pedido_id);
CREATE INDEX idx_receita_pedido ON public.receita (pedido_id);
CREATE INDEX idx_receita_storage_path ON public.receita (storage_path);
CREATE INDEX idx_pagamento_pedido ON public.pagamento (pedido_id);
CREATE INDEX idx_evento_pedido_pedido_data ON public.evento_pedido (pedido_id, created_at DESC);
CREATE INDEX idx_log_acesso_receita_receita ON public.log_acesso_receita (receita_id);

-- 4. Regras de negócio no banco (Triggers)

-- 4.1 Bloqueia produtos 'controlado' e 'antimicrobiano' em item_pedido
CREATE OR REPLACE FUNCTION public.bloquear_produto_restrito_item_pedido()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE
  v_tipo public.tipo_regulatorio;
BEGIN
  SELECT tipo_regulatorio
    INTO v_tipo
    FROM public.produto
   WHERE id = NEW.produto_id;

  IF v_tipo IN ('controlado', 'antimicrobiano') THEN
    RAISE EXCEPTION
      'Produto com tipo regulatório "%" não pode ser vendido pelo aplicativo.',
      v_tipo
      USING ERRCODE = 'check_violation';
  END IF;

  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_bloquear_produto_restrito_item_pedido
  BEFORE INSERT OR UPDATE OF produto_id
  ON public.item_pedido
  FOR EACH ROW
  EXECUTE FUNCTION public.bloquear_produto_restrito_item_pedido();

-- 4.2 Auditoria de mudança de status do pedido
CREATE OR REPLACE FUNCTION public.registrar_evento_pedido()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    INSERT INTO public.evento_pedido (pedido_id, de, para, usuario_id)
    VALUES (NEW.id, NULL, NEW.status, auth.uid());
  ELSIF TG_OP = 'UPDATE' AND OLD.status IS DISTINCT FROM NEW.status THEN
    INSERT INTO public.evento_pedido (pedido_id, de, para, usuario_id)
    VALUES (NEW.id, OLD.status, NEW.status, auth.uid());
  END IF;

  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_registrar_evento_pedido
  AFTER INSERT OR UPDATE OF status
  ON public.pedido
  FOR EACH ROW
  EXECUTE FUNCTION public.registrar_evento_pedido();

-- 4.3 Atualiza automaticamente atualizado_em em estoque_filial
CREATE OR REPLACE FUNCTION public.atualizar_timestamp_estoque_filial()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  NEW.atualizado_em := now();
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_atualizar_timestamp_estoque_filial
  BEFORE UPDATE ON public.estoque_filial
  FOR EACH ROW
  EXECUTE FUNCTION public.atualizar_timestamp_estoque_filial();

-- 4.4 Protege campos sensíveis do pedido contra alteração direta pelo cliente
CREATE OR REPLACE FUNCTION public.proteger_campos_pedido_cliente()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF auth.role() = 'authenticated'
     AND public.minha_filial_loja() IS DISTINCT FROM OLD.filial_id THEN
    IF NEW.cliente_id IS DISTINCT FROM OLD.cliente_id
       OR NEW.filial_id IS DISTINCT FROM OLD.filial_id
       OR NEW.subtotal IS DISTINCT FROM OLD.subtotal
       OR NEW.frete IS DISTINCT FROM OLD.frete
       OR NEW.desconto IS DISTINCT FROM OLD.desconto
       OR NEW.total IS DISTINCT FROM OLD.total
       OR NEW.forma_pagamento IS DISTINCT FROM OLD.forma_pagamento
       OR NEW.tipo_entrega IS DISTINCT FROM OLD.tipo_entrega
       OR NEW.endereco_snapshot IS DISTINCT FROM OLD.endereco_snapshot
       OR NEW.created_at IS DISTINCT FROM OLD.created_at THEN
      RAISE EXCEPTION 'Cliente não pode alterar valores ou dados estruturais do pedido.'
        USING ERRCODE = 'insufficient_privilege';
    END IF;

    IF NEW.status IS DISTINCT FROM OLD.status
       AND (
         OLD.status NOT IN ('criado', 'aguardando_receita', 'aguardando_pagamento')
         OR NEW.status <> 'cancelado'
       ) THEN
      RAISE EXCEPTION 'Cliente só pode cancelar pedidos ainda não confirmados.'
        USING ERRCODE = 'insufficient_privilege';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_proteger_campos_pedido_cliente
  BEFORE UPDATE ON public.pedido
  FOR EACH ROW
  EXECUTE FUNCTION public.proteger_campos_pedido_cliente();

-- 5. View pública do catálogo por filial
-- Regra: só aparece se vendavel_app = true, qtd >= 2, filial ativa e não restrito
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
  e.preco_promo,
  e.atualizado_em
FROM public.produto p
JOIN public.estoque_filial e ON e.produto_id = p.id
JOIN public.filial f ON f.id = e.filial_id
WHERE p.vendavel_app = true
  AND e.qtd >= 2
  AND f.ativa = true
  AND p.tipo_regulatorio NOT IN ('controlado', 'antimicrobiano');

REVOKE ALL ON public.catalogo_filial FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.catalogo_filial TO anon, authenticated;

-- 6. Funções auxiliares para RLS
CREATE OR REPLACE FUNCTION public.minha_filial_loja()
RETURNS uuid
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT filial_id
    FROM public.usuario_loja
   WHERE id = auth.uid()
   LIMIT 1;
$$;

CREATE OR REPLACE FUNCTION public.meu_papel_loja()
RETURNS public.papel_loja
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT papel
    FROM public.usuario_loja
   WHERE id = auth.uid()
   LIMIT 1;
$$;

CREATE OR REPLACE FUNCTION public.eh_farmaceutico_da_filial(p_filial_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
      FROM public.usuario_loja ul
     WHERE ul.id = auth.uid()
       AND ul.filial_id = p_filial_id
       AND ul.papel = 'farmaceutico'
  );
$$;

-- 7. Row Level Security (RLS) em TODAS as tabelas
ALTER TABLE public.filial ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.zona_entrega ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cliente ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.endereco ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.produto ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.estoque_filial ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.usuario_loja ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pedido ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.item_pedido ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.receita ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pagamento ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.evento_pedido ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.log_acesso_receita ENABLE ROW LEVEL SECURITY;

-- filial
CREATE POLICY "filial_leitura_publica_ativas"
  ON public.filial FOR SELECT
  TO anon, authenticated
  USING (ativa = true);

CREATE POLICY "filial_leitura_equipe"
  ON public.filial FOR SELECT
  TO authenticated
  USING (id = public.minha_filial_loja());

-- zona_entrega
CREATE POLICY "zona_entrega_leitura_publica"
  ON public.zona_entrega FOR SELECT
  TO anon, authenticated
  USING (
    EXISTS (
      SELECT 1
        FROM public.filial f
       WHERE f.id = filial_id
         AND f.ativa = true
    )
  );

CREATE POLICY "zona_entrega_leitura_equipe"
  ON public.zona_entrega FOR SELECT
  TO authenticated
  USING (filial_id = public.minha_filial_loja());

-- cliente
CREATE POLICY "cliente_leitura_proprio"
  ON public.cliente FOR SELECT
  TO authenticated
  USING (id = auth.uid());

CREATE POLICY "cliente_insercao_proprio"
  ON public.cliente FOR INSERT
  TO authenticated
  WITH CHECK (id = auth.uid());

CREATE POLICY "cliente_atualizacao_proprio"
  ON public.cliente FOR UPDATE
  TO authenticated
  USING (id = auth.uid())
  WITH CHECK (id = auth.uid());

CREATE POLICY "cliente_leitura_equipe_pedidos_filial"
  ON public.cliente FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1
        FROM public.pedido p
       WHERE p.cliente_id = cliente.id
         AND p.filial_id = public.minha_filial_loja()
    )
  );

-- endereco
CREATE POLICY "endereco_gerenciamento_proprio"
  ON public.endereco FOR ALL
  TO authenticated
  USING (cliente_id = auth.uid())
  WITH CHECK (cliente_id = auth.uid());

-- produto (catálogo público usa a view catalogo_filial)
CREATE POLICY "produto_leitura_equipe"
  ON public.produto FOR SELECT
  TO authenticated
  USING (public.minha_filial_loja() IS NOT NULL);

CREATE POLICY "produto_escrita_admin"
  ON public.produto FOR INSERT
  TO authenticated
  WITH CHECK (public.meu_papel_loja() = 'admin');

CREATE POLICY "produto_atualizacao_admin"
  ON public.produto FOR UPDATE
  TO authenticated
  USING (public.meu_papel_loja() = 'admin')
  WITH CHECK (public.meu_papel_loja() = 'admin');

-- estoque_filial (catálogo público usa a view catalogo_filial)
CREATE POLICY "estoque_filial_leitura_equipe"
  ON public.estoque_filial FOR SELECT
  TO authenticated
  USING (filial_id = public.minha_filial_loja());

CREATE POLICY "estoque_filial_insercao_admin"
  ON public.estoque_filial FOR INSERT
  TO authenticated
  WITH CHECK (
    public.meu_papel_loja() = 'admin'
    AND filial_id = public.minha_filial_loja()
  );

CREATE POLICY "estoque_filial_atualizacao_admin"
  ON public.estoque_filial FOR UPDATE
  TO authenticated
  USING (
    public.meu_papel_loja() = 'admin'
    AND filial_id = public.minha_filial_loja()
  )
  WITH CHECK (
    public.meu_papel_loja() = 'admin'
    AND filial_id = public.minha_filial_loja()
  );

-- usuario_loja
CREATE POLICY "usuario_loja_leitura_proprio"
  ON public.usuario_loja FOR SELECT
  TO authenticated
  USING (id = auth.uid());

CREATE POLICY "usuario_loja_leitura_admin_filial"
  ON public.usuario_loja FOR SELECT
  TO authenticated
  USING (
    public.meu_papel_loja() = 'admin'
    AND filial_id = public.minha_filial_loja()
  );

-- pedido
CREATE POLICY "pedido_leitura_cliente"
  ON public.pedido FOR SELECT
  TO authenticated
  USING (cliente_id = auth.uid());

CREATE POLICY "pedido_insercao_cliente"
  ON public.pedido FOR INSERT
  TO authenticated
  WITH CHECK (
    cliente_id = auth.uid()
    AND status IN ('criado', 'aguardando_receita', 'aguardando_pagamento')
  );

CREATE POLICY "pedido_atualizacao_cliente"
  ON public.pedido FOR UPDATE
  TO authenticated
  USING (
    cliente_id = auth.uid()
    AND status IN ('criado', 'aguardando_receita', 'aguardando_pagamento')
  )
  WITH CHECK (
    cliente_id = auth.uid()
    AND status IN ('criado', 'aguardando_receita', 'aguardando_pagamento', 'cancelado')
  );

CREATE POLICY "pedido_leitura_equipe_filial"
  ON public.pedido FOR SELECT
  TO authenticated
  USING (filial_id = public.minha_filial_loja());

CREATE POLICY "pedido_atualizacao_equipe_filial"
  ON public.pedido FOR UPDATE
  TO authenticated
  USING (filial_id = public.minha_filial_loja())
  WITH CHECK (filial_id = public.minha_filial_loja());

-- item_pedido
CREATE POLICY "item_pedido_leitura_cliente"
  ON public.item_pedido FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1
        FROM public.pedido p
       WHERE p.id = item_pedido.pedido_id
         AND p.cliente_id = auth.uid()
    )
  );

CREATE POLICY "item_pedido_insercao_cliente"
  ON public.item_pedido FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1
        FROM public.pedido p
       WHERE p.id = item_pedido.pedido_id
         AND p.cliente_id = auth.uid()
         AND p.status IN ('criado', 'aguardando_receita', 'aguardando_pagamento')
    )
  );

CREATE POLICY "item_pedido_leitura_equipe_filial"
  ON public.item_pedido FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1
        FROM public.pedido p
       WHERE p.id = item_pedido.pedido_id
         AND p.filial_id = public.minha_filial_loja()
    )
  );

-- receita (só cliente dono ou farmacêutico da filial do pedido)
CREATE POLICY "receita_leitura_cliente"
  ON public.receita FOR SELECT
  TO authenticated
  USING (cliente_id = auth.uid());

CREATE POLICY "receita_insercao_cliente"
  ON public.receita FOR INSERT
  TO authenticated
  WITH CHECK (
    cliente_id = auth.uid()
    AND EXISTS (
      SELECT 1
        FROM public.pedido p
       WHERE p.id = receita.pedido_id
         AND p.cliente_id = auth.uid()
    )
  );

CREATE POLICY "receita_atualizacao_cliente_pendente"
  ON public.receita FOR UPDATE
  TO authenticated
  USING (
    cliente_id = auth.uid()
    AND status IN ('pendente', 'ajuste_solicitado')
  )
  WITH CHECK (
    cliente_id = auth.uid()
    AND status IN ('pendente', 'ajuste_solicitado')
  );

CREATE POLICY "receita_leitura_farmaceutico_filial"
  ON public.receita FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1
        FROM public.pedido p
       WHERE p.id = receita.pedido_id
         AND public.eh_farmaceutico_da_filial(p.filial_id)
    )
  );

CREATE POLICY "receita_atualizacao_farmaceutico_filial"
  ON public.receita FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1
        FROM public.pedido p
       WHERE p.id = receita.pedido_id
         AND public.eh_farmaceutico_da_filial(p.filial_id)
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1
        FROM public.pedido p
       WHERE p.id = receita.pedido_id
         AND public.eh_farmaceutico_da_filial(p.filial_id)
    )
  );

-- pagamento
CREATE POLICY "pagamento_leitura_cliente"
  ON public.pagamento FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1
        FROM public.pedido p
       WHERE p.id = pagamento.pedido_id
         AND p.cliente_id = auth.uid()
    )
  );

CREATE POLICY "pagamento_leitura_equipe_filial"
  ON public.pagamento FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1
        FROM public.pedido p
       WHERE p.id = pagamento.pedido_id
         AND p.filial_id = public.minha_filial_loja()
    )
  );

-- evento_pedido
CREATE POLICY "evento_pedido_leitura_cliente"
  ON public.evento_pedido FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1
        FROM public.pedido p
       WHERE p.id = evento_pedido.pedido_id
         AND p.cliente_id = auth.uid()
    )
  );

CREATE POLICY "evento_pedido_leitura_equipe_filial"
  ON public.evento_pedido FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1
        FROM public.pedido p
       WHERE p.id = evento_pedido.pedido_id
         AND p.filial_id = public.minha_filial_loja()
    )
  );

-- log_acesso_receita
CREATE POLICY "log_acesso_receita_leitura_farmaceutico"
  ON public.log_acesso_receita FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1
        FROM public.receita r
        JOIN public.pedido p ON p.id = r.pedido_id
       WHERE r.id = log_acesso_receita.receita_id
         AND public.eh_farmaceutico_da_filial(p.filial_id)
    )
  );

CREATE POLICY "log_acesso_receita_insercao_farmaceutico"
  ON public.log_acesso_receita FOR INSERT
  TO authenticated
  WITH CHECK (
    usuario_id = auth.uid()
    AND EXISTS (
      SELECT 1
        FROM public.receita r
        JOIN public.pedido p ON p.id = r.pedido_id
       WHERE r.id = log_acesso_receita.receita_id
         AND public.eh_farmaceutico_da_filial(p.filial_id)
    )
  );

-- 8. Storage: bucket privado "receitas" + policies
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'receitas',
  'receitas',
  false,
  10485760,
  ARRAY['image/jpeg', 'image/png', 'image/webp', 'application/pdf']
)
ON CONFLICT (id) DO NOTHING;

CREATE POLICY "receitas_cliente_upload"
  ON storage.objects FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id = 'receitas'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );

CREATE POLICY "receitas_farmaceutico_leitura"
  ON storage.objects FOR SELECT
  TO authenticated
  USING (
    bucket_id = 'receitas'
    AND EXISTS (
      SELECT 1
        FROM public.receita r
        JOIN public.pedido p ON p.id = r.pedido_id
       WHERE r.storage_path = storage.objects.name
         AND public.eh_farmaceutico_da_filial(p.filial_id)
    )
  );

-- 9. Realtime para tabela pedido
ALTER PUBLICATION supabase_realtime ADD TABLE public.pedido;
