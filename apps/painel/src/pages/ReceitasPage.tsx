import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { Enums, Tables } from '@santa-ana/shared';
import { Badge, Button, Card, Input } from '@santa-ana/ui';
import { useAuthPainel } from '../context/auth-context';
import { supabase } from '../lib/supabase';

interface ReceitaItem extends Tables<'receita'> {
  pedido: {
    id: string;
    numero: number;
    status: Enums<'status_pedido'>;
    forma_pagamento: string;
    created_at: string;
    cliente: { nome: string; telefone: string } | null;
    item_pedido: { nome_snapshot: string; qtd: number; exige_receita: boolean }[];
  } | null;
}

export function ReceitasPage() {
  const queryClient = useQueryClient();
  const { usuarioLoja } = useAuthPainel();
  const [motivos, setMotivos] = useState<Record<string, string>>({});
  const [urlsVisualizacao, setUrlsVisualizacao] = useState<Record<string, string>>({});
  const [erroAcao, setErroAcao] = useState<string | null>(null);

  const ehFarmaceutico = usuarioLoja?.papel === 'farmaceutico';

  const {
    data: receitas = [],
    isLoading,
    error,
  } = useQuery({
    queryKey: ['receitas-filial', usuarioLoja?.filial_id],
    enabled: ehFarmaceutico,
    queryFn: async (): Promise<ReceitaItem[]> => {
      const { data, error: dbError } = await supabase
        .from('receita')
        .select(
          '*, pedido(id, numero, status, forma_pagamento, created_at, cliente(nome, telefone), item_pedido(nome_snapshot, qtd, exige_receita))',
        )
        .order('validada_em', { ascending: true, nullsFirst: true });

      if (dbError) throw dbError;
      return (data ?? []) as ReceitaItem[];
    },
  });

  useEffect(() => {
    if (!ehFarmaceutico) return;
    const channel = supabase
      .channel('painel-receitas-realtime')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'receita' }, () => {
        void queryClient.invalidateQueries({ queryKey: ['receitas-filial'] });
      })
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [ehFarmaceutico, queryClient]);

  const abrirReceitaMutation = useMutation({
    mutationFn: async (receita: ReceitaItem) => {
      const { error: logError } = await supabase.rpc('registrar_acesso_receita', {
        p_receita_id: receita.id,
      });
      if (logError) throw logError;

      const { data, error: urlError } = await supabase.storage
        .from('receitas')
        .createSignedUrl(receita.storage_path, 120);

      if (urlError || !data?.signedUrl) {
        throw urlError ?? new Error('Não foi possível gerar URL temporária da receita.');
      }

      return { id: receita.id, url: data.signedUrl };
    },
    onSuccess: ({ id, url }) => {
      setErroAcao(null);
      setUrlsVisualizacao((prev) => ({ ...prev, [id]: url }));
    },
    onError: (err) => {
      setErroAcao(err instanceof Error ? err.message : 'Erro ao acessar receita.');
    },
  });

  const avaliarMutation = useMutation({
    mutationFn: async ({
      receitaId,
      decisao,
    }: {
      receitaId: string;
      decisao: Enums<'status_receita'>;
    }) => {
      const motivo = motivos[receitaId]?.trim() || undefined;
      const { error: rpcError } = await supabase.rpc('avaliar_receita', {
        p_receita_id: receitaId,
        p_decisao: decisao,
        p_motivo: motivo,
      });
      if (rpcError) throw rpcError;
    },
    onSuccess: async () => {
      setErroAcao(null);
      await queryClient.invalidateQueries({ queryKey: ['receitas-filial'] });
      await queryClient.invalidateQueries({ queryKey: ['pedidos'] });
    },
    onError: (err) => {
      setErroAcao(err instanceof Error ? err.message : 'Erro ao avaliar receita.');
    },
  });

  if (!ehFarmaceutico) {
    return (
      <Card className="max-w-xl">
        <Badge variante="alerta">Acesso restrito</Badge>
        <h1 className="mt-2 font-titulo text-2xl font-bold text-primaria-escura">
          Validação de receitas
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Por exigência sanitária e RLS no banco, apenas usuários com papel{' '}
          <strong>farmaceutico</strong> da filial podem visualizar e validar receitas médicas.
        </p>
      </Card>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <div>
        <h1 className="font-titulo text-2xl font-bold text-primaria-escura">
          Fila de receitas ({usuarioLoja.nome})
        </h1>
        <p className="text-sm text-slate-600">
          Toda visualização gera registro auditável em <code>log_acesso_receita</code>.
        </p>
      </div>

      {erroAcao ? (
        <Card className="border-alerta/40">
          <p className="text-sm font-semibold text-alerta">{erroAcao}</p>
        </Card>
      ) : null}

      {isLoading ? (
        <Card>
          <p className="text-sm text-slate-500">Carregando receitas...</p>
        </Card>
      ) : error ? (
        <Card className="border-alerta/30">
          <p className="text-sm font-semibold text-alerta">
            Erro: {error instanceof Error ? error.message : 'erro desconhecido'}
          </p>
        </Card>
      ) : receitas.length === 0 ? (
        <Card>
          <p className="text-sm text-slate-600">Nenhuma receita enviada para esta filial.</p>
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {receitas.map((rec) => {
            const urlAssinada = urlsVisualizacao[rec.id];
            return (
              <Card key={rec.id} className="flex flex-col gap-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="font-titulo text-base font-bold text-primaria-escura">
                      Pedido #{rec.pedido?.numero ?? '—'}
                    </p>
                    <p className="text-xs text-slate-600">
                      Cliente: {rec.pedido?.cliente?.nome ?? '—'} ·{' '}
                      {rec.pedido?.cliente?.telefone ?? ''}
                    </p>
                  </div>
                  <Badge
                    variante={
                      rec.status === 'aprovada'
                        ? 'sucesso'
                        : rec.status === 'rejeitada' || rec.status === 'ajuste_solicitado'
                          ? 'alerta'
                          : 'primaria'
                    }
                  >
                    {rec.status}
                  </Badge>
                </div>

                <ul className="rounded-xl bg-fundo-claro p-2.5 text-xs text-slate-700">
                  {rec.pedido?.item_pedido.map((it, idx) => (
                    <li key={idx}>
                      {it.qtd}× {it.nome_snapshot}{' '}
                      {it.exige_receita ? <strong>(exige receita)</strong> : null}
                    </li>
                  ))}
                </ul>

                <div className="flex items-center gap-2">
                  <Button
                    tamanho="sm"
                    variante="secundaria"
                    disabled={abrirReceitaMutation.isPending}
                    onClick={() => abrirReceitaMutation.mutate(rec)}
                  >
                    Visualizar receita (auditar acesso)
                  </Button>
                  {urlAssinada ? (
                    <a
                      href={urlAssinada}
                      target="_blank"
                      rel="noreferrer"
                      className="text-xs font-bold text-primaria underline"
                    >
                      Abrir em nova aba
                    </a>
                  ) : null}
                </div>

                {urlAssinada ? (
                  rec.storage_path.toLowerCase().endsWith('.pdf') ? (
                    <iframe
                      title={`Receita ${rec.id}`}
                      src={urlAssinada}
                      className="h-64 w-full rounded-xl border border-slate-200"
                    />
                  ) : (
                    <img
                      src={urlAssinada}
                      alt="Receita médica enviada pelo cliente"
                      className="max-h-64 w-full rounded-xl border border-slate-200 object-contain bg-slate-50"
                    />
                  )
                ) : null}

                {rec.status === 'pendente' || rec.status === 'ajuste_solicitado' ? (
                  <div className="flex flex-col gap-2 border-t border-slate-100 pt-3">
                    <Input
                      label="Motivo / observação (obrigatório para ajuste ou rejeição)"
                      value={motivos[rec.id] ?? ''}
                      onChange={(e) =>
                        setMotivos((prev) => ({ ...prev, [rec.id]: e.target.value }))
                      }
                      placeholder="Ex.: Foto ilegível, CRM cortado..."
                    />
                    <div className="flex flex-wrap gap-2">
                      <Button
                        tamanho="sm"
                        disabled={avaliarMutation.isPending}
                        onClick={() =>
                          avaliarMutation.mutate({ receitaId: rec.id, decisao: 'aprovada' })
                        }
                      >
                        Aprovar receita
                      </Button>
                      <Button
                        tamanho="sm"
                        variante="secundaria"
                        disabled={avaliarMutation.isPending}
                        onClick={() =>
                          avaliarMutation.mutate({
                            receitaId: rec.id,
                            decisao: 'ajuste_solicitado',
                          })
                        }
                      >
                        Solicitar ajuste
                      </Button>
                      <Button
                        tamanho="sm"
                        variante="alerta"
                        disabled={avaliarMutation.isPending}
                        onClick={() =>
                          avaliarMutation.mutate({ receitaId: rec.id, decisao: 'rejeitada' })
                        }
                      >
                        Rejeitar e cancelar
                      </Button>
                    </div>
                  </div>
                ) : rec.motivo ? (
                  <p className="text-xs text-slate-600">Observação registrada: {rec.motivo}</p>
                ) : null}
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
