import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { LABELS_STATUS_PEDIDO, formatarReal, type Enums, type Tables } from '@santa-ana/shared';
import { Badge, Button, Card } from '@santa-ana/ui';
import { useAuthPainel } from '../context/auth-context';
import { tocarAlarmePedidoNovo } from '../lib/alarme';
import { supabase } from '../lib/supabase';

type StatusPedido = Enums<'status_pedido'>;

interface ItemComEan extends Tables<'item_pedido'> {
  produto: { ean: string } | null;
}

interface PedidoPainel extends Tables<'pedido'> {
  item_pedido: ItemComEan[];
  cliente: Pick<Tables<'cliente'>, 'nome' | 'telefone' | 'cpf'> | null;
  evento_pedido: Tables<'evento_pedido'>[];
  pagamento: Tables<'pagamento'>[];
}

const COLUNAS_KANBAN: StatusPedido[] = [
  'criado',
  'aguardando_receita',
  'aguardando_pagamento',
  'confirmado',
  'em_separacao',
  'pronto',
  'saiu_para_entrega',
  'aguardando_retirada',
  'entregue',
  'retirado',
  'cancelado',
  'expirado',
];

function proximoStatusOperacional(pedido: PedidoPainel): StatusPedido | null {
  switch (pedido.status) {
    case 'aguardando_pagamento':
      return 'confirmado';
    case 'confirmado':
      return 'em_separacao';
    case 'em_separacao':
      return 'pronto';
    case 'pronto':
      return pedido.tipo_entrega === 'entrega' ? 'saiu_para_entrega' : 'aguardando_retirada';
    case 'saiu_para_entrega':
      return 'entregue';
    case 'aguardando_retirada':
      return 'retirado';
    default:
      return null;
  }
}

function formatarResumoA7Pharma(pedido: PedidoPainel): string {
  const end = pedido.endereco_snapshot as {
    logradouro?: string;
    numero?: string;
    bairro?: string;
    cidade?: string;
    cep?: string;
    referencia?: string;
  } | null;

  const linhas = [
    `FARMÁCIA SANTA ANA · PEDIDO #${pedido.numero}`,
    `Cliente: ${pedido.cliente?.nome ?? '—'} | Tel: ${pedido.cliente?.telefone ?? '—'}${
      pedido.cliente?.cpf ? ` | CPF: ${pedido.cliente.cpf}` : ''
    }`,
    `Tipo: ${pedido.tipo_entrega.toUpperCase()} | Pagamento: ${pedido.forma_pagamento}${
      pedido.troco_para ? ` (Troco p/ ${formatarReal(pedido.troco_para)})` : ''
    }`,
    end
      ? `Endereço: ${end.logradouro ?? ''}, ${end.numero ?? ''} - ${end.bairro ?? ''}, ${end.cidade ?? ''} (CEP ${end.cep ?? ''})${
          end.referencia ? ` | Ref: ${end.referencia}` : ''
        }`
      : 'Endereço: Retirada no balcão',
    '--- ITENS (EAN / Qtd / Unit.) ---',
    ...pedido.item_pedido.map(
      (it) =>
        `${it.qtd}x [${it.produto?.ean ?? 'SEM-EAN'}] ${it.nome_snapshot} (${formatarReal(
          it.preco_unit,
        )})`,
    ),
    `Subtotal: ${formatarReal(pedido.subtotal)} | Frete: ${formatarReal(pedido.frete)} | TOTAL: ${formatarReal(pedido.total)}`,
  ];

  if (pedido.observacao) {
    linhas.push(`Obs: ${pedido.observacao}`);
  }

  return linhas.join('\n');
}

