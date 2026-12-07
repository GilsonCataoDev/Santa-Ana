-- =============================================================================
-- Farmácia Santa Ana - Seed Inicial
-- Dados fictícios marcados como EXEMPLO para ambiente local
-- =============================================================================

-- 1. Duas filiais (Ribeirão-PE e Garanhuns-PE)
INSERT INTO public.filial (
  id, nome, cnpj, afe, farmaceutico_nome, crf, endereco, cidade, lat, lng, horarios, whatsapp, cep_prefixo, ativa
)
VALUES
  (
    '11111111-1111-4111-8111-111111111101',
    'Farmácia Santa Ana - Ribeirão',
    '00.000.000/0001-01 (EXEMPLO)',
    'AFE-EXEMPLO-0001',
    'Dra. Ana Beatriz Silva (EXEMPLO)',
    'CRF-PE 00001 (EXEMPLO)',
    'Av. Principal, 120 - Centro',
    'Ribeirão - PE',
    -8.5131,
    -35.3775,
    '{"seg_sab": "07:00-21:00", "dom": "08:00-14:00"}'::jsonb,
    '5581999990001',
    '55540',
    true
  ),
  (
    '11111111-1111-4111-8111-111111111102',
    'Farmácia Santa Ana - Garanhuns',
    '00.000.000/0002-02 (EXEMPLO)',
    'AFE-EXEMPLO-0002',
    'Dr. Marcos Vinícius Costa (EXEMPLO)',
    'CRF-PE 00002 (EXEMPLO)',
    'Av. Santo Antônio, 450 - Centro',
    'Garanhuns - PE',
    -8.8907,
    -36.4966,
    '{"seg_sab": "07:00-22:00", "dom": "08:00-18:00"}'::jsonb,
    '5587999990002',
    '5529',
    true
  )
ON CONFLICT (id) DO NOTHING;

-- 2. Quatro zonas de entrega por filial
INSERT INTO public.zona_entrega (filial_id, bairro, cidade, taxa, prazo_min, pedido_minimo)
VALUES
  -- Ribeirão - PE
  ('11111111-1111-4111-8111-111111111101', 'Centro', 'Ribeirão - PE', 5.00, 25, 20.00),
  ('11111111-1111-4111-8111-111111111101', 'Vila Rica', 'Ribeirão - PE', 7.00, 35, 25.00),
  ('11111111-1111-4111-8111-111111111101', 'Bandeirantes', 'Ribeirão - PE', 7.50, 35, 25.00),
  ('11111111-1111-4111-8111-111111111101', 'Eldorado', 'Ribeirão - PE', 9.00, 45, 30.00),
  -- Garanhuns - PE
  ('11111111-1111-4111-8111-111111111102', 'Santo Antônio', 'Garanhuns - PE', 5.00, 25, 20.00),
  ('11111111-1111-4111-8111-111111111102', 'Heliópolis', 'Garanhuns - PE', 6.50, 30, 25.00),
  ('11111111-1111-4111-8111-111111111102', 'Boa Vista', 'Garanhuns - PE', 7.50, 35, 25.00),
  ('11111111-1111-4111-8111-111111111102', 'Cohab I', 'Garanhuns - PE', 9.00, 45, 30.00)
ON CONFLICT (filial_id, bairro, cidade) DO NOTHING;

