# Farmácia Santa Ana — App de Delivery Próprio

Estrutura inicial (monorepo) do aplicativo de delivery próprio da **Farmácia Santa Ana** para as filiais de **Ribeirão-PE** e **Garanhuns-PE**.

> **Demonstração Interativa ao Vivo (GitHub Pages):** https://gilsoncataodev.github.io/Santa-Ana/
> Funciona 100% no navegador com persistência local (`localStorage`), permitindo testar App Cliente, Painel Balcão, Fila Farmacêutica, CSV A7Pharma e Entregadores lado a lado sem servidor.

## Stack

- **Monorepo:** `pnpm` workspaces
- **Front-end:** React + Vite + TypeScript + Tailwind CSS v4 + React Router + TanStack Query + Zod
- **PWA (`apps/cliente`):** `vite-plugin-pwa`
- **Backend local:** Supabase CLI (Postgres, Auth, Storage, Realtime, Edge Functions em Deno)
- **Qualidade:** ESLint + Prettier

## Estrutura de pastas

```text
farmacia-santa-ana-app/
├── apps/
│   ├── cliente/          # PWA mobile-first do cliente (porta 5173)
│   ├── painel/           # Painel web da loja com Kanban Realtime (porta 5174)
│   └── demo/             # Demonstração interativa zero-backend para GitHub Pages (porta 5175)
├── packages/
│   ├── shared/           # Tipos gerados do Supabase, schemas Zod e utilitários
│   └── ui/               # Tokens visuais e componentes base (Button, Card, Badge, Input)
├── supabase/
│   ├── migrations/       # SQL versionado (0001 a 0005)
│   ├── functions/        # Edge Functions Deno (importar-estoque, criar-pagamento-pix, pagamento-webhook)
│   └── seed.sql          # Dados de exemplo (2 filiais, 8 zonas, 20 produtos, usuários demo)
├── .env.example
└── package.json
```

## Pré-requisitos (Windows 11 / PowerShell)

- Node.js 20+
- `pnpm` (`npm install -g pnpm`)
- Docker Desktop (rodando antes de iniciar o Supabase local)

## 1. Instalação

```powershell
pnpm install
```

## 2. Subir o Supabase local

Com o Docker Desktop aberto:

```powershell
pnpm exec supabase start
```

Serviços locais após iniciar:

- **API:** `http://127.0.0.1:54321`
- **Supabase Studio:** `http://127.0.0.1:54323`
- **Mailpit (e-mails locais):** `http://127.0.0.1:54324`

## 3. Configurar variáveis de ambiente

Copie `.env.example` para `apps/cliente/.env.local` e `apps/painel/.env.local` preenchendo `VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY` com os valores exibidos pelo `supabase start`:

```powershell
Copy-Item .env.example apps\cliente\.env.local
Copy-Item .env.example apps\painel\.env.local
```

> Nunca commite arquivos `.env` ou `.env.local` (já estão no `.gitignore`).

## 4. Rodar migrations e seed

Para recriar o banco local aplicando todas as migrations (`0001_schema.sql` até `0005_pix_expiracao_e_pdv.sql`) e `supabase/seed.sql`:

```powershell
pnpm db:reset
```

Principais regras garantidas diretamente no Postgres:

- Bloqueio por trigger de produtos `controlado` e `antimicrobiano` em `item_pedido`.
- Auditoria automática em `evento_pedido` a cada criação/mudança de status do pedido.
- Estorno automático de estoque ao cancelar ou expirar pedido (`trg_estornar_estoque_cancelamento`).
- View `catalogo_filial` exibindo apenas itens com `qtd >= 2`, ocultando `controlado`, marcando `antimicrobiano` como _Disponível apenas na loja_ e removendo `preco_promo` de itens que exigem receita (RDC 44).
- RLS ativo em todas as 13 tabelas, bucket privado `receitas` no Storage e retenção LGPD de 6 meses (`expurgar_receitas_expiradas()`).
- Realtime habilitado em `pedido`, `receita` e `pagamento`.

## 5. Gerar tipos TypeScript para `packages/shared`

