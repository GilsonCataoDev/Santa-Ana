import { useEffect, useState, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { formatarReal, limparDigitos, type Tables } from '@santa-ana/shared';
import { Badge, Button, Card, Input } from '@santa-ana/ui';
import { useAuthPainel } from '../context/auth-context';
import { supabase } from '../lib/supabase';

export function LojaPage() {
  const queryClient = useQueryClient();
  const { usuarioLoja } = useAuthPainel();
  const agora = new Date();

  const [ano, setAno] = useState(agora.getFullYear());
  const [mes, setMes] = useState(agora.getMonth() + 1);
  const [whatsapp, setWhatsapp] = useState('');
  const [segSab, setSegSab] = useState('07:00-21:00');
  const [dom, setDom] = useState('08:00-14:00');

  const [novoBairro, setNovoBairro] = useState('');
  const [novaTaxa, setNovaTaxa] = useState('5.00');
  const [novoPrazo, setNovoPrazo] = useState('30');
  const [novoMinimo, setNovoMinimo] = useState('20.00');

  const [msgOk, setMsgOk] = useState<string | null>(null);
  const [erroAcao, setErroAcao] = useState<string | null>(null);

  const ehAdmin = usuarioLoja?.papel === 'admin';

  const { data: filial } = useQuery({
    queryKey: ['minha-filial', usuarioLoja?.filial_id],
    enabled: Boolean(usuarioLoja?.filial_id),
    queryFn: async (): Promise<Tables<'filial'> | null> => {
      if (!usuarioLoja) return null;
      const { data, error } = await supabase
        .from('filial')
        .select('*')
        .eq('id', usuarioLoja.filial_id)
        .maybeSingle();

      if (error) throw error;
      return data;
    },
  });

  useEffect(() => {
    if (filial) {
      setWhatsapp(filial.whatsapp);
      const h = (filial.horarios ?? null) as { seg_sab?: string; dom?: string } | null;
      if (h?.seg_sab) setSegSab(h.seg_sab);
      if (h?.dom) setDom(h.dom);
    }
  }, [filial]);

  const { data: zonas = [] } = useQuery({
    queryKey: ['zonas-painel', usuarioLoja?.filial_id],
    enabled: Boolean(usuarioLoja?.filial_id),
    queryFn: async (): Promise<Tables<'zona_entrega'>[]> => {
      if (!usuarioLoja) return [];
      const { data, error } = await supabase
        .from('zona_entrega')
        .select('*')
        .eq('filial_id', usuarioLoja.filial_id)
        .order('bairro');

      if (error) throw error;
      return data ?? [];
    },
  });

  const { data: resumoMensal } = useQuery({
    queryKey: ['resumo-mensal', usuarioLoja?.filial_id, ano, mes],
    enabled: Boolean(ehAdmin && usuarioLoja?.filial_id),
    queryFn: async () => {
      if (!usuarioLoja) return null;
      const { data, error } = await supabase.rpc('resumo_mensal_filial', {
        p_filial_id: usuarioLoja.filial_id,
        p_ano: ano,
        p_mes: mes,
      });

      if (error) throw error;
      return data?.[0] ?? null;
    },
  });

  const salvarFilialMutation = useMutation({
    mutationFn: async () => {
      if (!usuarioLoja) throw new Error('Faça login como admin.');
      const waLimpo = limparDigitos(whatsapp);
      if (waLimpo.length < 10) throw new Error('Informe um WhatsApp válido com DDD.');

      const { error } = await supabase
        .from('filial')
        .update({
          whatsapp: waLimpo,
          horarios: { seg_sab: segSab.trim(), dom: dom.trim() },
        })
        .eq('id', usuarioLoja.filial_id);

      if (error) throw error;
    },
    onSuccess: async () => {
      setErroAcao(null);
      setMsgOk('Dados e horários da filial atualizados.');
      await queryClient.invalidateQueries({ queryKey: ['minha-filial'] });
    },
    onError: (err) => {
      setMsgOk(null);
      setErroAcao(err instanceof Error ? err.message : 'Erro ao atualizar filial.');
    },
  });

  const adicionarZonaMutation = useMutation({
    mutationFn: async () => {
      if (!usuarioLoja || !filial) throw new Error('Filial não carregada.');
      if (novoBairro.trim().length < 2) throw new Error('Informe o nome do bairro.');

      const { error } = await supabase.from('zona_entrega').insert({
        filial_id: usuarioLoja.filial_id,
        bairro: novoBairro.trim(),
        cidade: filial.cidade,
        taxa: Number(novaTaxa.replace(',', '.')),
        prazo_min: Math.trunc(Number(novoPrazo)),
        pedido_minimo: Number(novoMinimo.replace(',', '.')),
      });

      if (error) throw error;
    },
    onSuccess: async () => {
      setErroAcao(null);
      setMsgOk('Bairro de entrega adicionado.');
      setNovoBairro('');
      await queryClient.invalidateQueries({ queryKey: ['zonas-painel'] });
    },
    onError: (err) => {
      setMsgOk(null);
      setErroAcao(err instanceof Error ? err.message : 'Erro ao adicionar bairro.');
    },
  });

  const removerZonaMutation = useMutation({
    mutationFn: async (zonaId: string) => {
      const { error } = await supabase.from('zona_entrega').delete().eq('id', zonaId);
      if (error) throw error;
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['zonas-painel'] });
    },
  });

  const exportarResumoCsv = () => {
    if (!resumoMensal || !filial) return;
    const linhas = [
      'filial;mes;ano;total_pedidos;pedidos_concluidos;pedidos_cancelados;faturamento_bruto;ticket_medio',
      `${filial.nome};${mes};${ano};${resumoMensal.total_pedidos};${resumoMensal.pedidos_concluidos};${resumoMensal.pedidos_cancelados};${resumoMensal.faturamento_bruto};${resumoMensal.ticket_medio}`,
    ].join('\n');

    const blob = new Blob([linhas], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `resumo-santa-ana-${ano}-${String(mes).padStart(2, '0')}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  if (!usuarioLoja) {
    return (
      <Card className="max-w-xl">
        <Badge variante="alerta">Autenticação necessária</Badge>
        <h1 className="mt-2 font-titulo text-2xl font-bold text-primaria-escura">
          Loja e Relatório
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Faça login com um usuário da loja para visualizar horários, bairros e resumo mensal.
        </p>
      </Card>
    );
  }

  return (
    <div className="flex flex-col gap-5">
      <div>
        <h1 className="font-titulo text-2xl font-bold text-primaria-escura">
          Configurações da loja e resumo mensal
        </h1>
        <p className="text-sm text-slate-600">
          {filial ? `${filial.nome} · CNPJ ${filial.cnpj}` : 'Carregando dados da filial...'}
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

      {ehAdmin ? (
        <Card className="flex flex-col gap-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-titulo text-lg font-bold text-primaria-escura">
                Resumo mensal do app
              </h2>
              <p className="text-xs text-slate-500">
                Consolidado para acompanhamento de pedidos e faturamento da filial.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <select
                aria-label="Mês"
                value={mes}
                onChange={(e) => setMes(Number(e.target.value))}
                className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold"
              >
                {Array.from({ length: 12 }, (_, idx) => idx + 1).map((m) => (
                  <option key={m} value={m}>
                    Mês {String(m).padStart(2, '0')}
                  </option>
                ))}
              </select>
              <select
                aria-label="Ano"
                value={ano}
                onChange={(e) => setAno(Number(e.target.value))}
                className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold"
              >
                {[2025, 2026, 2027].map((a) => (
                  <option key={a} value={a}>
                    {a}
                  </option>
                ))}
              </select>
              <Button tamanho="sm" variante="secundaria" onClick={exportarResumoCsv}>
                Exportar CSV
              </Button>
            </div>
          </div>

          {resumoMensal ? (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
              <div className="rounded-xl bg-fundo-claro p-3">
                <p className="text-[11px] text-slate-600">Total pedidos</p>
                <p className="font-titulo text-xl font-bold text-primaria-escura">
                  {resumoMensal.total_pedidos}
                </p>
              </div>
              <div className="rounded-xl bg-fundo-claro p-3">
                <p className="text-[11px] text-slate-600">Concluídos</p>
                <p className="font-titulo text-xl font-bold text-sucesso">
                  {resumoMensal.pedidos_concluidos}
                </p>
              </div>
              <div className="rounded-xl bg-fundo-claro p-3">
                <p className="text-[11px] text-slate-600">Cancelados</p>
                <p className="font-titulo text-xl font-bold text-alerta">
                  {resumoMensal.pedidos_cancelados}
                </p>
              </div>
              <div className="rounded-xl bg-fundo-claro p-3">
                <p className="text-[11px] text-slate-600">Faturamento</p>
                <p className="font-titulo text-xl font-bold text-primaria-escura">
                  {formatarReal(resumoMensal.faturamento_bruto)}
                </p>
              </div>
              <div className="rounded-xl bg-fundo-claro p-3">
                <p className="text-[11px] text-slate-600">Ticket médio</p>
                <p className="font-titulo text-xl font-bold text-primaria-escura">
                  {formatarReal(resumoMensal.ticket_medio)}
                </p>
              </div>
            </div>
          ) : null}
        </Card>
      ) : null}

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <Card className="flex flex-col gap-3">
          <h2 className="font-titulo text-base font-bold text-primaria-escura">
            Horários e WhatsApp da filial
          </h2>
          <form
            onSubmit={(e: FormEvent) => {
              e.preventDefault();
              salvarFilialMutation.mutate();
            }}
            className="flex flex-col gap-3"
          >
            <Input
              label="WhatsApp da loja (com DDI 55)"
              value={whatsapp}
              onChange={(e) => setWhatsapp(e.target.value)}
              disabled={!ehAdmin}
            />
            <Input
              label="Horário Seg–Sáb"
              value={segSab}
              onChange={(e) => setSegSab(e.target.value)}
              disabled={!ehAdmin}
            />
            <Input
              label="Horário Domingo"
              value={dom}
              onChange={(e) => setDom(e.target.value)}
              disabled={!ehAdmin}
            />
            {ehAdmin ? (
              <Button type="submit" disabled={salvarFilialMutation.isPending}>
                {salvarFilialMutation.isPending ? 'Salvando...' : 'Salvar horários e WhatsApp'}
              </Button>
            ) : (
              <p className="text-xs text-slate-500">Somente o admin pode editar estes dados.</p>
            )}
          </form>
        </Card>

        <Card className="flex flex-col gap-3">
          <h2 className="font-titulo text-base font-bold text-primaria-escura">
            Bairros e taxas de entrega
          </h2>

          <div className="flex flex-col gap-2">
            {zonas.map((z) => (
              <div
                key={z.id}
                className="flex items-center justify-between rounded-xl border border-slate-200 px-3 py-2 text-xs"
              >
                <div>
                  <p className="font-semibold text-primaria-escura">{z.bairro}</p>
                  <p className="text-slate-500">
                    Taxa {formatarReal(z.taxa)} · ~{z.prazo_min} min · Mín.{' '}
                    {formatarReal(z.pedido_minimo)}
                  </p>
                </div>
                {ehAdmin ? (
                  <Button
                    tamanho="sm"
                    variante="fantasma"
                    disabled={removerZonaMutation.isPending}
                    onClick={() => removerZonaMutation.mutate(z.id)}
                  >
                    Remover
                  </Button>
                ) : null}
              </div>
            ))}
          </div>

          {ehAdmin ? (
            <form
              onSubmit={(e: FormEvent) => {
                e.preventDefault();
                adicionarZonaMutation.mutate();
              }}
              className="mt-2 flex flex-col gap-2 border-t border-slate-100 pt-3"
            >
              <Input
                label="Novo bairro"
                value={novoBairro}
                onChange={(e) => setNovoBairro(e.target.value)}
                placeholder="Nome do bairro"
              />
              <div className="grid grid-cols-3 gap-2">
                <Input
                  label="Taxa (R$)"
                  value={novaTaxa}
                  onChange={(e) => setNovaTaxa(e.target.value)}
                />
                <Input
                  label="Prazo (min)"
                  value={novoPrazo}
                  onChange={(e) => setNovoPrazo(e.target.value)}
                />
                <Input
                  label="Mínimo (R$)"
                  value={novoMinimo}
                  onChange={(e) => setNovoMinimo(e.target.value)}
                />
              </div>
              <Button
                type="submit"
                variante="secundaria"
                disabled={adicionarZonaMutation.isPending}
              >
                Adicionar bairro
              </Button>
            </form>
          ) : null}
        </Card>
      </div>
    </div>
  );
}