-- 3. 20 produtos cobrindo categorias e todos os tipos regulatórios
INSERT INTO public.produto (
  id, ean, nome, marca, categoria, imagem_url, tipo_regulatorio, exige_receita, vendavel_app
)
VALUES
  -- Remédios sem receita (MIP)
  ('22222222-2222-4222-8222-222222222201', '7891000000011', 'Dipirona Monoidratada 500mg 10 comp', 'Medley', 'Remédios sem receita', NULL, 'mip', false, true),
  ('22222222-2222-4222-8222-222222222202', '7891000000028', 'Paracetamol 750mg 20 comp', 'Neo Química', 'Remédios sem receita', NULL, 'mip', false, true),
  ('22222222-2222-4222-8222-222222222203', '7891000000035', 'Ibuprofeno 400mg 10 cápsulas', 'EMS', 'Remédios sem receita', NULL, 'mip', false, true),
  ('22222222-2222-4222-8222-222222222204', '7891000000042', 'Loratadina 10mg 12 comp', 'Cimed', 'Remédios sem receita', NULL, 'mip', false, true),
  ('22222222-2222-4222-8222-222222222205', '7891000000059', 'Soro Fisiológico 0,9% 500ml', 'Adv', 'Remédios sem receita', NULL, 'mip', false, true),

  -- Bebês (livre)
  ('22222222-2222-4222-8222-222222222206', '7891000000066', 'Fralda Pampers Confort Sec M 44un', 'Pampers', 'Bebês', NULL, 'livre', false, true),
  ('22222222-2222-4222-8222-222222222207', '7891000000073', 'Pomada Bepantol Baby 60g', 'Bayer', 'Bebês', NULL, 'livre', false, true),
  ('22222222-2222-4222-8222-222222222208', '7891000000080', 'Lenço Umedecido Huggies 48un', 'Huggies', 'Bebês', NULL, 'livre', false, true),
  ('22222222-2222-4222-8222-222222222209', '7891000000097', 'Sabonete Líquido Johnson Cabeça aos Pés 400ml', 'Johnson''s', 'Bebês', NULL, 'livre', false, true),

  -- Suplementos (livre)
  ('22222222-2222-4222-8222-222222222210', '7891000000103', 'Vitamina C 1g Efervescente 10 comp', 'Cewin', 'Suplementos', NULL, 'livre', false, true),
  ('22222222-2222-4222-8222-222222222211', '7891000000110', 'Vitamina D3 2000UI 30 cápsulas', 'Addera', 'Suplementos', NULL, 'livre', false, true),
  ('22222222-2222-4222-8222-222222222212', '7891000000127', 'Polivitamínico Lavitan A-Z 60 comp', 'Cimed', 'Suplementos', NULL, 'livre', false, true),
  ('22222222-2222-4222-8222-222222222213', '7891000000134', 'Magnésio Dimalato 60 cápsulas', 'Sundown', 'Suplementos', NULL, 'livre', false, true),

  -- Perfumaria (livre)
  ('22222222-2222-4222-8222-222222222214', '7891000000141', 'Protetor Solar La Roche Anthelios FPS 60 50g', 'La Roche-Posay', 'Perfumaria', NULL, 'livre', false, true),
  ('22222222-2222-4222-8222-222222222215', '7891000000158', 'Hidratante Corporal Cerave 200ml', 'CeraVe', 'Perfumaria', NULL, 'livre', false, true),
  ('22222222-2222-4222-8222-222222222216', '7891000000165', 'Desodorante Rexona Clinical Aerosol 150ml', 'Rexona', 'Perfumaria', NULL, 'livre', false, true),
  ('22222222-2222-4222-8222-222222222217', '7891000000172', 'Creme Dental Sensodyne Rápido Alívio 90g', 'Sensodyne', 'Perfumaria', NULL, 'livre', false, true),

  -- Tarja vermelha (exige receita simples, vendável no app com validação)
  ('22222222-2222-4222-8222-222222222218', '7891000000189', 'Losartana Potássica 50mg 30 comp', 'Medley', 'Remédios com receita', NULL, 'tarja_vermelha', true, true),

  -- Antimicrobiano (bloqueado na v1 no app e por trigger)
  ('22222222-2222-4222-8222-222222222219', '7891000000196', 'Amoxicilina 500mg 21 cápsulas', 'EMS', 'Remédios com receita', NULL, 'antimicrobiano', true, false),

  -- Controlado (nunca vendável no app e bloqueado por trigger)
  ('22222222-2222-4222-8222-222222222220', '7891000000202', 'Clonazepam 2mg 30 comp', 'Medley', 'Controlados', NULL, 'controlado', true, false)
ON CONFLICT (ean) DO NOTHING;

