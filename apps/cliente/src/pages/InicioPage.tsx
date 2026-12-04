import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { CATEGORIAS_INICIO, formatarReal } from '@santa-ana/shared';
import { Badge, Button, Card, Input } from '@santa-ana/ui';
import { useFilial } from '../context/filial-context';
import { supabase } from '../lib/supabase';

export function InicioPage() {
  const navigate = useNavigate();
  const { filiais, filialSelecionada, selecionarFilial, carregando, erro } = useFilial();
  const [termoBusca, setTermoBusca] = useState('');

  const { data: zonas = [] } = useQuery({
    queryKey: ['zonas-entrega', filialSelecionada?.id],
    enabled: Boolean(filialSelecionada?.id),
    queryFn: async () => {
      if (!filialSelecionada) return [];
      const { data, error } = await supabase
        .from('zona_entrega')
        .select('*')
        .eq('filial_id', filialSelecionada.id)
        .order('bairro');

      if (error) throw error;
      return data ?? [];
    },
  });

  const aoBuscar = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const q = termoBusca.trim();
    navigate(q ? `/busca?q=${encodeURIComponent(q)}` : '/busca');
  };

  return (
    <div className="flex flex-col gap-5">
      <section aria-labelledby="titulo-loja" className="flex flex-col gap-2.5">
        <div className="flex items-center justify-between">
          <h1 id="titulo-loja" className="font-titulo text-lg font-bold text-primaria-escura">
            Escolha a loja
          </h1>
          <Badge variante="sucesso">2 lojas em PE</Badge>
        </div>

        {carregando ? (
          <Card>
            <p className="text-sm text-slate-500">Carregando filiais...</p>
          </Card>
        ) : erro ? (
          <Card className="border-alerta/30">
            <p className="text-sm font-semibold text-alerta">
              Não foi possível carregar as lojas: {erro}
            </p>
          </Card>
        ) : (
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            {filiais.map((filial) => {
              const selecionada = filialSelecionada?.id === filial.id;
              return (
                <button
                  key={filial.id}
                  type="button"
                  onClick={() => selecionarFilial(filial.id)}
                  className={`rounded-2xl border p-3.5 text-left transition ${
                    selecionada
                      ? 'border-primaria bg-white ring-2 ring-primaria/20'
                      : 'border-primaria/15 bg-white/80 hover:bg-white'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <span className="font-titulo text-sm font-bold text-primaria-escura">
                      {filial.cidade}
                    </span>
                    {selecionada ? <Badge variante="primaria">Ativa</Badge> : null}
                  </div>
                  <p className="mt-1 text-xs text-slate-600">{filial.endereco}</p>
                  <p className="mt-1 text-[11px] text-slate-500">
                    RT: {filial.farmaceutico_nome} · {filial.crf}
                  </p>
                </button>
              );
            })}
          </div>
        )}
      </section>

      <section aria-label="Busca rápida">
        <Card>
          <form onSubmit={aoBuscar} className="flex gap-2">
            <div className="flex-1">
              <Input
                placeholder="Buscar medicamento, fralda, vitamina..."
                value={termoBusca}
                onChange={(e) => setTermoBusca(e.target.value)}
                aria-label="Buscar no catálogo"
              />
            </div>
            <Button type="submit">Buscar</Button>
          </form>
        </Card>
      </section>

      <section aria-labelledby="titulo-categorias" className="flex flex-col gap-2.5">
        <div className="flex items-center justify-between">
          <h2 id="titulo-categorias" className="font-titulo text-lg font-bold text-primaria-escura">
            Categorias
          </h2>
          <Link to="/busca" className="text-xs font-bold text-primaria hover:underline">
            Ver tudo
          </Link>
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          {CATEGORIAS_INICIO.map((categoria) => (
            <Link
              key={categoria}
              to={`/busca?categoria=${encodeURIComponent(categoria)}`}
              className="rounded-2xl border border-primaria/10 bg-white p-3.5 shadow-sm transition hover:border-primaria/40"
            >
              <p className="font-titulo text-sm font-semibold text-primaria-escura">{categoria}</p>
              <p className="mt-0.5 text-xs text-slate-500">Ver itens da filial</p>
            </Link>
          ))}
        </div>
      </section>

      {filialSelecionada ? (
        <section aria-labelledby="titulo-zonas" className="flex flex-col gap-2.5">
          <h2 id="titulo-zonas" className="font-titulo text-base font-bold text-primaria-escura">
            Áreas de entrega · {filialSelecionada.cidade}
          </h2>
          <Card className="flex flex-col gap-2">
            {zonas.map((zona) => (
              <div
                key={zona.id}
                className="flex items-center justify-between border-b border-slate-100 pb-2 text-xs last:border-none last:pb-0"
              >
                <div>
                  <p className="font-semibold text-slate-800">{zona.bairro}</p>
                  <p className="text-slate-500">
                    Prazo est. {zona.prazo_min} min · Mín. {formatarReal(zona.pedido_minimo)}
                  </p>
                </div>
                <Badge variante="sucesso">{formatarReal(zona.taxa)}</Badge>
              </div>
            ))}
          </Card>
        </section>
      ) : null}
    </div>
  );
}
