import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { LABELS_STATUS_PEDIDO, formatarReal, type Enums, type Tables } from '@santa-ana/shared';
import { Badge, Button, Card } from '@santa-ana/ui';
import { useAuthPainel } from '../context/auth-context';
import { supabase } from '../lib/supabase';

interface PedidoEntrega extends Tables<'pedido'> {
  cliente: Pick<Tables<'cliente'>, 'nome' | 'telefone'> | null;
  item_pedido: Tables<'item_pedido'>[];
}

export function EntregadoresPage() {
  const queryClient = useQueryClient();
  const { usuarioLoja } = useAuthPainel();
  const [erroAcao, setErroAcao] = useState<string | null>(null);
  const [msgOk, setMsgOk] = useState<string | null>(null);

  const { data: entregas = [], isLoading } = useQuery({
    queryKey: ['entregas-filial', usuarioLoja?.filial_id],
    enabled: Boolean(usuarioLoja?.filial_id),
    queryFn: async (): Promise<PedidoEntrega[]> => {
      const { data, error } = await supabase
        .from('pedido')
        .select('*, cliente(nome, telefone), item_pedido(*)')
        .eq('tipo_entrega', 'entrega')
        .in('status', ['pronto', 'saiu_para_entrega', 'entregue'])
        .order('created_at', { ascending: false });

      if (error) throw error;
      return (data ?? []) as PedidoEntrega[];
    },
  });

  const confirmarReceitaMutation = useMutation({
    mutationFn: async (pedidoId: string) => {
      const { error } = await supabase.rpc('confirmar_conferencia_receita_entrega', {
        p_pedido_id: pedidoId,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      setErroAcao(null);
      setMsgOk('Conferência de receita física registrada para entrega.');
    },
    onError: (err) => {
      setMsgOk(null);
      setErroAcao(err instanceof Error ? err.message : 'Erro ao confirmar receita física.');
    },
  });

  const moverEntregaMutation = useMutation({
    mutationFn: async ({
      pedidoId,
      novoStatus,
    }: {
      pedidoId: string;
      novoStatus: Enums<'status_pedido'>;
    }) => {
      const { error } = await supabase.rpc('avancar_status_pedido', {
        p_pedido_id: pedidoId,
        p_novo_status: novoStatus,
      });
      if (error) throw error;
    },
    onSuccess: async () => {
      setErroAcao(null);
      await queryClient.invalidateQueries({ queryKey: ['entregas-filial'] });
      await queryClient.invalidateQueries({ queryKey: ['pedidos'] });
    },
    onError: (err) => {
      setMsgOk(null);
      setErroAcao(err instanceof Error ? err.message : 'Não foi possível atualizar a entrega.');
    },
  });

  if (!usuarioLoja) {
    return (
      <Card className="max-w-xl">
        <Badge variante="alerta">Autenticação necessária</Badge>
        <h1 className="mt-2 font-titulo text-2xl font-bold text-primaria-escura">Entregadores</h1>
        <p className="mt-1 text-sm text-slate-600">
          Faça login com uma conta de entregador, atendente ou admin para gerenciar entregas.
        </p>
      </Card>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <div>
        <h1 className="font-titulo text-2xl font-bold text-primaria-escura">Fila de entregas</h1>
        <p className="text-sm text-slate-600">
          Pedidos com item de receita exigem confirmação da retenção física antes de concluir a
          entrega.
        </p>
      </div>

      {erroAcao ? (
        <Card className="border-alerta/40">
          <p className="text-sm font-semibold text-alerta">{erroAcao}</p>
        </Card>
      ) : null}

      {msgOk ? (
        <Card className="border-sucesso/40">
          <p className="text-sm font-semibold text-sucesso">{msgOk}</p>
        </Card>
      ) : null}

      {isLoading ? (
        <Card>
          <p className="text-sm text-slate-500">Carregando entregas...</p>
        </Card>
      ) : entregas.length === 0 ? (
        <Card>
          <p className="text-sm text-slate-600">Nenhuma entrega pronta ou em rota no momento.</p>
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {entregas.map((pedido) => {
            const end = pedido.endereco_snapshot as {
              logradouro?: string;
              numero?: string;
              bairro?: string;
              cidade?: string;
              referencia?: string;
            } | null;
            const exigeReceita = pedido.item_pedido.some((i) => i.exige_receita);

            return (
              <Card key={pedido.id} className="flex flex-col gap-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="font-titulo text-base font-bold text-primaria-escura">
                      Pedido #{pedido.numero}
                    </p>
                    <p className="text-xs text-slate-600">
                      {pedido.cliente?.nome ?? 'Cliente'} · {pedido.cliente?.telefone ?? ''}
                    </p>
                  </div>
                  <div className="flex gap-1.5">
                    {exigeReceita ? <Badge variante="alerta">Reter receita</Badge> : null}
                    <Badge variante={pedido.status === 'entregue' ? 'sucesso' : 'primaria'}>
                      {LABELS_STATUS_PEDIDO[pedido.status]}
                    </Badge>
                  </div>
                </div>

                {end ? (
                  <div className="flex items-start justify-between gap-2 rounded-xl bg-fundo-claro p-2.5 text-xs text-slate-700">
                    <div>
                      <p className="font-semibold">
                        {end.logradouro}, {end.numero} — {end.bairro}
                      </p>
                      <p>{end.cidade}</p>
                      {end.referencia ? <p>Ref.: {end.referencia}</p> : null}
                    </div>
                    <a
                      href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
                        `${end.logradouro ?? ''}, ${end.numero ?? ''}, ${end.bairro ?? ''}, ${end.cidade ?? ''}`,
                      )}`}
                      target="_blank"
                      rel="noreferrer"
                      className="shrink-0 rounded-lg bg-primaria px-2.5 py-1.5 text-[11px] font-semibold text-white transition hover:bg-primaria-escura"
                    >
                      Ver rota
                    </a>
                  </div>
                ) : null}

                <div className="flex items-center justify-between text-xs">
                  <span>
                    Pagamento: <strong>{pedido.forma_pagamento}</strong>
                    {pedido.troco_para ? ` (troco p/ ${formatarReal(pedido.troco_para)})` : ''}
                  </span>
                  <span className="font-titulo text-sm font-bold text-sucesso">
                    {formatarReal(pedido.total)}
                  </span>
                </div>

                <div className="flex flex-wrap gap-2">
                  {pedido.status === 'pronto' ? (
                    <Button
                      tamanho="sm"
                      disabled={moverEntregaMutation.isPending}
                      onClick={() =>
                        moverEntregaMutation.mutate({
                          pedidoId: pedido.id,
                          novoStatus: 'saiu_para_entrega',
                        })
                      }
                    >
                      Sair para entrega
                    </Button>
                  ) : null}

                  {pedido.status === 'saiu_para_entrega' && exigeReceita ? (
                    <Button
                      tamanho="sm"
                      variante="secundaria"
                      disabled={confirmarReceitaMutation.isPending}
                      onClick={() => confirmarReceitaMutation.mutate(pedido.id)}
                    >
                      Confirmar receita física
                    </Button>
                  ) : null}

                  {pedido.status === 'saiu_para_entrega' ? (
                    <Button
                      tamanho="sm"
                      disabled={moverEntregaMutation.isPending}
                      onClick={() =>
                        moverEntregaMutation.mutate({
                          pedidoId: pedido.id,
                          novoStatus: 'entregue',
                        })
                      }
                    >
                      Confirmar entrega
                    </Button>
                  ) : null}
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
