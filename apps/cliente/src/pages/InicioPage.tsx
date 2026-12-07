import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  CATEGORIAS_INICIO,
  formatarReal,
  limparDigitos,
  verificarFilialAberta,
} from '@santa-ana/shared';
import { Badge, Button, Card, Input } from '@santa-ana/ui';
import { useFilial } from '../context/filial-context';
import { supabase } from '../lib/supabase';

export function InicioPage() {
  const navigate = useNavigate();
  const { filiais, filialSelecionada, selecionarFilial, carregando, erro } = useFilial();
  const [termoBusca, setTermoBusca] = useState('');
  const [cepOuBairro, setCepOuBairro] = useState('');
  const [resultadoCobertura, setResultadoCobertura] = useState<{
    tipo: 'ok' | 'aviso';
    mensagem: string;
  } | null>(null);

  const { data: todasZonas = [] } = useQuery({
    queryKey: ['todas-zonas-ativas'],
    queryFn: async () => {
      const { data, error: dbError } = await supabase
        .from('zona_entrega')
        .select('*')
        .order('bairro');

      if (dbError) throw dbError;
      return data ?? [];
    },
  });

  const zonasFilialAtiva = todasZonas.filter((z) => z.filial_id === filialSelecionada?.id);

  const aoConsultarCobertura = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const entrada = cepOuBairro.trim();
    if (!entrada) {
      setResultadoCobertura(null);
      return;
    }

    const digitos = limparDigitos(entrada);
    if (digitos.length >= 4) {
      const filialPorCep = filiais.find((f) => f.cep_prefixo && digitos.startsWith(f.cep_prefixo));
      if (filialPorCep) {
        selecionarFilial(filialPorCep.id);
        setResultadoCobertura({
          tipo: 'ok',
          mensagem: `CEP atendido pela loja ${filialPorCep.nome} (${filialPorCep.cidade}).`,
        });
        return;
      }
    }

    const termoNorm = entrada.toLowerCase();
    const zonaEncontrada = todasZonas.find(
      (z) =>
        z.bairro.toLowerCase().includes(termoNorm) || z.cidade.toLowerCase().includes(termoNorm),
    );

    if (zonaEncontrada) {
      const filial = filiais.find((f) => f.id === zonaEncontrada.filial_id);
      if (filial) {
        selecionarFilial(filial.id);
        setResultadoCobertura({
          tipo: 'ok',
          mensagem: `Atendemos ${zonaEncontrada.bairro} por ${filial.cidade}: taxa ${formatarReal(
            zonaEncontrada.taxa,
          )} em ~${zonaEncontrada.prazo_min} min.`,
        });
        return;
      }
    }

    setResultadoCobertura({
      tipo: 'aviso',
      mensagem:
        'Não encontramos esse CEP ou bairro nas zonas de entrega cadastradas. Você ainda pode comprar com retirada na loja ou falar no WhatsApp.',
    });
  };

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

        <Card>
          <form onSubmit={aoConsultarCobertura} className="flex gap-2">
            <div className="flex-1">
              <Input
                placeholder="Digite seu CEP (ex.: 55540) ou bairro..."
                value={cepOuBairro}
                onChange={(e) => setCepOuBairro(e.target.value)}
                aria-label="Escolher loja por CEP ou bairro"
              />
            </div>
            <Button type="submit" variante="secundaria">
              Verificar
            </Button>
          </form>
          {resultadoCobertura ? (
            <p
              className={`mt-2 text-xs font-semibold ${
                resultadoCobertura.tipo === 'ok' ? 'text-sucesso' : 'text-alerta'
              }`}
            >
              {resultadoCobertura.mensagem}
            </p>
          ) : null}
        </Card>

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
              const statusHorario = verificarFilialAberta(filial.horarios);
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
                    <div className="flex flex-wrap justify-end gap-1">
                      <Badge variante={statusHorario.aberta ? 'sucesso' : 'alerta'}>
                        {statusHorario.aberta ? 'Aberta agora' : 'Fechada agora'}
                      </Badge>
                      {selecionada ? <Badge variante="primaria">Ativa</Badge> : null}
                    </div>
                  </div>
                  <p className="mt-1 text-xs text-slate-600">{filial.endereco}</p>
                  <p className="mt-0.5 text-[11px] text-slate-500">
                    Hoje: {statusHorario.horarioHoje} · {filial.crf}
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
            {zonasFilialAtiva.map((zona) => (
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
