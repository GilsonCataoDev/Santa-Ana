# Farmácia Santa Ana — App de Delivery Próprio

Estrutura inicial (monorepo) do aplicativo de delivery próprio da **Farmácia Santa Ana** para as filiais de **Ribeirão-PE** e **Garanhuns-PE**.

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
│   └── painel/           # Painel web da loja com Kanban Realtime (porta 5174)
├── packages/
│   ├── shared/           # Tipos gerados do Supabase, schemas Zod e utilitários
│   └── ui/               # Tokens visuais e componentes base (Button, Card, Badge, Input)
├── supabase/
│   ├── migrations/       # SQL versionado (0001_schema.sql)
│   ├── functions/        # Edge Functions Deno (importar-estoque, pagamento-webhook)
│   └── seed.sql          # Dados de exemplo (2 filiais, 8 zonas, 20 produtos)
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

Para recriar o banco local aplicando `supabase/migrations/0001_schema.sql` e `supabase/seed.sql`:

```powershell
pnpm db:reset
```

Principais regras garantidas diretamente no Postgres:

- Bloqueio por trigger de produtos `controlado` e `antimicrobiano` em `item_pedido`.
- Auditoria automática em `evento_pedido` a cada criação/mudança de status do pedido.
- View pública `catalogo_filial` exibindo apenas produtos com `vendavel_app = true` e `qtd >= 2`.
- RLS ativo em todas as 13 tabelas e bucket privado `receitas` no Storage.
- Realtime habilitado na tabela `pedido`.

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
```

## Scripts disponíveis na raiz

| Script              | Descrição                                                            |
| ------------------- | -------------------------------------------------------------------- |
| `pnpm dev:cliente`  | Inicia o PWA do cliente em `http://localhost:5173`                   |
| `pnpm dev:painel`   | Inicia o painel web da loja em `http://localhost:5174`               |
| `pnpm db:reset`     | Reaplica migrations e `supabase/seed.sql` no Postgres local          |
| `pnpm db:types`     | Gera `packages/shared/src/database.types.ts` a partir do banco local |
| `pnpm lint`         | Executa ESLint em todo o monorepo                                    |
| `pnpm format:check` | Verifica formatação com Prettier                                     |

## Edge Functions (esqueletos)

- `supabase/functions/importar-estoque/index.ts`: recebe CSV do A7Pharma (Alpha7) com mapeamento configurável de colunas (TODO: autenticação admin e upsert por EAN).
- `supabase/functions/pagamento-webhook/index.ts`: recebe notificação Pix (Mercado Pago) sem chamar o gateway externo nesta etapa (TODO: validação HMAC e atualização de `pagamento` / `pedido`).
