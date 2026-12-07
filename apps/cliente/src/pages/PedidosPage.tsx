import { useEffect, useState, type ChangeEvent } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { LABELS_STATUS_PEDIDO, formatarReal, limparDigitos, type Tables } from '@santa-ana/shared';
import { Badge, Button, Card } from '@santa-ana/ui';
import { useClienteAuth } from '../context/cliente-auth-context';
import { useFilial } from '../context/filial-context';
import { supabase } from '../lib/supabase';

interface PedidoComItens extends Tables<'pedido'> {
  item_pedido: Tables<'item_pedido'>[];
  receita: Tables<'receita'>[];
  pagamento: Tables<'pagamento'>[];
}

interface PayloadPix {
  qr_code?: string;
  qr_code_base64?: string | null;
  expires_at?: string;
  modo_demo?: boolean;
}

const MAX_BYTES_RECEITA = 10 * 1024 * 1024;
const MIME_ACEITOS = ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'];

function etapaAtualPedido(pedido: PedidoComItens): number {
  switch (pedido.status) {
    case 'criado':
      return 0;
    case 'aguardando_receita':
      return 1;
    case 'aguardando_pagamento':
      return 2;
    case 'confirmado':
    case 'em_separacao':
      return 3;
    case 'pronto':
    case 'saiu_para_entrega':
    case 'aguardando_retirada':
      return 4;
    case 'entregue':
    case 'retirado':
      return 5;
    default:
      return -1;
  }
}