Sempre que alterar migrations do banco:

```powershell
pnpm db:types
```

Isso atualiza `packages/shared/src/database.types.ts`.

## 6. Rodar os dois apps

Em dois terminais separados na raiz do projeto:

```powershell
# App do cliente (PWA) - http://localhost:5173
pnpm dev:cliente

# Painel da loja - http://localhost:5174
pnpm dev:painel

# Demonstração interativa (sem backend) - http://localhost:5175
pnpm dev:demo
```

## Scripts disponíveis na raiz

| Script              | Descrição                                                            |
| ------------------- | -------------------------------------------------------------------- |
| `pnpm dev:cliente`  | Inicia o PWA do cliente em `http://localhost:5173`                   |
| `pnpm dev:painel`   | Inicia o painel web da loja em `http://localhost:5174`               |
| `pnpm dev:demo`     | Inicia a demonstração interativa em `http://localhost:5175`          |
| `pnpm build:demo`   | Compila a demonstração estática em `apps/demo/dist`                  |
| `pnpm db:reset`     | Reaplica migrations e `supabase/seed.sql` no Postgres local          |
| `pnpm db:types`     | Gera `packages/shared/src/database.types.ts` a partir do banco local |
| `pnpm lint`         | Executa ESLint em todo o monorepo                                    |
| `pnpm format:check` | Verifica formatação com Prettier                                     |
| `pnpm test`         | Executa os testes unitários de `@santa-ana/shared` (`node --test`)   |

## Edge Functions

- `supabase/functions/importar-estoque/index.ts`: valida JWT de `admin` da filial, interpreta CSV exportado do A7Pharma (com mapeamento configurável de colunas) e faz upsert em `produto` e `estoque_filial`.
- `supabase/functions/criar-pagamento-pix/index.ts`: gera cobrança Pix no Mercado Pago (ou em modo simulação local quando `MERCADOPAGO_ACCESS_TOKEN` não estiver configurada) e salva em `pagamento`.
- `supabase/functions/pagamento-webhook/index.ts`: valida assinatura HMAC-SHA256 (`MERCADOPAGO_WEBHOOK_SECRET`), consulta o pagamento no Mercado Pago quando necessário e confirma o pedido em `aguardando_pagamento`.

## Checklist de Deploy (Produção)

1. **Supabase Cloud:** criar projeto, vincular via `supabase link` e aplicar migrations com `supabase db push` (não rodar `seed.sql` de demo em produção; cadastrar CNPJ, AFE, CRF, WhatsApp e zonas reais de Ribeirão e Garanhuns).
2. **Edge Functions e Secrets:** publicar `importar-estoque`, `criar-pagamento-pix` e `pagamento-webhook` definindo `MERCADOPAGO_ACCESS_TOKEN`, `MERCADOPAGO_WEBHOOK_SECRET` e `MERCADOPAGO_NOTIFICATION_URL` no cofre de secrets do Supabase.
3. **Agendamentos (`pg_cron`):** agendar `SELECT public.expirar_pedidos_pendentes(30, 24);` a cada 15 minutos e `SELECT public.expurgar_receitas_expiradas();` diariamente (LGPD 6 meses).
4. **Front-end (Vercel/Cloudflare Pages):** publicar `apps/cliente` (domínio principal para bio do Instagram) e `apps/painel` (subdomínio interno da equipe) com `VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY` de produção.

## Usuários de demonstração (apenas local)

Criados pelo `supabase/seed.sql` (senha padrão `123456`):

- **Cliente:** `cliente@santaana.local`
- **Admin Ribeirão-PE:** `admin.ribeirao@santaana.local`
- **Farmacêutico Ribeirão-PE:** `farma.ribeirao@santaana.local`
- **Atendente Ribeirão-PE:** `atendente.ribeirao@santaana.local`
- **Entregador Ribeirão-PE:** `entregador.ribeirao@santaana.local`
- **Admin Garanhuns-PE:** `admin.garanhuns@santaana.local`
- **Farmacêutico Garanhuns-PE:** `farma.garanhuns@santaana.local`