-- 4. Estoque nas 2 filiais (40 registros; inclui itens com qtd = 1 para validar regra qtd >= 2 na view)
INSERT INTO public.estoque_filial (produto_id, filial_id, qtd, preco, preco_promo)
VALUES
  -- Filial Ribeirão - PE
  ('22222222-2222-4222-8222-222222222201', '11111111-1111-4111-8111-111111111101', 25, 11.90, 8.90),
  ('22222222-2222-4222-8222-222222222202', '11111111-1111-4111-8111-111111111101', 18, 16.50, NULL),
  ('22222222-2222-4222-8222-222222222203', '11111111-1111-4111-8111-111111111101', 14, 21.90, 17.90),
  ('22222222-2222-4222-8222-222222222204', '11111111-1111-4111-8111-111111111101', 12, 14.90, NULL),
  ('22222222-2222-4222-8222-222222222205', '11111111-1111-4111-8111-111111111101', 30, 8.50, NULL),
  ('22222222-2222-4222-8222-222222222206', '11111111-1111-4111-8111-111111111101', 9, 64.90, 57.90),
  ('22222222-2222-4222-8222-222222222207', '11111111-1111-4111-8111-111111111101', 10, 42.90, NULL),
  ('22222222-2222-4222-8222-222222222208', '11111111-1111-4111-8111-111111111101', 20, 15.90, 12.90),
  ('22222222-2222-4222-8222-222222222209', '11111111-1111-4111-8111-111111111101', 11, 31.90, NULL),
  ('22222222-2222-4222-8222-222222222210', '11111111-1111-4111-8111-111111111101', 16, 28.90, 24.50),
  ('22222222-2222-4222-8222-222222222211', '11111111-1111-4111-8111-111111111101', 8, 44.90, NULL),
  ('22222222-2222-4222-8222-222222222212', '11111111-1111-4111-8111-111111111101', 15, 34.90, 27.90),
  ('22222222-2222-4222-8222-222222222213', '11111111-1111-4111-8111-111111111101', 1, 59.90, NULL), -- qtd=1: oculto no catálogo
  ('22222222-2222-4222-8222-222222222214', '11111111-1111-4111-8111-111111111101', 7, 99.90, 84.90),
  ('22222222-2222-4222-8222-222222222215', '11111111-1111-4111-8111-111111111101', 6, 74.90, NULL),
  ('22222222-2222-4222-8222-222222222216', '11111111-1111-4111-8111-111111111101', 19, 26.90, 22.90),
  ('22222222-2222-4222-8222-222222222217', '11111111-1111-4111-8111-111111111101', 22, 23.90, NULL),
  ('22222222-2222-4222-8222-222222222218', '11111111-1111-4111-8111-111111111101', 14, 18.90, NULL),
  ('22222222-2222-4222-8222-222222222219', '11111111-1111-4111-8111-111111111101', 10, 32.00, NULL),
  ('22222222-2222-4222-8222-222222222220', '11111111-1111-4111-8111-111111111101', 8, 24.00, NULL),

  -- Filial Garanhuns - PE
  ('22222222-2222-4222-8222-222222222201', '11111111-1111-4111-8111-111111111102', 40, 11.50, 8.50),
  ('22222222-2222-4222-8222-222222222202', '11111111-1111-4111-8111-111111111102', 24, 15.90, NULL),
  ('22222222-2222-4222-8222-222222222203', '11111111-1111-4111-8111-111111111102', 17, 21.50, NULL),
  ('22222222-2222-4222-8222-222222222204', '11111111-1111-4111-8111-111111111102', 1, 14.90, NULL), -- qtd=1: oculto no catálogo
  ('22222222-2222-4222-8222-222222222205', '11111111-1111-4111-8111-111111111102', 28, 8.90, NULL),
  ('22222222-2222-4222-8222-222222222206', '11111111-1111-4111-8111-111111111102', 12, 64.90, 58.90),
  ('22222222-2222-4222-8222-222222222207', '11111111-1111-4111-8111-111111111102', 13, 41.90, NULL),
  ('22222222-2222-4222-8222-222222222208', '11111111-1111-4111-8111-111111111102', 18, 15.50, NULL),
  ('22222222-2222-4222-8222-222222222209', '11111111-1111-4111-8111-111111111102', 9, 32.90, 28.90),
  ('22222222-2222-4222-8222-222222222210', '11111111-1111-4111-8111-111111111102', 20, 28.90, NULL),
  ('22222222-2222-4222-8222-222222222211', '11111111-1111-4111-8111-111111111102', 11, 43.90, 38.90),
  ('22222222-2222-4222-8222-222222222212', '11111111-1111-4111-8111-111111111102', 19, 34.90, NULL),
  ('22222222-2222-4222-8222-222222222213', '11111111-1111-4111-8111-111111111102', 8, 59.90, 52.90),
  ('22222222-2222-4222-8222-222222222214', '11111111-1111-4111-8111-111111111102', 10, 99.90, NULL),
  ('22222222-2222-4222-8222-222222222215', '11111111-1111-4111-8111-111111111102', 9, 73.90, 66.90),
  ('22222222-2222-4222-8222-222222222216', '11111111-1111-4111-8111-111111111102', 15, 26.90, NULL),
  ('22222222-2222-4222-8222-222222222217', '11111111-1111-4111-8111-111111111102', 16, 22.90, 19.90),
  ('22222222-2222-4222-8222-222222222218', '11111111-1111-4111-8111-111111111102', 20, 18.50, NULL),
  ('22222222-2222-4222-8222-222222222219', '11111111-1111-4111-8111-111111111102', 12, 31.50, NULL),
  ('22222222-2222-4222-8222-222222222220', '11111111-1111-4111-8111-111111111102', 6, 24.50, NULL)