export function PedidosPage() {
  const queryClient = useQueryClient();
  const { session } = useClienteAuth();
  const { filiais } = useFilial();
  const [erroUpload, setErroUpload] = useState<string | null>(null);
  const [erroPix, setErroPix] = useState<string | null>(null);
  const [enviandoPedidoId, setEnviandoPedidoId] = useState<string | null>(null);
  const [pixCopiadoId, setPixCopiadoId] = useState<string | null>(null);

  const {
    data: pedidos = [],
    isLoading,
    error,
  } = useQuery({
    queryKey: ['meus-pedidos', session?.user.id],
    enabled: Boolean(session?.user.id),
    queryFn: async (): Promise<PedidoComItens[]> => {
      if (!session?.user.id) return [];
      const { data, error: dbError } = await supabase
        .from('pedido')
        .select('*, item_pedido(*), receita(*), pagamento(*)')
        .eq('cliente_id', session.user.id)
        .order('created_at', { ascending: false });

      if (dbError) throw dbError;
      return (data ?? []) as PedidoComItens[];
    },
  });

  useEffect(() => {
    if (!session?.user.id) return;

    const channel = supabase
      .channel(`cliente-pedidos-${session.user.id}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'pedido',
          filter: `cliente_id=eq.${session.user.id}`,
        },
        () => {
          void queryClient.invalidateQueries({ queryKey: ['meus-pedidos'] });
        },
      )
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'receita',
          filter: `cliente_id=eq.${session.user.id}`,
        },
        () => {
          void queryClient.invalidateQueries({ queryKey: ['meus-pedidos'] });
        },
      )
      .on('postgres_changes', { event: '*', schema: 'public', table: 'pagamento' }, () => {
        void queryClient.invalidateQueries({ queryKey: ['meus-pedidos'] });
      })
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [session?.user.id, queryClient]);

  const cancelarPedidoMutation = useMutation({
    mutationFn: async (pedidoId: string) => {
      const { error: dbError } = await supabase
        .from('pedido')
        .update({ status: 'cancelado' })
        .eq('id', pedidoId);
      if (dbError) throw dbError;
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['meus-pedidos'] });
      await queryClient.invalidateQueries({ queryKey: ['catalogo-filial'] });
    },
  });

  const gerarPixMutation = useMutation({
    mutationFn: async (pedidoId: string) => {
      setErroPix(null);
      const { data, error: fnError } = await supabase.functions.invoke('criar-pagamento-pix', {
        body: { pedido_id: pedidoId },
      });
      if (fnError) throw fnError;
      return data;
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['meus-pedidos'] });
    },
    onError: (err) => {
      setErroPix(err instanceof Error ? err.message : 'Não foi possível gerar o código Pix.');
    },
  });

  const copiarCodigoPix = async (pedidoId: string, codigo: string) => {
    try {
      await navigator.clipboard.writeText(codigo);
      setPixCopiadoId(pedidoId);
      window.setTimeout(() => setPixCopiadoId(null), 2500);
    } catch {
      setErroPix('Não foi possível copiar automaticamente. Selecione e copie o código abaixo.');
    }
  };

  const aoEnviarReceita = async (pedido: PedidoComItens, event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file || !session?.user.id) return;

    setErroUpload(null);

    if (!MIME_ACEITOS.includes(file.type)) {
      setErroUpload('Formato inválido. Envie imagem (JPG, PNG, WEBP) ou PDF.');
      return;
    }

    if (file.size > MAX_BYTES_RECEITA) {
      setErroUpload('Arquivo excede o limite de 10 MB.');
      return;
    }

    setEnviandoPedidoId(pedido.id);

    try {
      const nomeLimpo = file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
      const caminho = `${session.user.id}/${pedido.id}/${Date.now()}-${nomeLimpo}`;

      const { error: uploadError } = await supabase.storage
        .from('receitas')
        .upload(caminho, file, { contentType: file.type, upsert: false });

      if (uploadError) throw uploadError;

      const receitaAjuste = pedido.receita.find((r) => r.status === 'ajuste_solicitado');

      if (receitaAjuste) {
        const { error: updateError } = await supabase
          .from('receita')
          .update({
            storage_path: caminho,
            status: 'pendente',
            motivo: null,
          })
          .eq('id', receitaAjuste.id);
        if (updateError) throw updateError;
      } else {
        const { error: insertError } = await supabase.from('receita').insert({
          pedido_id: pedido.id,
          cliente_id: session.user.id,
          storage_path: caminho,
          status: 'pendente',
        });
        if (insertError) throw insertError;
      }

      await queryClient.invalidateQueries({ queryKey: ['meus-pedidos'] });
    } catch (err) {
      setErroUpload(err instanceof Error ? err.message : 'Falha ao enviar receita.');
    } finally {
      setEnviandoPedidoId(null);
    }
  };

  if (!session) {
    return (
      <Card className="flex flex-col items-start gap-3">
        <Badge variante="primaria">Meus pedidos</Badge>
        <h1 className="font-titulo text-xl font-bold text-primaria-escura">
          Entre para acompanhar seus pedidos
        </h1>
        <p className="text-sm text-slate-600">
          Faça login na aba Perfil para visualizar histórico, status em tempo real e enviar
          receitas.
        </p>
        <Link to="/perfil">
          <Button>Entrar no Perfil</Button>
        </Link>
      </Card>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <div>
        <h1 className="font-titulo text-xl font-bold text-primaria-escura">Meus pedidos</h1>
        <p className="text-xs text-slate-600">Acompanhamento em tempo real com a farmácia.</p>
      </div>

      {erroUpload ? (
        <Card className="border-alerta/40">
          <p className="text-xs font-semibold text-alerta">{erroUpload}</p>
        </Card>
      ) : null}

      {erroPix ? (
        <Card className="border-alerta/40">
          <p className="text-xs font-semibold text-alerta">{erroPix}</p>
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
      ) : pedidos.length === 0 ? (
        <Card className="flex flex-col items-start gap-3">
          <p className="text-sm text-slate-600">Você ainda não realizou nenhum pedido.</p>
          <Link to="/busca">
            <Button tamanho="sm">Explorar catálogo</Button>
          </Link>
        </Card>
      ) : (
        <div className="flex flex-col gap-3">
          {pedidos.map((pedido) => {
            const receitaAtual = pedido.receita[0];
            const precisaEnviarReceita =
              pedido.status === 'aguardando_receita' &&
              (!receitaAtual || receitaAtual.status === 'ajuste_solicitado');
            const podeCancelar =
              pedido.status === 'criado' ||
              pedido.status === 'aguardando_receita' ||
              pedido.status === 'aguardando_pagamento';

            const pagamentoPendente = pedido.pagamento.find((pg) => pg.status === 'pending');
            const pixPayload = (pagamentoPendente?.payload ?? null) as PayloadPix | null;
            const aguardandoPix =
              pedido.status === 'aguardando_pagamento' && pedido.forma_pagamento === 'pix';

            const etapaIdx = etapaAtualPedido(pedido);
            const etapas = ['Pedido', 'Receita', 'Pix', 'Separação', 'Rota', 'Concluído'];

            return (
              <Card key={pedido.id} className="flex flex-col gap-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="font-titulo text-base font-bold text-primaria-escura">
                      Pedido #{pedido.numero}
                    </p>
                    <p className="text-xs text-slate-500">
                      {new Date(pedido.created_at).toLocaleString('pt-BR')} ·{' '}
                      {pedido.tipo_entrega === 'entrega' ? 'Entrega' : 'Retirada'}
                    </p>
                  </div>
                  <Badge
                    variante={
                      pedido.status === 'cancelado' ||
                      pedido.status === 'expirado' ||
                      pedido.status === 'aguardando_receita'
                        ? 'alerta'
                        : pedido.status === 'entregue' ||
                            pedido.status === 'retirado' ||
                            pedido.status === 'confirmado'
                          ? 'sucesso'
                          : 'primaria'
                    }
                  >
                    {LABELS_STATUS_PEDIDO[pedido.status]}
                  </Badge>
                </div>

                {etapaIdx >= 0 ? (
                  <div className="grid grid-cols-6 gap-1">
                    {etapas.map((nomeEtapa, idx) => {
                      const concluida = idx <= etapaIdx;
                      return (
                        <div key={nomeEtapa} className="flex flex-col items-center gap-1">
                          <div
                            className={`h-1.5 w-full rounded-full ${
                              concluida ? 'bg-sucesso' : 'bg-slate-200'
                            }`}
                          />
                          <span
                            className={`text-[10px] ${
                              concluida ? 'font-bold text-primaria-escura' : 'text-slate-400'
                            }`}
                          >
                            {nomeEtapa}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                ) : null}

                <ul className="flex flex-col gap-1 border-y border-slate-100 py-2 text-xs text-slate-700">
                  {pedido.item_pedido.map((item) => (
                    <li key={item.id} className="flex justify-between gap-2">
                      <span>
                        {item.qtd}× {item.nome_snapshot}
                      </span>
                      <span className="font-semibold">
                        {formatarReal(item.preco_unit * item.qtd)}
                      </span>
                    </li>
                  ))}
                </ul>

                <div className="flex items-center justify-between text-sm">
                  <span className="text-xs text-slate-500">
                    Pagamento: {pedido.forma_pagamento}
                  </span>
                  <span className="font-titulo font-bold text-primaria-escura">
                    Total: {formatarReal(pedido.total)}
                  </span>
                </div>

                {aguardandoPix ? (
                  <div className="flex flex-col gap-2.5 rounded-xl border border-primaria/25 bg-fundo-claro/70 p-3 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <p className="font-titulo text-sm font-bold text-primaria-escura">
                        Pagamento via Pix
                      </p>
                      {pixPayload?.modo_demo ? (
                        <Badge variante="neutro">Simulação local</Badge>
                      ) : null}
                    </div>

                    {pixPayload?.qr_code ? (
                      <>
                        {pixPayload.qr_code_base64 ? (
                          <img
                            src={`data:image/png;base64,${pixPayload.qr_code_base64}`}
                            alt="QR Code Pix"
                            className="mx-auto h-40 w-40 rounded-xl border border-slate-200 bg-white p-2"
                          />
                        ) : null}

                        <div className="rounded-xl border border-slate-200 bg-white p-2 font-mono text-[11px] break-all text-slate-700">
                          {pixPayload.qr_code}
                        </div>

                        <div className="flex items-center justify-between gap-2">
                          <Button
                            tamanho="sm"
                            onClick={() => void copiarCodigoPix(pedido.id, pixPayload.qr_code!)}
                          >
                            {pixCopiadoId === pedido.id ? 'Copiado!' : 'Copiar código Pix'}
                          </Button>
                          {pixPayload.expires_at ? (
                            <span className="text-[11px] text-slate-500">
                              Expira às{' '}
                              {new Date(pixPayload.expires_at).toLocaleTimeString('pt-BR', {
                                hour: '2-digit',
                                minute: '2-digit',
                              })}
                            </span>
                          ) : null}
                        </div>
                      </>
                    ) : (
                      <Button
                        tamanho="sm"
                        disabled={gerarPixMutation.isPending}
                        onClick={() => gerarPixMutation.mutate(pedido.id)}
                      >
                        {gerarPixMutation.isPending ? 'Gerando Pix...' : 'Gerar Pix para pagamento'}
                      </Button>
                    )}
                  </div>
                ) : null}

                {receitaAtual ? (
                  <div className="rounded-xl bg-fundo-claro p-2.5 text-xs">
                    <p className="font-semibold text-primaria-escura">
                      Receita: {receitaAtual.status}
                    </p>
                    {receitaAtual.motivo ? (
                      <p className="mt-0.5 text-alerta">Motivo: {receitaAtual.motivo}</p>
                    ) : null}
                    {receitaAtual.expira_em ? (
                      <p className="mt-0.5 text-[11px] text-slate-500">
                        Retenção LGPD até{' '}
                        {new Date(receitaAtual.expira_em).toLocaleDateString('pt-BR')}
                      </p>
                    ) : null}
                  </div>
                ) : null}

                {precisaEnviarReceita ? (
                  <div className="rounded-xl border border-alerta/30 bg-alerta/5 p-3">
                    <p className="font-titulo text-xs font-bold text-alerta">
                      {receitaAtual?.status === 'ajuste_solicitado'
                        ? 'Envie uma nova foto da receita corrigida'
                        : 'Envie sua receita médica para avaliação do farmacêutico'}
                    </p>
                    <label className="mt-2 inline-flex cursor-pointer items-center rounded-xl bg-primaria px-3 py-2 text-xs font-semibold text-white hover:bg-primaria-escura">
                      {enviandoPedidoId === pedido.id ? 'Enviando...' : 'Selecionar foto ou PDF'}
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp,application/pdf"
                        className="sr-only"
                        disabled={enviandoPedidoId === pedido.id}
                        onChange={(e) => void aoEnviarReceita(pedido, e)}
                      />
                    </label>
                  </div>
                ) : null}

                <div className="flex flex-wrap items-center justify-between gap-2">
                  {(() => {
                    const filialPedido = filiais.find((f) => f.id === pedido.filial_id);
                    if (!filialPedido) return null;
                    const waUrl = `https://wa.me/${limparDigitos(filialPedido.whatsapp)}?text=${encodeURIComponent(
                      `Olá! Preciso falar sobre o pedido #${pedido.numero} (${filialPedido.cidade}).`,
                    )}`;
                    return (
                      <a
                        href={waUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center rounded-xl bg-sucesso/15 px-3 py-1.5 text-xs font-semibold text-sucesso transition hover:bg-sucesso/25"
                      >
                        WhatsApp da loja
                      </a>
                    );
                  })()}

                  {podeCancelar ? (
                    <Button
                      tamanho="sm"
                      variante="fantasma"
                      disabled={cancelarPedidoMutation.isPending}
                      onClick={() => cancelarPedidoMutation.mutate(pedido.id)}
                    >
                      Cancelar pedido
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
