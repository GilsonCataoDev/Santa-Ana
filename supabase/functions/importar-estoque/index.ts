import { z } from 'npm:zod@3.24.2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

const MapeamentoColunasSchema = z.object({
  ean: z.string().min(1).default('COD_BARRAS'),
  nome: z.string().min(1).default('DESCRICAO'),
  marca: z.string().min(1).default('LABORATORIO'),
  categoria: z.string().min(1).default('GRUPO'),
  qtd: z.string().min(1).default('ESTOQUE'),
  preco: z.string().min(1).default('PRECO_VENDA'),
  preco_promo: z.string().min(1).optional().default('PRECO_PROMO'),
  tipo_regulatorio: z.string().min(1).optional().default('TIPO_REGULATORIO'),
});

const ImportarEstoqueInputSchema = z.object({
  filial_id: z.string().uuid('filial_id deve ser um UUID válido'),
  csv: z.string().min(1, 'Conteúdo CSV é obrigatório'),
  separador: z.enum([';', ',']).default(';'),
  mapeamento: MapeamentoColunasSchema.default({}),
});

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  if (req.method !== 'POST') {
    return Response.json(
      { error: 'Método não permitido. Use POST.' },
      { status: 405, headers: corsHeaders },
    );
  }

  try {
    const body = await req.json();
    const parsed = ImportarEstoqueInputSchema.safeParse(body);

    if (!parsed.success) {
      return Response.json(
        { error: 'Payload inválido', detalhes: parsed.error.flatten() },
        { status: 400, headers: corsHeaders },
      );
    }

    const { filial_id, csv, separador, mapeamento } = parsed.data;
    const linhas = csv
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);

    if (linhas.length < 2) {
      return Response.json(
        { error: 'CSV deve conter cabeçalho e ao menos uma linha de dados.' },
        { status: 400, headers: corsHeaders },
      );
    }

    const cabecalho = linhas[0].split(separador).map((c) => c.trim());

    // TODO:
    // 1. Validar JWT do usuario_loja (papel = 'admin') e vínculo com `filial_id`.
    // 2. Criar client Supabase com SUPABASE_SERVICE_ROLE_KEY apenas no servidor.
    // 3. Normalizar EAN (somente dígitos) e preços (vírgula -> ponto) conforme layout final do A7Pharma.
    // 4. Fazer upsert em `public.produto` (conflito em `ean`) e `public.estoque_filial` (produto_id, filial_id).
    // 5. Retornar resumo de linhas importadas, ignoradas e erros por linha.

    return Response.json(
      {
        status: 'todo',
        mensagem: 'Esqueleto validar-e-importar-estoque pronto para implementação.',
        filial_id,
        total_linhas_dados: linhas.length - 1,
        colunas_detectadas: cabecalho,
        mapeamento_aplicado: mapeamento,
      },
      { status: 202, headers: corsHeaders },
    );
  } catch (err) {
    return Response.json(
      {
        error: 'Erro ao processar requisição',
        detalhe: err instanceof Error ? err.message : String(err),
      },
      { status: 400, headers: corsHeaders },
    );
  }
});