ON CONFLICT (produto_id, filial_id) DO NOTHING;

-- 5. Usuários locais de demonstração (DEMO LOCAL - senha padrão: 123456)
INSERT INTO auth.users (
  instance_id,
  id,
  aud,
  role,
  email,
  encrypted_password,
  email_confirmed_at,
  confirmation_token,
  recovery_token,
  email_change_token_new,
  email_change,
  email_change_token_current,
  phone_change,
  phone_change_token,
  reauthentication_token,
  raw_app_meta_data,
  raw_user_meta_data,
  is_super_admin,
  created_at,
  updated_at
)
VALUES
  (
    '00000000-0000-0000-0000-000000000000',
    '33333333-3333-4333-8333-333333333301',
    'authenticated',
    'authenticated',
    'cliente@santaana.local',
    extensions.crypt('123456', extensions.gen_salt('bf')),
    now(),
    '',
    '',
    '',
    '',
    '',
    '',
    '',
    '',
    '{"provider":"email","providers":["email"]}'::jsonb,
    '{"nome":"Maria Eduarda (DEMO)"}'::jsonb,
    false,
    now(),
    now()
  ),
  (
    '00000000-0000-0000-0000-000000000000',
    '33333333-3333-4333-8333-333333333302',
    'authenticated',
    'authenticated',
    'admin.ribeirao@santaana.local',
    extensions.crypt('123456', extensions.gen_salt('bf')),
    now(),
    '',
    '',
    '',
    '',
    '',
    '',
    '',
    '',
    '{"provider":"email","providers":["email"]}'::jsonb,
    '{"nome":"Admin Ribeirão (DEMO)"}'::jsonb,
    false,
    now(),
    now()
  ),
  (
    '00000000-0000-0000-0000-000000000000',
    '33333333-3333-4333-8333-333333333303',
    'authenticated',
    'authenticated',
    'farma.ribeirao@santaana.local',
    extensions.crypt('123456', extensions.gen_salt('bf')),
    now(),
    '',
    '',
    '',
    '',
    '',
    '',
    '',
    '',
    '{"provider":"email","providers":["email"]}'::jsonb,
    '{"nome":"Dra. Ana Beatriz (DEMO)"}'::jsonb,
    false,
    now(),
    now()
  ),
  (
    '00000000-0000-0000-0000-000000000000',
    '33333333-3333-4333-8333-333333333304',
    'authenticated',
    'authenticated',
    'admin.garanhuns@santaana.local',
    extensions.crypt('123456', extensions.gen_salt('bf')),
    now(),
    '',
    '',
    '',
    '',
    '',
    '',
    '',
    '',
    '{"provider":"email","providers":["email"]}'::jsonb,
    '{"nome":"Admin Garanhuns (DEMO)"}'::jsonb,
    false,
    now(),
    now()
  ),
  (
    '00000000-0000-0000-0000-000000000000',
    '33333333-3333-4333-8333-333333333305',
    'authenticated',
    'authenticated',
    'farma.garanhuns@santaana.local',
    extensions.crypt('123456', extensions.gen_salt('bf')),
    now(),
    '',
    '',
    '',
    '',
    '',
    '',
    '',
    '',
    '{"provider":"email","providers":["email"]}'::jsonb,
    '{"nome":"Dr. Marcos Vinícius (DEMO)"}'::jsonb,
    false,
    now(),
    now()
  ),
  (
    '00000000-0000-0000-0000-000000000000',
    '33333333-3333-4333-8333-333333333306',
    'authenticated',
    'authenticated',
    'atendente.ribeirao@santaana.local',
    extensions.crypt('123456', extensions.gen_salt('bf')),
    now(),
    '',
    '',
    '',
    '',
    '',
    '',
    '',
    '',
    '{"provider":"email","providers":["email"]}'::jsonb,
    '{"nome":"Atendente Ribeirão (DEMO)"}'::jsonb,
    false,
    now(),
    now()
  ),
  (
    '00000000-0000-0000-0000-000000000000',
    '33333333-3333-4333-8333-333333333307',
    'authenticated',
    'authenticated',
    'entregador.ribeirao@santaana.local',
    extensions.crypt('123456', extensions.gen_salt('bf')),
    now(),
    '',
    '',
    '',
    '',
    '',
    '',
    '',
    '',
    '{"provider":"email","providers":["email"]}'::jsonb,
    '{"nome":"Entregador Ribeirão (DEMO)"}'::jsonb,
    false,
    now(),
    now()
  )
