import { useEffect, useMemo, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { LABELS_STATUS_PEDIDO, formatarReal, type Enums, type Tables } from '@santa-ana/shared';
import { Badge, Card } from '@santa-ana/ui';
import { useAuthPainel } from '../context/auth-context';
import { supabase } from '../lib/supabase';

type StatusPedido = Enums<'status_pedido'>;
type PedidoRow = Tables<'pedido'>;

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

export function PedidosPage() {
  const queryClient = useQueryClient();
  const { usuarioLoja } = useAuthPainel();
  const [statusRealtime, setStatusRealtime] = useState<string>('Conectando...');

  const {
    data: pedidos = [],
    isLoading,
    error,
  } = useQuery({
    queryKey: ['pedidos', usuarioLoja?.filial_id ?? 'anon'],
    queryFn: async (): Promise<PedidoRow[]> => {
      const { data, error: dbError } = await supabase
        .from('pedido')
        .select('*')
        .order('created_at', { ascending: false });

      if (dbError) throw dbError;
      return data ?? [];
    },
  });

  useEffect(() => {
    const channel = supabase
      .channel('painel-pedidos-realtime')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'pedido' }, () => {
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

  const pedidosPorStatus = useMemo(() => {
    const mapa = new Map<StatusPedido, PedidoRow[]>();
    for (const status of COLUNAS_KANBAN) {
      mapa.set(status, []);
    }
    for (const pedido of pedidos) {
      mapa.get(pedido.status)?.push(pedido);
    }
    return mapa;
  }, [pedidos]);

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-titulo text-2xl font-bold text-primaria-escura">Kanban de pedidos</h1>
          <p className="text-sm text-slate-600">
            Atualização automática via Supabase Realtime na tabela <code>pedido</code>.
          </p>
        </div>

        <Badge variante={statusRealtime === 'Realtime conectado' ? 'sucesso' : 'neutro'}>
          {statusRealtime}
        </Badge>
      </div>

      {!usuarioLoja ? (
        <Card className="border-primaria/20 bg-white">
          <p className="text-sm text-slate-700">
            Você está visualizando o esqueleto sem usuário autenticado em <code>usuario_loja</code>.
            Por conta das políticas de RLS, apenas pedidos da filial do usuário logado são
            retornados pelo banco.
          </p>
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
                    {lista.map((pedido) => (
                      <Card key={pedido.id} className="p-3">
                        <div className="flex items-center justify-between">
                          <span className="font-titulo text-sm font-bold text-primaria-escura">
                            #{pedido.numero}
                          </span>
                          <Badge variante="neutro">{pedido.tipo_entrega}</Badge>
                        </div>
                        <p className="mt-1 text-xs text-slate-600">
                          Pagamento: {pedido.forma_pagamento}
                        </p>
                        <p className="mt-1 font-titulo text-sm font-bold text-sucesso">
                          {formatarReal(pedido.total)}
                        </p>
                      </Card>
                    ))}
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
