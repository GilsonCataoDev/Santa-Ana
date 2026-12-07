import { useState, type ChangeEvent, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  formatarReal,
  mapeamentoA7PharmaSchema,
  type MapeamentoA7Pharma,
  type Tables,
} from '@santa-ana/shared';
import { Badge, Button, Card, Input } from '@santa-ana/ui';
import { useAuthPainel } from '../context/auth-context';
import { supabase } from '../lib/supabase';

interface EstoqueComProduto extends Tables<'estoque_filial'> {
  produto: Tables<'produto'> | null;
}

const STORAGE_MAP_KEY = 'santa-ana:a7pharma-map';
const MAP_PADRAO: MapeamentoA7Pharma = mapeamentoA7PharmaSchema.parse({});

function lerMapeamentoInicial(): MapeamentoA7Pharma {
  try {
    const raw = localStorage.getItem(STORAGE_MAP_KEY);
    if (!raw) return MAP_PADRAO;
    return mapeamentoA7PharmaSchema.parse(JSON.parse(raw));
  } catch {
    return MAP_PADRAO;
  }
}

export function ProdutosPage() {
  const queryClient = useQueryClient();
  const { usuarioLoja } = useAuthPainel();
  const [busca, setBusca] = useState('');
  const [edicao, setEdicao] = useState<
    Record<string, { qtd: string; preco: string; preco_promo: string }>
  >({});

  const [csv, setCsv] = useState(
    'COD_BARRAS;DESCRICAO;LABORATORIO;GRUPO;ESTOQUE;PRECO_VENDA;PRECO_PROMO;TIPO_REGULATORIO\n7891000000011;Dipirona Monoidratada 500mg 10 comp;Medley;Remédios sem receita;28;11,90;8,90;mip',
  );
  const [separador, setSeparador] = useState<';' | ','>(';');
  const [mapeamento, setMapeamento] = useState<MapeamentoA7Pharma>(lerMapeamentoInicial);
  const [mostrarMapeamento, setMostrarMapeamento] = useState(false);
  const [nomeArquivoCsv, setNomeArquivoCsv] = useState<string | null>(null);
  const [resultadoImport, setResultadoImport] = useState<{
    resumo: string;
    erros: string[];
  } | null>(null);
  const [erroAcao, setErroAcao] = useState<string | null>(null);

  const ehAdmin = usuarioLoja?.papel === 'admin';

  const atualizarMapeamento = (campo: keyof MapeamentoA7Pharma, valor: string) => {
    const proximo = { ...mapeamento, [campo]: valor };
    setMapeamento(proximo);
    try {
      localStorage.setItem(STORAGE_MAP_KEY, JSON.stringify(proximo));
    } catch {
      // ignora indisponibilidade de localStorage
    }
  };

  const aoSelecionarArquivoCsv = async (event: ChangeEvent<HTMLInputElement>) => {
    const arquivo = event.target.files?.[0];
    event.target.value = '';
    if (!arquivo) return;

    try {
      const buffer = await arquivo.arrayBuffer();
      let texto: string;
      try {
        texto = new TextDecoder('utf-8', { fatal: true }).decode(buffer);
      } catch {
        texto = new TextDecoder('windows-1252').decode(buffer);
      }
      setCsv(texto);
      setNomeArquivoCsv(arquivo.name);
      setErroAcao(null);
    } catch {
      setErroAcao('Não foi possível ler o arquivo CSV selecionado.');
    }
  };

  const { data: itens = [], isLoading } = useQuery({
    queryKey: ['estoque-painel', usuarioLoja?.filial_id],
    enabled: Boolean(usuarioLoja?.filial_id),
    queryFn: async (): Promise<EstoqueComProduto[]> => {
      if (!usuarioLoja) return [];
      const { data, error } = await supabase
        .from('estoque_filial')
        .select('*, produto(*)')
        .eq('filial_id', usuarioLoja.filial_id);

      if (error) throw error;
      return (data ?? []) as EstoqueComProduto[];
    },
  });

  const atualizarEstoqueMutation = useMutation({
    mutationFn: async (item: EstoqueComProduto) => {
      if (!usuarioLoja) return;
      const form = edicao[item.produto_id];
      const qtd = form ? Number(form.qtd) : item.qtd;
      const preco = form ? Number(form.preco.replace(',', '.')) : item.preco;
      const precoPromo =
        form && form.preco_promo.trim() !== '' ? Number(form.preco_promo.replace(',', '.')) : null;

      const { error } = await supabase
        .from('estoque_filial')
        .update({ qtd, preco, preco_promo: precoPromo })
        .eq('produto_id', item.produto_id)
        .eq('filial_id', usuarioLoja.filial_id);

      if (error) throw error;
    },
    onSuccess: async () => {
      setErroAcao(null);
      await queryClient.invalidateQueries({ queryKey: ['estoque-painel'] });
    },
    onError: (err) => {
      setErroAcao(err instanceof Error ? err.message : 'Erro ao atualizar estoque.');
    },
  });

  const importarCsvMutation = useMutation({
    mutationFn: async () => {
      if (!usuarioLoja) throw new Error('Faça login como admin da filial.');
      const { data, error } = await supabase.functions.invoke('importar-estoque', {
        body: {
          filial_id: usuarioLoja.filial_id,
          csv,
          separador,
          mapeamento,
        },
      });
      if (error) throw error;
      return data as { importados?: number; ignorados?: number; erros?: string[] };
    },
    onSuccess: async (data) => {
      setErroAcao(null);
      const listaErros = Array.isArray(data.erros) ? data.erros : [];
      setResultadoImport({
        resumo: `Importados: ${data.importados ?? 0} · Ignorados: ${data.ignorados ?? 0} · Erros: ${listaErros.length}`,
        erros: listaErros,
      });
      await queryClient.invalidateQueries({ queryKey: ['estoque-painel'] });
    },
    onError: (err) => {
      setResultadoImport(null);
      setErroAcao(err instanceof Error ? err.message : 'Erro ao importar CSV.');
    },
  });

  if (!usuarioLoja) {
    return (
      <Card className="max-w-xl">
        <Badge variante="alerta">Autenticação necessária</Badge>
        <h1 className="mt-2 font-titulo text-2xl font-bold text-primaria-escura">
          Produtos e estoque
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Faça login com um usuário da loja para consultar o estoque da sua filial.
        </p>
      </Card>
    );
  }

  const filtrados = itens.filter((it) => {
    const t = busca.trim().toLowerCase();
    if (!t) return true;
    return (
      it.produto?.nome.toLowerCase().includes(t) ||
      it.produto?.ean.includes(t) ||
      it.produto?.marca.toLowerCase().includes(t)
    );
  });

  return (
    <div className="flex flex-col gap-5">
      <div>
        <h1 className="font-titulo text-2xl font-bold text-primaria-escura">
          Produtos e estoque da filial
        </h1>
        <p className="text-sm text-slate-600">
          Somente itens com <code>vendavel_app = true</code> e <code>qtd &ge; 2</code> aparecem no
          app do cliente.
        </p>
      </div>

      {erroAcao ? (
        <Card className="border-alerta/40">
          <p className="text-sm font-semibold text-alerta">{erroAcao}</p>
        </Card>
      ) : null}

      {ehAdmin ? (
        <Card className="flex flex-col gap-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-titulo text-base font-bold text-primaria-escura">
              Importar CSV do A7Pharma (Alpha7)
            </h2>
            <div className="flex items-center gap-2">
              <label className="cursor-pointer rounded-xl bg-fundo-claro px-3 py-1.5 text-xs font-semibold text-primaria-escura hover:bg-primaria/15">
                Carregar arquivo .CSV
                <input
                  type="file"
                  accept=".csv,.txt"
                  className="sr-only"
                  onChange={(e) => void aoSelecionarArquivoCsv(e)}
                />
              </label>
              <Button
                tamanho="sm"
                variante="fantasma"
                onClick={() => setMostrarMapeamento((v) => !v)}
              >
                {mostrarMapeamento ? 'Ocultar colunas' : 'Mapear colunas do A7Pharma'}
              </Button>
            </div>
          </div>

          {nomeArquivoCsv ? (
            <p className="text-xs text-slate-600">
              Arquivo carregado: <strong>{nomeArquivoCsv}</strong>
            </p>
          ) : null}

          {mostrarMapeamento ? (
            <div className="grid grid-cols-2 gap-2 rounded-xl bg-fundo-claro p-3 sm:grid-cols-4">
              <Input
                label="Coluna EAN"
                value={mapeamento.ean}
                onChange={(e) => atualizarMapeamento('ean', e.target.value)}
              />
              <Input
                label="Coluna Nome"
                value={mapeamento.nome}
                onChange={(e) => atualizarMapeamento('nome', e.target.value)}
              />
              <Input
                label="Coluna Marca"
                value={mapeamento.marca}
                onChange={(e) => atualizarMapeamento('marca', e.target.value)}
              />
              <Input
                label="Coluna Categoria"
                value={mapeamento.categoria}
                onChange={(e) => atualizarMapeamento('categoria', e.target.value)}
              />
              <Input
                label="Coluna Estoque"
                value={mapeamento.qtd}
                onChange={(e) => atualizarMapeamento('qtd', e.target.value)}
              />
              <Input
                label="Coluna Preço"
                value={mapeamento.preco}
                onChange={(e) => atualizarMapeamento('preco', e.target.value)}
              />
              <Input
                label="Coluna Promo"
                value={mapeamento.preco_promo}
                onChange={(e) => atualizarMapeamento('preco_promo', e.target.value)}
              />
              <Input
                label="Coluna Regulatório"
                value={mapeamento.tipo_regulatorio}
                onChange={(e) => atualizarMapeamento('tipo_regulatorio', e.target.value)}
              />
            </div>
          ) : null}

          <form
            onSubmit={(e: FormEvent) => {
              e.preventDefault();
              importarCsvMutation.mutate();
            }}
            className="flex flex-col gap-3"
          >
            <div className="flex items-center gap-3 text-xs">
              <span className="font-semibold text-slate-700">Separador:</span>
              <button
                type="button"
                onClick={() => setSeparador(';')}
                className={`rounded-lg px-2.5 py-1 font-semibold ${
                  separador === ';' ? 'bg-primaria text-white' : 'bg-fundo-claro'
                }`}
              >
                Ponto e vírgula (;)
              </button>
              <button
                type="button"
                onClick={() => setSeparador(',')}
                className={`rounded-lg px-2.5 py-1 font-semibold ${
                  separador === ',' ? 'bg-primaria text-white' : 'bg-fundo-claro'
                }`}
              >
                Vírgula (,)
              </button>
            </div>

            <textarea
              rows={4}
              value={csv}
              onChange={(e) => setCsv(e.target.value)}
              className="w-full rounded-xl border border-slate-200 p-3 font-mono text-xs focus:border-primaria focus:outline-none"
            />

            <div className="flex items-center gap-3">
              <Button type="submit" tamanho="sm" disabled={importarCsvMutation.isPending}>
                {importarCsvMutation.isPending ? 'Importando...' : 'Importar estoque'}
              </Button>
              {resultadoImport ? (
                <span className="text-xs font-semibold text-sucesso">{resultadoImport.resumo}</span>
              ) : null}
            </div>

            {resultadoImport && resultadoImport.erros.length > 0 ? (
              <div className="rounded-xl border border-alerta/30 bg-alerta/5 p-3 text-xs text-alerta">
                <p className="font-semibold">
                  Linhas ignoradas ({resultadoImport.erros.length} no total):
                </p>
                <ul className="mt-1 list-disc pl-4">
                  {resultadoImport.erros.slice(0, 10).map((msg, i) => (
                    <li key={i}>{msg}</li>
                  ))}
                </ul>
              </div>
            ) : null}
          </form>
        </Card>
      ) : null}

      <Input
        placeholder="Filtrar por nome, marca ou EAN..."
        value={busca}
        onChange={(e) => setBusca(e.target.value)}
      />

      {isLoading ? (
        <Card>
          <p className="text-sm text-slate-500">Carregando estoque...</p>
        </Card>
      ) : (
        <div className="flex flex-col gap-2.5">
          {filtrados.map((item) => {
            const p = item.produto;
            if (!p) return null;
            const visivelNoApp =
              p.vendavel_app &&
              item.qtd >= 2 &&
              p.tipo_regulatorio !== 'controlado' &&
              p.tipo_regulatorio !== 'antimicrobiano';

            const form = edicao[item.produto_id] ?? {
              qtd: String(item.qtd),
              preco: String(item.preco),
              preco_promo: item.preco_promo !== null ? String(item.preco_promo) : '',
            };

            return (
              <Card key={item.produto_id} className="flex flex-col gap-2">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Badge variante={visivelNoApp ? 'sucesso' : 'alerta'}>
                        {visivelNoApp ? 'Visível no app' : 'Oculto no app'}
                      </Badge>
                      <Badge variante="neutro">{p.tipo_regulatorio}</Badge>
                    </div>
                    <p className="mt-1 font-titulo text-sm font-bold text-primaria-escura">
                      {p.nome}
                    </p>
                    <p className="text-xs text-slate-500">
                      {p.marca} · EAN {p.ean} · {p.categoria}
                    </p>
                  </div>

                  <div className="text-right text-xs">
                    <p className="font-titulo text-sm font-bold text-primaria-escura">
                      {formatarReal(item.preco_promo ?? item.preco)}
                    </p>
                    <p className="text-slate-500">Qtd: {item.qtd}</p>
                  </div>
                </div>

                {ehAdmin ? (
                  <div className="grid grid-cols-2 gap-2 border-t border-slate-100 pt-2 sm:grid-cols-4">
                    <Input
                      label="Qtd"
                      value={form.qtd}
                      onChange={(e) =>
                        setEdicao((prev) => ({
                          ...prev,
                          [item.produto_id]: { ...form, qtd: e.target.value },
                        }))
                      }
                    />
                    <Input
                      label="Preço"
                      value={form.preco}
                      onChange={(e) =>
                        setEdicao((prev) => ({
                          ...prev,
                          [item.produto_id]: { ...form, preco: e.target.value },
                        }))
                      }
                    />
                    <Input
                      label="Promo"
                      value={form.preco_promo}
                      onChange={(e) =>
                        setEdicao((prev) => ({
                          ...prev,
                          [item.produto_id]: { ...form, preco_promo: e.target.value },
                        }))
                      }
                    />
                    <div className="flex items-end">
                      <Button
                        tamanho="sm"
                        variante="secundaria"
                        className="w-full"
                        disabled={atualizarEstoqueMutation.isPending}
                        onClick={() => atualizarEstoqueMutation.mutate(item)}
                      >
                        Salvar
                      </Button>
                    </div>
                  </div>
                ) : null}
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