ON CONFLICT (id) DO NOTHING;

INSERT INTO auth.identities (
  provider_id,
  user_id,
  identity_data,
  provider,
  last_sign_in_at,
  created_at,
  updated_at
)
VALUES
  (
    '33333333-3333-4333-8333-333333333301',
    '33333333-3333-4333-8333-333333333301',
    '{"sub":"33333333-3333-4333-8333-333333333301","email":"cliente@santaana.local","email_verified":true,"phone_verified":false}'::jsonb,
    'email',
    now(),
    now(),
    now()
  ),
  (
    '33333333-3333-4333-8333-333333333302',
    '33333333-3333-4333-8333-333333333302',
    '{"sub":"33333333-3333-4333-8333-333333333302","email":"admin.ribeirao@santaana.local","email_verified":true,"phone_verified":false}'::jsonb,
    'email',
    now(),
    now(),
    now()
  ),
  (
    '33333333-3333-4333-8333-333333333303',
    '33333333-3333-4333-8333-333333333303',
    '{"sub":"33333333-3333-4333-8333-333333333303","email":"farma.ribeirao@santaana.local","email_verified":true,"phone_verified":false}'::jsonb,
    'email',
    now(),
    now(),
    now()
  ),
  (
    '33333333-3333-4333-8333-333333333304',
    '33333333-3333-4333-8333-333333333304',
    '{"sub":"33333333-3333-4333-8333-333333333304","email":"admin.garanhuns@santaana.local","email_verified":true,"phone_verified":false}'::jsonb,
    'email',
    now(),
    now(),
    now()
  ),
  (
    '33333333-3333-4333-8333-333333333305',
    '33333333-3333-4333-8333-333333333305',
    '{"sub":"33333333-3333-4333-8333-333333333305","email":"farma.garanhuns@santaana.local","email_verified":true,"phone_verified":false}'::jsonb,
    'email',
    now(),
    now(),
    now()
  ),
  (
    '33333333-3333-4333-8333-333333333306',
    '33333333-3333-4333-8333-333333333306',
    '{"sub":"33333333-3333-4333-8333-333333333306","email":"atendente.ribeirao@santaana.local","email_verified":true,"phone_verified":false}'::jsonb,
    'email',
    now(),
    now(),
    now()
  ),
  (
    '33333333-3333-4333-8333-333333333307',
    '33333333-3333-4333-8333-333333333307',
    '{"sub":"33333333-3333-4333-8333-333333333307","email":"entregador.ribeirao@santaana.local","email_verified":true,"phone_verified":false}'::jsonb,
    'email',
    now(),
    now(),
    now()
  )