export function PedidosPage() {
  const queryClient = useQueryClient();
  const { usuarioLoja } = useAuthPainel();
  const [statusRealtime, setStatusRealtime] = useState<string>('Conectando...');
  const [erroAcao, setErroAcao] = useState<string | null>(null);
  const [somAtivo, setSomAtivo] = useState<boolean>(() => {
    try {
      return localStorage.getItem('santa-ana:alarme-som') !== 'off';
    } catch {
      return true;
    }
  });
  const [novoPedidoAlerta, setNovoPedidoAlerta] = useState<number | null>(null);
  const [pedidoDetalheId, setPedidoDetalheId] = useState<string | null>(null);
  const [confirmarCancelamentoId, setConfirmarCancelamentoId] = useState<string | null>(null);
  const [resumoCopiado, setResumoCopiado] = useState(false);

  const somAtivoRef = useRef(somAtivo);
  somAtivoRef.current = somAtivo;

  const alternarSom = () => {
    const proximo = !somAtivo;
    setSomAtivo(proximo);
    try {
      localStorage.setItem('santa-ana:alarme-som', proximo ? 'on' : 'off');
    } catch {
      // ignora indisponibilidade de localStorage
    }
    if (proximo) {
      tocarAlarmePedidoNovo();
    }
  };

  const {
    data: pedidos = [],
    isLoading,
    error,
  } = useQuery({
    queryKey: ['pedidos', usuarioLoja?.filial_id ?? 'anon'],
    queryFn: async (): Promise<PedidoPainel[]> => {
      const { data, error: dbError } = await supabase
        .from('pedido')
        .select(
          '*, item_pedido(*, produto(ean)), cliente(nome, telefone, cpf), evento_pedido(*), pagamento(*)',
        )
        .order('created_at', { ascending: false });

      if (dbError) throw dbError;
      return (data ?? []) as PedidoPainel[];
    },
  });

  useEffect(() => {
    const channel = supabase
      .channel('painel-pedidos-realtime')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'pedido' }, (payload) => {
        if (payload.eventType === 'INSERT') {
          const numero = (payload.new as { numero?: number } | null)?.numero ?? null;
          setNovoPedidoAlerta(numero);
          if (somAtivoRef.current) {
            tocarAlarmePedidoNovo();
          }
        }
        void queryClient.invalidateQueries({ queryKey: ['pedidos'] });
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'receita' }, () => {
        void queryClient.invalidateQueries({ queryKey: ['pedidos'] });
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'pagamento' }, () => {
        void queryClient.invalidateQueries({ queryKey: ['pedidos'] });
      })
      .subscribe((status) => {
        if (status === 'SUBSCRIBED') {
          setStatusRealtime('Realtime conectado');
        } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
          setStatusRealtime('Realtime indisponível');
        } else {
          setStatusRealtime('Conectando...');
        }
      });

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [queryClient]);

  const avancarStatusMutation = useMutation({
    mutationFn: async ({
      pedidoId,
      novoStatus,
    }: {
      pedidoId: string;
      novoStatus: StatusPedido;
    }) => {
      const { error: rpcError } = await supabase.rpc('avancar_status_pedido', {
        p_pedido_id: pedidoId,
        p_novo_status: novoStatus,
      });
      if (rpcError) throw rpcError;
    },
    onSuccess: async () => {
      setErroAcao(null);
      setConfirmarCancelamentoId(null);
      await queryClient.invalidateQueries({ queryKey: ['pedidos'] });
    },
    onError: (err) => {
      setErroAcao(err instanceof Error ? err.message : 'Não foi possível atualizar o pedido.');
    },
  });

  const confirmarReceitaEntregaMutation = useMutation({
    mutationFn: async (pedidoId: string) => {
      const { error: rpcError } = await supabase.rpc('confirmar_conferencia_receita_entrega', {
        p_pedido_id: pedidoId,
      });
      if (rpcError) throw rpcError;
    },
    onSuccess: () => {
      setErroAcao(null);
    },
    onError: (err) => {
      setErroAcao(err instanceof Error ? err.message : 'Erro ao confirmar receita física.');
    },
  });

  const pedidosPorStatus = useMemo(() => {
    const mapa = new Map<StatusPedido, PedidoPainel[]>();
    for (const status of COLUNAS_KANBAN) {
      mapa.set(status, []);
    }
    for (const pedido of pedidos) {
      mapa.get(pedido.status)?.push(pedido);
    }
    return mapa;
  }, [pedidos]);

  const pedidoDetalhe = useMemo(
    () => pedidos.find((p) => p.id === pedidoDetalheId) ?? null,
    [pedidos, pedidoDetalheId],
  );

  const copiarResumoPdv = async (pedido: PedidoPainel) => {
    try {
      await navigator.clipboard.writeText(formatarResumoA7Pharma(pedido));
      setResumoCopiado(true);
      window.setTimeout(() => setResumoCopiado(false), 2500);
    } catch {
      setErroAcao('Não foi possível copiar o resumo automaticamente.');
    }
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-titulo text-2xl font-bold text-primaria-escura">Kanban de pedidos</h1>
          <p className="text-sm text-slate-600">
            Atualização automática via Supabase Realtime na tabela <code>pedido</code>.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button tamanho="sm" variante="secundaria" onClick={alternarSom}>
            {somAtivo ? 'Alarme: ativo' : 'Alarme: silenciado'}
          </Button>
          <Button tamanho="sm" variante="fantasma" onClick={() => tocarAlarmePedidoNovo()}>
            Testar alarme
          </Button>
          <Badge variante={statusRealtime === 'Realtime conectado' ? 'sucesso' : 'neutro'}>
            {statusRealtime}
          </Badge>
        </div>
      </div>

      {novoPedidoAlerta !== null ? (
        <Card className="flex items-center justify-between gap-3 border-sucesso bg-sucesso/10">
          <p className="font-titulo text-sm font-bold text-sucesso">
            Novo pedido recebido no balcão! Pedido #{novoPedidoAlerta}
          </p>
          <Button tamanho="sm" variante="secundaria" onClick={() => setNovoPedidoAlerta(null)}>
            Dispensar
          </Button>
        </Card>
      ) : null}

      {!usuarioLoja ? (
        <Card className="border-primaria/20 bg-white">
          <p className="text-sm text-slate-700">
            Você está visualizando o esqueleto sem usuário autenticado em <code>usuario_loja</code>.
            Entre na tela de{' '}
            <Link to="/login" className="font-bold text-primaria underline">
              Login
            </Link>{' '}
            para visualizar os pedidos da filial.
          </p>
        </Card>
      ) : null}

      {erroAcao ? (
        <Card className="border-alerta/40 bg-alerta/5">
          <p className="text-sm font-semibold text-alerta">{erroAcao}</p>
        </Card>
      ) : null}

      {pedidoDetalhe ? (
        <Card className="border-primaria/30 bg-white p-5">
          <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-3">
            <div>
              <div className="flex items-center gap-2">
                <h2 className="font-titulo text-xl font-bold text-primaria-escura">
                  Comanda / Lançamento PDV · #{pedidoDetalhe.numero}
                </h2>
                <Badge variante="primaria">{LABELS_STATUS_PEDIDO[pedidoDetalhe.status]}</Badge>
              </div>
              <p className="mt-0.5 text-xs text-slate-500">
                Criado em {new Date(pedidoDetalhe.created_at).toLocaleString('pt-BR')} ·{' '}
                {pedidoDetalhe.tipo_entrega === 'entrega' ? 'Entrega' : 'Retirada no balcão'}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button tamanho="sm" onClick={() => void copiarResumoPdv(pedidoDetalhe)}>
                {resumoCopiado ? 'Resumo copiado!' : 'Copiar resumo p/ A7Pharma'}
              </Button>
              <Button tamanho="sm" variante="secundaria" onClick={() => window.print()}>
                Imprimir comanda
              </Button>
              <Button
                tamanho="sm"
                variante="fantasma"
                onClick={() => {
                  setPedidoDetalheId(null);
                  setConfirmarCancelamentoId(null);
                }}
              >
                Fechar
              </Button>
            </div>
          </div>

          <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-2">
            <div className="flex flex-col gap-3">
              <div className="rounded-xl bg-fundo-claro p-3 text-xs">
                <p className="font-titulo text-sm font-bold text-primaria-escura">
                  Dados do cliente
                </p>
                <p className="mt-1 font-semibold">{pedidoDetalhe.cliente?.nome ?? '—'}</p>
                <p>Telefone: {pedidoDetalhe.cliente?.telefone ?? '—'}</p>
                <p>CPF p/ cupom fiscal: {pedidoDetalhe.cliente?.cpf ?? 'Não informado'}</p>
              </div>

              {(() => {
                const end = pedidoDetalhe.endereco_snapshot as {
                  logradouro?: string;
                  numero?: string;
                  bairro?: string;
                  cidade?: string;
                  cep?: string;
                  referencia?: string;
                } | null;
                if (!end) return null;
                return (
                  <div className="rounded-xl border border-slate-200 p-3 text-xs">
                    <p className="font-titulo text-sm font-bold text-primaria-escura">
                      Endereço de entrega
                    </p>
                    <p className="mt-1 font-semibold">
                      {end.logradouro}, {end.numero} — {end.bairro}
                    </p>
                    <p>
                      {end.cidade} · CEP {end.cep}
                    </p>
                    {end.referencia ? <p>Ref.: {end.referencia}</p> : null}
                  </div>
                );
              })()}

              <div className="rounded-xl border border-slate-200 p-3 text-xs">
                <p className="font-titulo text-sm font-bold text-primaria-escura">
                  Pagamento e observações
                </p>
                <p className="mt-1">
                  Forma: <strong>{pedidoDetalhe.forma_pagamento}</strong>
                  {pedidoDetalhe.troco_para
                    ? ` · Troco para ${formatarReal(pedidoDetalhe.troco_para)}`
                    : ''}
                </p>
                {pedidoDetalhe.pagamento.length > 0 ? (
                  <p className="mt-0.5 text-slate-600">
                    Gateway: {pedidoDetalhe.pagamento[0].gateway} (
                    {pedidoDetalhe.pagamento[0].status})
                  </p>
                ) : null}
                {pedidoDetalhe.observacao ? (
                  <p className="mt-1 text-slate-700">Obs.: {pedidoDetalhe.observacao}</p>
                ) : null}
              </div>
            </div>

            <div className="flex flex-col gap-3">
              <div className="rounded-xl border border-slate-200 p-3 text-xs">
                <p className="font-titulo text-sm font-bold text-primaria-escura">
                  Itens (com código EAN para bipar/digitar no A7Pharma)
                </p>
                <div className="mt-2 flex flex-col gap-1.5">
                  {pedidoDetalhe.item_pedido.map((it) => (
                    <div
                      key={it.id}
                      className="flex items-center justify-between gap-2 border-b border-slate-100 pb-1.5 last:border-none"
                    >
                      <div>
                        <p className="font-semibold text-slate-800">
                          {it.qtd}× {it.nome_snapshot}
                        </p>
                        <p className="font-mono text-[11px] text-slate-500">
                          EAN: {it.produto?.ean ?? '—'} · Unit.: {formatarReal(it.preco_unit)}
                        </p>
                      </div>
                      <span className="font-bold text-primaria-escura">
                        {formatarReal(it.preco_unit * it.qtd)}
                      </span>
                    </div>
                  ))}
                </div>
                <div className="mt-2 flex justify-between border-t border-slate-100 pt-2 text-xs">
                  <span>Subtotal: {formatarReal(pedidoDetalhe.subtotal)}</span>
                  <span>Frete: {formatarReal(pedidoDetalhe.frete)}</span>
                  <span className="font-titulo text-sm font-bold text-sucesso">
                    Total: {formatarReal(pedidoDetalhe.total)}
                  </span>
                </div>
              </div>

              <div className="rounded-xl border border-slate-200 p-3 text-xs">
                <p className="font-titulo text-sm font-bold text-primaria-escura">
                  Auditoria de status
                </p>
                <ul className="mt-1.5 flex flex-col gap-1 text-[11px] text-slate-600">
                  {[...pedidoDetalhe.evento_pedido]
                    .sort((a, b) => a.created_at.localeCompare(b.created_at))
                    .map((ev) => (
                      <li key={ev.id}>
                        {new Date(ev.created_at).toLocaleString('pt-BR')} —{' '}
                        {ev.de ? LABELS_STATUS_PEDIDO[ev.de] : 'Início'} &rarr;{' '}
                        <strong>{LABELS_STATUS_PEDIDO[ev.para]}</strong>
                      </li>
                    ))}
                </ul>
              </div>

              {usuarioLoja &&
              usuarioLoja.papel !== 'entregador' &&
              !['entregue', 'retirado', 'cancelado', 'expirado'].includes(pedidoDetalhe.status) ? (
                <div className="flex items-center justify-end gap-2">
                  {confirmarCancelamentoId === pedidoDetalhe.id ? (
                    <>
                      <span className="text-xs font-semibold text-alerta">
                        Confirmar cancelamento e estorno de estoque?
                      </span>
                      <Button
                        tamanho="sm"
                        variante="alerta"
                        disabled={avancarStatusMutation.isPending}
                        onClick={() =>
                          avancarStatusMutation.mutate({
                            pedidoId: pedidoDetalhe.id,
                            novoStatus: 'cancelado',
                          })
                        }
                      >
                        Sim, cancelar
                      </Button>
                      <Button
                        tamanho="sm"
                        variante="fantasma"
                        onClick={() => setConfirmarCancelamentoId(null)}
                      >
                        Voltar
                      </Button>
                    </>
                  ) : (
                    <Button
                      tamanho="sm"
                      variante="alerta"
                      onClick={() => setConfirmarCancelamentoId(pedidoDetalhe.id)}
                    >
                      Cancelar pedido
                    </Button>
                  )}
                </div>
              ) : null}
            </div>
          </div>
        </Card>
      ) : null}

      {isLoading ? (
        <Card>
          <p className="text-sm text-slate-500">Carregando pedidos...</p>
        </Card>
      ) : error ? (
        <Card className="border-alerta/30">
          <p className="text-sm font-semibold text-alerta">
            Erro ao carregar pedidos: {error instanceof Error ? error.message : 'erro desconhecido'}
          </p>
        </Card>
      ) : (
        <div className="flex gap-3 overflow-x-auto pb-4">
          {COLUNAS_KANBAN.map((status) => {
            const lista = pedidosPorStatus.get(status) ?? [];
            return (
              <section
                key={status}
                className="flex w-72 shrink-0 flex-col gap-2.5 rounded-2xl border border-primaria/10 bg-white/80 p-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <h2 className="font-titulo text-sm font-bold text-primaria-escura">
                    {LABELS_STATUS_PEDIDO[status]}
                  </h2>
                  <Badge variante={lista.length > 0 ? 'primaria' : 'neutro'}>{lista.length}</Badge>
                </div>

                {lista.length === 0 ? (
                  <p className="rounded-xl border border-dashed border-slate-200 px-3 py-4 text-center text-xs text-slate-400">
                    Nenhum pedido
                  </p>
                ) : (
                  <div className="flex flex-col gap-2">
                    {lista.map((pedido) => {
                      const proximo = proximoStatusOperacional(pedido);
                      const temReceita = pedido.item_pedido.some((i) => i.exige_receita);
                      const endereco = pedido.endereco_snapshot as { bairro?: string } | null;

                      return (
                        <Card key={pedido.id} className="flex flex-col gap-2 p-3">
                          <div className="flex items-center justify-between">
                            <span className="font-titulo text-sm font-bold text-primaria-escura">
                              #{pedido.numero}
                            </span>
                            <div className="flex gap-1">
                              {temReceita ? <Badge variante="alerta">Receita</Badge> : null}
                              <Badge variante="neutro">{pedido.tipo_entrega}</Badge>
                            </div>
                          </div>

                          {pedido.cliente ? (
                            <p className="text-xs font-semibold text-slate-700">
                              {pedido.cliente.nome} · {pedido.cliente.telefone}
                            </p>
                          ) : null}

                          {endereco?.bairro ? (
                            <p className="text-xs text-slate-500">Bairro: {endereco.bairro}</p>
                          ) : null}

                          <ul className="text-[11px] text-slate-600">
                            {pedido.item_pedido.map((it) => (
                              <li key={it.id}>
                                {it.qtd}× {it.nome_snapshot}
                              </li>
                            ))}
                          </ul>

                          <div className="flex items-center justify-between text-xs">
                            <span className="text-slate-500">{pedido.forma_pagamento}</span>
                            <span className="font-titulo text-sm font-bold text-sucesso">
                              {formatarReal(pedido.total)}
                            </span>
                          </div>

                          <Button
                            tamanho="sm"
                            variante="fantasma"
                            onClick={() => {
                              setPedidoDetalheId(pedido.id);
                              setConfirmarCancelamentoId(null);
                            }}
                          >
                            Ver detalhes / PDV
                          </Button>

                          {temReceita &&
                          (pedido.status === 'saiu_para_entrega' ||
                            pedido.status === 'aguardando_retirada') ? (
                            <Button
                              tamanho="sm"
                              variante="secundaria"
                              disabled={confirmarReceitaEntregaMutation.isPending}
                              onClick={() => confirmarReceitaEntregaMutation.mutate(pedido.id)}
                            >
                              Confirmar receita física
                            </Button>
                          ) : null}

                          {proximo && usuarioLoja ? (
                            <Button
                              tamanho="sm"
                              disabled={avancarStatusMutation.isPending}
                              onClick={() =>
                                avancarStatusMutation.mutate({
                                  pedidoId: pedido.id,
                                  novoStatus: proximo,
                                })
                              }
                            >
                              Mover para: {LABELS_STATUS_PEDIDO[proximo]}
                            </Button>
                          ) : null}
                        </Card>
                      );
                    })}
                  </div>
                )}
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}
