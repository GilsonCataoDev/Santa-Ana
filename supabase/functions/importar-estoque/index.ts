import { createClient } from 'npm:@supabase/supabase-js@2.49.1';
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

const TIPOS_VALIDOS = new Set(['livre', 'mip', 'tarja_vermelha', 'antimicrobiano', 'controlado']);

function limparCelula(valor: string | undefined): string {
  return (valor ?? '').trim().replace(/^"|"$/g, '');
}

function parseNumeroBr(valor: string): number | null {
  const semEspacos = valor.replace(/\s+/g, '');
  if (!semEspacos) return null;
  const normalizado = semEspacos.includes(',')
    ? semEspacos.replace(/\./g, '').replace(',', '.')
    : semEspacos;
  const num = Number(normalizado);
  return Number.isFinite(num) ? num : null;
}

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

  const supabaseUrl = Deno.env.get('SUPABASE_URL');
  const supabaseAnonKey = Deno.env.get('SUPABASE_ANON_KEY');
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');

  if (!supabaseUrl || !supabaseAnonKey || !serviceRoleKey) {
    return Response.json(
      { error: 'Variáveis de ambiente do Supabase não configuradas.' },
      { status: 500, headers: corsHeaders },
    );
  }

  const authHeader = req.headers.get('Authorization');
  if (!authHeader?.startsWith('Bearer ')) {
    return Response.json(
      { error: 'Token de autenticação ausente.' },
      { status: 401, headers: corsHeaders },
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

    const anonClient = createClient(supabaseUrl, supabaseAnonKey, {
      global: { headers: { Authorization: authHeader } },
    });
    const {
      data: { user },
      error: authError,
    } = await anonClient.auth.getUser();

    if (authError || !user) {
      return Response.json({ error: 'Sessão inválida.' }, { status: 401, headers: corsHeaders });
    }

    const serviceClient = createClient(supabaseUrl, serviceRoleKey);
    const { data: usuarioLoja, error: lojaError } = await serviceClient
      .from('usuario_loja')
      .select('id, filial_id, papel')
      .eq('id', user.id)
      .maybeSingle();

    if (
      lojaError ||
      !usuarioLoja ||
      usuarioLoja.papel !== 'admin' ||
      usuarioLoja.filial_id !== filial_id
    ) {
      return Response.json(
        { error: 'Apenas o admin da filial pode importar estoque.' },
        { status: 403, headers: corsHeaders },
      );
    }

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

    const cabecalho = linhas[0].split(separador).map((c) => limparCelula(c).toUpperCase());
    const idx = {
      ean: cabecalho.indexOf(mapeamento.ean.toUpperCase()),
      nome: cabecalho.indexOf(mapeamento.nome.toUpperCase()),
      marca: cabecalho.indexOf(mapeamento.marca.toUpperCase()),
      categoria: cabecalho.indexOf(mapeamento.categoria.toUpperCase()),
      qtd: cabecalho.indexOf(mapeamento.qtd.toUpperCase()),
      preco: cabecalho.indexOf(mapeamento.preco.toUpperCase()),
      preco_promo: cabecalho.indexOf(mapeamento.preco_promo.toUpperCase()),
      tipo_regulatorio: cabecalho.indexOf(mapeamento.tipo_regulatorio.toUpperCase()),
    };

    if (idx.ean < 0 || idx.nome < 0 || idx.qtd < 0 || idx.preco < 0) {
      return Response.json(
        {
          error: 'Colunas obrigatórias ausentes no cabeçalho do CSV.',
          cabecalho_encontrado: cabecalho,
        },
        { status: 400, headers: corsHeaders },
      );
    }

    const erros: string[] = [];
    let ignorados = 0;
    const produtosParaUpsert: Array<{
      ean: string;
      nome: string;
      marca: string;
      categoria: string;
      tipo_regulatorio: string;
      exige_receita: boolean;
      vendavel_app: boolean;
      qtd: number;
      preco: number;
      preco_promo: number | null;
    }> = [];

    for (let i = 1; i < linhas.length; i += 1) {
      const cols = linhas[i].split(separador).map(limparCelula);
      const ean = (cols[idx.ean] ?? '').replace(/\D/g, '');
      const nome = cols[idx.nome] ?? '';
      const marca = idx.marca >= 0 && cols[idx.marca] ? cols[idx.marca] : 'Genérico';
      const categoria =
        idx.categoria >= 0 && cols[idx.categoria] ? cols[idx.categoria] : 'Remédios sem receita';
      const qtdNum = parseNumeroBr(cols[idx.qtd] ?? '');
      const precoNum = parseNumeroBr(cols[idx.preco] ?? '');
      const precoPromoNum =
        idx.preco_promo >= 0 ? parseNumeroBr(cols[idx.preco_promo] ?? '') : null;

      const tipoBruto =
        idx.tipo_regulatorio >= 0 ? (cols[idx.tipo_regulatorio] ?? '').toLowerCase() : 'livre';
      const tipoRegulatorio = TIPOS_VALIDOS.has(tipoBruto) ? tipoBruto : 'livre';

      if (
        ean.length < 8 ||
        !nome ||
        qtdNum === null ||
        qtdNum < 0 ||
        precoNum === null ||
        precoNum < 0
      ) {
        ignorados += 1;
        erros.push(`Linha ${i + 1}: dados inválidos ou incompletos (EAN/nome/qtd/preço).`);
        continue;
      }

      const exigeReceita =
        tipoRegulatorio === 'tarja_vermelha' ||
        tipoRegulatorio === 'antimicrobiano' ||
        tipoRegulatorio === 'controlado';
      const vendavelApp = tipoRegulatorio !== 'antimicrobiano' && tipoRegulatorio !== 'controlado';

      const precoPromoFormatado =
        !exigeReceita && precoPromoNum !== null && precoPromoNum >= 0
          ? Math.round(precoPromoNum * 100) / 100
          : null;

      produtosParaUpsert.push({
        ean,
        nome,
        marca,
        categoria,
        tipo_regulatorio: tipoRegulatorio,
        exige_receita: exigeReceita,
        vendavel_app: vendavelApp,
        qtd: Math.trunc(qtdNum),
        preco: Math.round(precoNum * 100) / 100,
        preco_promo: precoPromoFormatado,
      });
    }

    const mapaProdutosUnicos = new Map<string, (typeof produtosParaUpsert)[number]>();
    for (const item of produtosParaUpsert) {
      const existente = mapaProdutosUnicos.get(item.ean);
      if (existente) {
        mapaProdutosUnicos.set(item.ean, {
          ...item,
          qtd: existente.qtd + item.qtd,
        });
      } else {
        mapaProdutosUnicos.set(item.ean, item);
      }
    }
    const listaUnica = Array.from(mapaProdutosUnicos.values());

    if (listaUnica.length === 0) {
      return Response.json(
        { importados: 0, ignorados, erros },
        { status: 400, headers: corsHeaders },
      );
    }

    const { data: produtosSalvos, error: prodError } = await serviceClient
      .from('produto')
      .upsert(
        listaUnica.map((p) => ({
          ean: p.ean,
          nome: p.nome,
          marca: p.marca,
          categoria: p.categoria,
          tipo_regulatorio: p.tipo_regulatorio,
          exige_receita: p.exige_receita,
          vendavel_app: p.vendavel_app,
        })),
        { onConflict: 'ean' },
      )
      .select('id, ean');

    if (prodError || !produtosSalvos) {
      return Response.json(
        { error: prodError?.message ?? 'Erro ao gravar produtos.' },
        { status: 500, headers: corsHeaders },
      );
    }

    const mapaEanId = new Map(produtosSalvos.map((p) => [p.ean, p.id]));
    const estoques = listaUnica
      .map((p) => {
        const produtoId = mapaEanId.get(p.ean);
        if (!produtoId) return null;
        return {
          produto_id: produtoId,
          filial_id,
          qtd: p.qtd,
          preco: p.preco,
          preco_promo: p.preco_promo,
        };
      })
      .filter((item): item is NonNullable<typeof item> => item !== null);

    const { error: estError } = await serviceClient
      .from('estoque_filial')
      .upsert(estoques, { onConflict: 'produto_id,filial_id' });

    if (estError) {
      return Response.json({ error: estError.message }, { status: 500, headers: corsHeaders });
    }

    return Response.json(
      {
        importados: estoques.length,
        ignorados,
        erros,
      },
      { status: 200, headers: corsHeaders },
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