ON CONFLICT (provider_id, provider) DO NOTHING;

INSERT INTO public.cliente (id, nome, telefone, cpf, consentimentos)
VALUES (
  '33333333-3333-4333-8333-333333333301',
  'Maria Eduarda (EXEMPLO)',
  '81999990000',
  NULL,
  '{"lgpd_aceito": true}'::jsonb
)
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.endereco (id, cliente_id, cep, logradouro, numero, bairro, cidade, referencia)
VALUES
  (
    '44444444-4444-4444-8444-444444444401',
    '33333333-3333-4333-8333-333333333301',
    '55540000',
    'Rua da Matriz',
    '100',
    'Centro',
    'Ribeirão - PE',
    'Próximo à praça'
  ),
  (
    '44444444-4444-4444-8444-444444444402',
    '33333333-3333-4333-8333-333333333301',
    '55293000',
    'Av. Rui Barbosa',
    '250',
    'Santo Antônio',
    'Garanhuns - PE',
    'Casa azul'
  )
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.usuario_loja (id, filial_id, papel, nome)
VALUES
  ('33333333-3333-4333-8333-333333333302', '11111111-1111-4111-8111-111111111101', 'admin', 'Admin Ribeirão (DEMO)'),
  ('33333333-3333-4333-8333-333333333303', '11111111-1111-4111-8111-111111111101', 'farmaceutico', 'Dra. Ana Beatriz (DEMO)'),
  ('33333333-3333-4333-8333-333333333304', '11111111-1111-4111-8111-111111111102', 'admin', 'Admin Garanhuns (DEMO)'),
  ('33333333-3333-4333-8333-333333333305', '11111111-1111-4111-8111-111111111102', 'farmaceutico', 'Dr. Marcos Vinícius (DEMO)'),
  ('33333333-3333-4333-8333-333333333306', '11111111-1111-4111-8111-111111111101', 'atendente', 'Atendente Ribeirão (DEMO)'),
  ('33333333-3333-4333-8333-333333333307', '11111111-1111-4111-8111-111111111101', 'entregador', 'Entregador Ribeirão (DEMO)')
ON CONFLICT (id) DO NOTHING;

-- 6. Dois pedidos de exemplo (1 por filial) para popular o Kanban local
INSERT INTO public.pedido (
  id, cliente_id, filial_id, endereco_snapshot, tipo_entrega, status, subtotal, frete, desconto, total, forma_pagamento, observacao
)
VALUES
  (
    '55555555-5555-4555-8555-555555555501',
    '33333333-3333-4333-8333-333333333301',
    '11111111-1111-4111-8111-111111111101',
    '{"cep":"55540000","logradouro":"Rua da Matriz","numero":"100","bairro":"Centro","cidade":"Ribeirão - PE","prazo_min":25}'::jsonb,
    'entrega',
    'confirmado',
    57.90,
    5.00,
    0.00,
    62.90,
    'cartao_entrega',
    'Pedido de demonstração (Ribeirão)'
  ),
  (
    '55555555-5555-4555-8555-555555555502',
    '33333333-3333-4333-8333-333333333301',
    '11111111-1111-4111-8111-111111111102',
    NULL,
    'retirada',
    'em_separacao',
    28.90,
    0.00,
    0.00,
    28.90,
    'pix',
    'Pedido de demonstração (Garanhuns)'
  )
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.item_pedido (id, pedido_id, produto_id, nome_snapshot, qtd, preco_unit, exige_receita)
VALUES
  (
    '66666666-6666-4666-8666-666666666601',
    '55555555-5555-4555-8555-555555555501',
    '22222222-2222-4222-8222-222222222206',
    'Fralda Pampers Confort Sec M 44un',
    1,
    57.90,
    false
  ),
  (
    '66666666-6666-4666-8666-666666666602',
    '55555555-5555-4555-8555-555555555502',
    '22222222-2222-4222-8222-222222222209',
    'Sabonete Líquido Johnson Cabeça aos Pés 400ml',
    1,
    28.90,
    false
  )
ON CONFLICT (id) DO NOTHING;
