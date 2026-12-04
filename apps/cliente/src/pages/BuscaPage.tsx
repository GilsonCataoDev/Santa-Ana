import { Link, useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { CATEGORIAS_INICIO, formatarReal } from '@santa-ana/shared';
import { Badge, Card, Input } from '@santa-ana/ui';
import { useFilial } from '../context/filial-context';
import { supabase } from '../lib/supabase';

export function BuscaPage() {
  const { filialSelecionada } = useFilial();
  const [searchParams, setSearchParams] = useSearchParams();

  const termo = searchParams.get('q') ?? '';
  const categoriaAtiva = searchParams.get('categoria') ?? '';

  const {
    data: produtos = [],
    isLoading,
    error,
  } = useQuery({
    queryKey: ['catalogo-filial', filialSelecionada?.id, termo, categoriaAtiva],
    enabled: Boolean(filialSelecionada?.id),
    queryFn: async () => {
      if (!filialSelecionada) return [];

      let query = supabase
        .from('catalogo_filial')
        .select('*')
        .eq('filial_id', filialSelecionada.id)
        .order('nome');

      if (categoriaAtiva) {
        query = query.eq('categoria', categoriaAtiva);
      }

      const termoLimpo = termo.replace(/[(),]/g, ' ').trim();
      if (termoLimpo) {
        query = query.or(`nome.ilike.%${termoLimpo}%,marca.ilike.%${termoLimpo}%`);
      }

      const { data, error: dbError } = await query;
      if (dbError) throw dbError;
      return data ?? [];
    },
  });

  const atualizarFiltro = (chave: 'q' | 'categoria', valor: string) => {
    const proximo = new URLSearchParams(searchParams);
    if (valor) {
      proximo.set(chave, valor);
    } else {
      proximo.delete(chave);
    }
    setSearchParams(proximo, { replace: true });
  };

  return (
    <div className="flex flex-col gap-4">
      <div>
        <h1 className="font-titulo text-xl font-bold text-primaria-escura">Catálogo da loja</h1>
        <p className="text-xs text-slate-600">
          Consultando a view <code>catalogo_filial</code> (somente itens vendáveis com estoque &ge;
          2)
        </p>
      </div>

      <Input
        placeholder="Digite nome do produto ou laboratório..."
        value={termo}
        onChange={(e) => atualizarFiltro('q', e.target.value)}
        aria-label="Filtrar produtos"
      />

      <div className="flex gap-2 overflow-x-auto pb-1">
        <button
          type="button"
          onClick={() => atualizarFiltro('categoria', '')}
          className={`shrink-0 rounded-full px-3 py-1.5 text-xs font-semibold transition ${
            categoriaAtiva === ''
              ? 'bg-primaria text-white'
              : 'bg-white text-primaria-escura hover:bg-white/80'
          }`}
        >
          Todas
        </button>
        {CATEGORIAS_INICIO.map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => atualizarFiltro('categoria', categoriaAtiva === cat ? '' : cat)}
            className={`shrink-0 rounded-full px-3 py-1.5 text-xs font-semibold transition ${
              categoriaAtiva === cat
                ? 'bg-primaria text-white'
                : 'bg-white text-primaria-escura hover:bg-white/80'
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      {isLoading ? (
        <Card>
          <p className="text-sm text-slate-500">Buscando produtos na filial...</p>
        </Card>
      ) : error ? (
        <Card className="border-alerta/30">
          <p className="text-sm font-semibold text-alerta">
            Erro ao consultar catálogo:{' '}
            {error instanceof Error ? error.message : 'erro desconhecido'}
          </p>
        </Card>
      ) : produtos.length === 0 ? (
        <Card>
          <p className="text-sm text-slate-600">
            Nenhum produto disponível encontrado para esse filtro nesta filial.
          </p>
        </Card>
      ) : (
        <div className="flex flex-col gap-3">
          {produtos.map((item) => (
            <Link key={`${item.filial_id}-${item.produto_id}`} to={`/produto/${item.produto_id}`}>
              <Card className="flex items-start justify-between gap-3 transition hover:border-primaria/40">
                <div className="flex flex-col gap-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <Badge variante="primaria">{item.categoria}</Badge>
                    {item.exige_receita ? <Badge variante="alerta">Exige receita</Badge> : null}
                  </div>
                  <p className="font-titulo text-sm font-bold text-primaria-escura">{item.nome}</p>
                  <p className="text-xs text-slate-500">
                    {item.marca} · Estoque: {item.qtd} un.
                  </p>
                </div>

                <div className="shrink-0 text-right">
                  {item.preco_promo !== null ? (
                    <>
                      <p className="text-xs text-slate-400 line-through">
                        {formatarReal(item.preco)}
                      </p>
                      <p className="font-titulo text-base font-bold text-sucesso">
                        {formatarReal(item.preco_promo)}
                      </p>
                    </>
                  ) : (
                    <p className="font-titulo text-base font-bold text-primaria-escura">
                      {formatarReal(item.preco)}
                    </p>
                  )}
                </div>
              </Card>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
