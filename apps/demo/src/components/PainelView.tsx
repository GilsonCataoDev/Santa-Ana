import { useMemo, useState, type ChangeEvent, type FormEvent } from 'react';
import {
  formatarReal,
  LABELS_STATUS_PEDIDO,
  LABELS_TIPO_REGULATORIO,
  mapeamentoA7PharmaSchema,
  type Enums,
} from '@santa-ana/shared';
import { Badge, Button, Card, Input } from '@santa-ana/ui';
import { tocarAlarmePedidoNovo } from '../lib/alarme.ts';
import { useDemo, type ResultadoCsvDemo } from '../store/demo-context.ts';
import {
  CSV_EXEMPLO_A7PHARMA,
  type DemoCatalogoItem,
  type DemoPedido,
} from '../store/seed-data.ts';

type SecaoPainel = 'pedidos' | 'receitas' | 'produtos' | 'entregadores' | 'loja';

const PAPEIS: Array<{ id: Enums<'papel_loja'>; label: string }> = [
  { id: 'admin', label: 'Admin' },
  { id: 'farmaceutico', label: 'Farmacêutico' },
  { id: 'atendente', label: 'Atendente' },
  { id: 'entregador', label: 'Entregador' },
];

function montarResumoPdv(pedido: DemoPedido, nomeFilial: string): string {
  const linhasItens = pedido.itens.map(
    (it) =>
      `- ${it.qtd}x [EAN ${it.ean}] ${it.nome_snapshot} = ${formatarReal(it.preco_unit * it.qtd)}`,
  );
  const enderecoTxt = pedido.endereco_snapshot
    ? `${pedido.endereco_snapshot.logradouro}, ${pedido.endereco_snapshot.numero} - ${pedido.endereco_snapshot.bairro} (${pedido.endereco_snapshot.cidade})`
    : 'RETIRADA NO BALCAO';

  return [
    `=== PEDIDO APP SANTA ANA #${pedido.numero} ===`,
    `Filial: ${nomeFilial}`,
    `Cliente: ${pedido.cliente_nome} | Tel: ${pedido.cliente_telefone}`,
    `Modalidade: ${pedido.tipo_entrega.toUpperCase()} | ${enderecoTxt}`,
    `Pagamento: ${pedido.forma_pagamento.toUpperCase()} (${pedido.pagamento.status.toUpperCase()})`,
    pedido.troco_para ? `Troco para: ${formatarReal(pedido.troco_para)}` : null,
    `--- ITENS (lancar no A7Pharma) ---`,
    ...linhasItens,
    `Subtotal: ${formatarReal(pedido.subtotal)} | Frete: ${formatarReal(pedido.frete)} | TOTAL: ${formatarReal(pedido.total)}`,
    pedido.observacao ? `Obs: ${pedido.observacao}` : null,
  ]
    .filter(Boolean)
    .join('\n');
}

export function PainelView() {
  const {
    state,
    filialPainel,
    catalogoPainel,
    pedidosPainel,
    alertaNovoPedido,
    limparAlertaNovoPedido,
    selecionarFilialPainel,
    definirPapelPainel,
    alternarAlarme,
    avancarStatusPedido,
    registrarAcessoReceita,
    avaliarReceita,
    confirmarConferenciaReceitaEntrega,
    atualizarEstoque,
    importarCsvA7Pharma,
    atualizarHorariosFilial,
    adicionarZona,
    removerZona,
  } = useDemo();

  const [secao, setSecao] = useState<SecaoPainel>('pedidos');
  const [sidebarAberta, setSidebarAberta] = useState(true);
  const [pedidoDetalheId, setPedidoDetalheId] = useState<string | null>(null);
  const [pdvCopiado, setPdvCopiado] = useState(false);

  // Fila de receitas
  const [receitaAbertaId, setReceitaAbertaId] = useState<string | null>(null);
  const [motivoReceita, setMotivoReceita] = useState('');
  const [erroReceita, setErroReceita] = useState<string | null>(null);

  // Produtos & CSV
  const [buscaProduto, setBuscaProduto] = useState('');
  const [editandoProdId, setEditandoProdId] = useState<string | null>(null);
  const [editQtd, setEditQtd] = useState('');
  const [editPreco, setEditPreco] = useState('');
  const [editPromo, setEditPromo] = useState('');
  const [mapeamento, setMapeamento] = useState(() => mapeamentoA7PharmaSchema.parse({}));
  const [resultadoCsv, setResultadoCsv] = useState<ResultadoCsvDemo | null>(null);

  // Loja & Zonas
  const [horarioSegSab, setHorarioSegSab] = useState(filialPainel.horarios.seg_sab);
  const [horarioDom, setHorarioDom] = useState(filialPainel.horarios.dom);
  const [whatsappFilial, setWhatsappFilial] = useState(filialPainel.whatsapp);
  const [salvoLoja, setSalvoLoja] = useState(false);
  const [zonaBairro, setZonaBairro] = useState('');
  const [zonaTaxa, setZonaTaxa] = useState('6.50');
  const [zonaPrazo, setZonaPrazo] = useState('30');
  const [zonaMinimo, setZonaMinimo] = useState('25');

  const receitasPendentes = useMemo(
    () =>
      pedidosPainel.filter(
        (p) => p.receita?.status === 'pendente' || p.receita?.status === 'ajuste_solicitado',
      ),
    [pedidosPainel],
  );

  const pedidoDetalhe = useMemo(
    () => state.pedidos.find((p) => p.id === pedidoDetalheId) ?? null,
    [state.pedidos, pedidoDetalheId],
  );

  const eventosDoDetalhe = useMemo(
    () => state.eventos.filter((e) => e.pedido_id === pedidoDetalheId),
    [state.eventos, pedidoDetalheId],
  );

  const receitaAbertaPedido = useMemo(
    () => state.pedidos.find((p) => p.receita?.id === receitaAbertaId) ?? null,
    [state.pedidos, receitaAbertaId],
  );

  const produtosFiltrados = useMemo(() => {
    const termo = buscaProduto.trim().toLowerCase();
    if (!termo) return catalogoPainel;
    return catalogoPainel.filter(
      (p) =>
        p.nome.toLowerCase().includes(termo) ||
        p.ean.includes(termo) ||
        p.marca.toLowerCase().includes(termo),
    );
  }, [catalogoPainel, buscaProduto]);

  const zonasPainel = useMemo(
    () => state.zonas.filter((z) => z.filial_id === filialPainel.id),
    [state.zonas, filialPainel.id],
  );

  const kpis = useMemo(() => {
    const validos = pedidosPainel.filter(
      (p) => p.status !== 'cancelado' && p.status !== 'expirado',
    );
    const faturamento = validos.reduce((acc, p) => acc + p.total, 0);
    const concluidos = validos.filter(
      (p) => p.status === 'entregue' || p.status === 'retirado',
    ).length;
    const ticketMedio = validos.length > 0 ? faturamento / validos.length : 0;
    const receitasAprovadas = pedidosPainel.filter((p) => p.receita?.status === 'aprovada').length;
    return {
      totalPedidos: validos.length,
      faturamento,
      concluidos,
      ticketMedio,
      receitasAprovadas,
    };
  }, [pedidosPainel]);

  const colunasKanban: Array<{ titulo: string; statuses: Enums<'status_pedido'>[] }> = [
    {
      titulo: 'Aguardando Pagto / Receita',
      statuses: ['criado', 'aguardando_pagamento', 'aguardando_receita'],
    },
    { titulo: 'Confirmados', statuses: ['confirmado'] },
    { titulo: 'Em Separação', statuses: ['em_separacao'] },
    {
      titulo: 'Prontos / Em Rota',
      statuses: ['pronto', 'saiu_para_entrega', 'aguardando_retirada'],
    },
    {
      titulo: 'Finalizados / Cancelados',
      statuses: ['entregue', 'retirado', 'cancelado', 'expirado'],
    },
  ];

  function abrirEdicaoProduto(item: DemoCatalogoItem) {
    setEditandoProdId(item.id);
    setEditQtd(String(item.qtd));
    setEditPreco(String(item.preco.toFixed(2)));
    setEditPromo(item.preco_promo !== null ? String(item.preco_promo.toFixed(2)) : '');
  }

  function salvarEdicaoProduto(item: DemoCatalogoItem) {
    const qtd = Number(editQtd);
    const preco = Number(editPreco.replace(',', '.'));
    const promo = editPromo.trim() ? Number(editPromo.replace(',', '.')) : null;
    if (!Number.isFinite(qtd) || !Number.isFinite(preco) || preco <= 0) return;
    atualizarEstoque(item.id, filialPainel.id, qtd, preco, promo);
    setEditandoProdId(null);
  }

  async function handleCsvFile(e: ChangeEvent<HTMLInputElement>) {
    const arquivo = e.target.files?.[0];
    if (!arquivo) return;
    const buffer = await arquivo.arrayBuffer();
    let texto = new TextDecoder('utf-8').decode(buffer);
    if (texto.includes('\uFFFD')) {
      texto = new TextDecoder('windows-1252').decode(buffer);
    }
    const res = importarCsvA7Pharma(filialPainel.id, arquivo.name, texto, mapeamento);
    setResultadoCsv(res);
    e.target.value = '';
  }

  function handleCsvExemplo() {
    const res = importarCsvA7Pharma(
      filialPainel.id,
      'exportacao-a7pharma-exemplo.csv',
      CSV_EXEMPLO_A7PHARMA,
      mapeamento,
    );
    setResultadoCsv(res);
  }

  function exportarRelatorioCsv() {
    const cabecalho = [
      'Pedido',
      'Filial',
      'Data',
      'Cliente',
      'Modalidade',
      'Pagamento',
      'Status',
      'Total',
    ];
    const linhas = pedidosPainel.map((p) => [
      `#${p.numero}`,
      filialPainel.cidade,
      new Date(p.criado_em).toLocaleString('pt-BR'),
      p.cliente_nome,
      p.tipo_entrega,
      p.forma_pagamento,
      LABELS_STATUS_PEDIDO[p.status],
      p.total.toFixed(2).replace('.', ','),
    ]);
    const csv = `\uFEFF${[cabecalho, ...linhas].map((l) => l.join(';')).join('\n')}`;
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `relatorio-santa-ana-${filialPainel.cidade.toLowerCase().replace(/\s+/g, '-')}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  function handleSalvarLoja(e: FormEvent) {
    e.preventDefault();
    atualizarHorariosFilial(
      filialPainel.id,
      { seg_sab: horarioSegSab, dom: horarioDom },
      whatsappFilial,
    );
    setSalvoLoja(true);
    window.setTimeout(() => setSalvoLoja(false), 2000);
  }

  function handleAdicionarZona(e: FormEvent) {
    e.preventDefault();
    if (!zonaBairro.trim()) return;
    adicionarZona(filialPainel.id, {
      bairro: zonaBairro.trim(),
      cidade: filialPainel.cidade,
      taxa: Number(zonaTaxa.replace(',', '.')) || 5,
      prazo_min: Number(zonaPrazo) || 30,
      pedido_minimo: Number(zonaMinimo.replace(',', '.')) || 20,
    });
    setZonaBairro('');
  }

  const navItens: Array<{ id: SecaoPainel; icone: string; label: string; contador?: number }> = [
    { id: 'pedidos', icone: '📋', label: 'Pedidos (Kanban)', contador: pedidosPainel.length },
    { id: 'receitas', icone: '🩺', label: 'Fila de Receitas', contador: receitasPendentes.length },
    { id: 'produtos', icone: '📦', label: 'Produtos & CSV A7Pharma' },
    { id: 'entregadores', icone: '🛵', label: 'Entregadores & Rotas' },
    { id: 'loja', icone: '📊', label: 'Loja & Relatório Mensal' },
  ];

  return (
    <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden flex min-h-[760px]">
      {/* Sidebar esquerda retrátil (inspirada em painéis de varejo limpos) */}
      <aside
        className={`bg-slate-50 border-r border-slate-200 shrink-0 transition-all duration-200 flex flex-col ${
          sidebarAberta ? 'w-56' : 'w-14'
        }`}
      >
        <div className="p-3 border-b border-slate-200 flex items-center justify-between gap-2">
          {sidebarAberta && (
            <div className="min-w-0">
              <p className="text-xs font-bold text-slate-900 truncate">Painel Santa Ana</p>
              <p className="text-[10px] text-slate-500 truncate">{filialPainel.cidade}</p>
            </div>
          )}
          <button
            type="button"
            onClick={() => setSidebarAberta((v) => !v)}
            title={sidebarAberta ? 'Recolher menu' : 'Expandir menu'}
            className="w-7 h-7 rounded-lg bg-white border border-slate-200 text-xs font-bold text-slate-600 hover:bg-slate-100 cursor-pointer shrink-0"
          >
            {sidebarAberta ? '◀' : '▶'}
          </button>
        </div>

        <nav className="p-2 space-y-1 flex-1">
          {navItens.map((item) => {
            const ativo = secao === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setSecao(item.id)}
                className={`w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl text-xs font-semibold transition cursor-pointer ${
                  ativo
                    ? 'bg-[var(--color-primaria)] text-white shadow-sm'
                    : 'text-slate-700 hover:bg-slate-200/60'
                }`}
              >
                <span className="flex items-center gap-2 min-w-0">
                  <span>{item.icone}</span>
                  {sidebarAberta && <span className="truncate">{item.label}</span>}
                </span>
                {sidebarAberta && item.contador !== undefined && item.contador > 0 && (
                  <span
                    className={`px-1.5 py-0.5 rounded-full text-[10px] font-bold ${
                      ativo ? 'bg-white/25 text-white' : 'bg-slate-200 text-slate-700'
                    }`}
                  >
                    {item.contador}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {sidebarAberta && (
          <div className="p-3 border-t border-slate-200 text-[11px] text-slate-500 space-y-1">
            <p className="font-bold text-slate-700">Alarme Balcão</p>
            <div className="flex items-center gap-1.5">
              <Button
                tamanho="sm"
                variante="secundaria"
                className="flex-1 text-[11px]"
                onClick={alternarAlarme}
              >
                {state.alarmeAtivo ? '🔔 Ativo' : '🔕 Mudo'}
              </Button>
              <Button
                tamanho="sm"
                variante="fantasma"
                className="text-[11px]"
                onClick={() => tocarAlarmePedidoNovo()}
              >
                Testar
              </Button>
            </div>
          </div>
        )}
      </aside>

      {/* Área principal do painel */}
      <div className="flex-1 min-w-0 flex flex-col bg-[#F7F9FC]">
        {/* Barra superior de status e RBAC */}
        <div className="bg-white border-b border-slate-200 px-4 py-2.5 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[11px] font-bold text-slate-500 mr-1">Filial:</span>
            {state.filiais.map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => {
                  selecionarFilialPainel(f.id);
                  setHorarioSegSab(f.horarios.seg_sab);
                  setHorarioDom(f.horarios.dom);
                  setWhatsappFilial(f.whatsapp);
                }}
                className={`px-2.5 py-1 rounded-full text-xs font-bold cursor-pointer ${
                  f.id === filialPainel.id
                    ? 'bg-[var(--color-primaria)] text-white'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                {f.cidade}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-1">
            <span className="text-[11px] font-bold text-slate-500 mr-1">Simular papel:</span>
            {PAPEIS.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => {
                  definirPapelPainel(p.id);
                  setErroReceita(null);
                }}
                className={`px-2 py-1 rounded-lg text-[11px] font-bold cursor-pointer transition ${
                  state.papelPainel === p.id
                    ? 'bg-emerald-600 text-white'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>
        </div>

        {/* Banner de novo pedido em tempo real */}
        {alertaNovoPedido && (
          <div className="bg-emerald-600 text-white px-4 py-2 flex items-center justify-between gap-2 text-xs font-bold">
            <span>
              🔔 Novo pedido #{alertaNovoPedido.numero} recebido em {alertaNovoPedido.nomeFilial} às{' '}
              {alertaNovoPedido.hora}!
            </span>
            <button
              type="button"
              onClick={limparAlertaNovoPedido}
              className="px-2 py-0.5 rounded bg-white/20 hover:bg-white/30 cursor-pointer"
            >
              Dispensar
            </button>
          </div>
        )}

        {/* Conteúdo da seção ativa */}
        <div className="p-4 flex-1 overflow-y-auto space-y-4">
          {secao === 'pedidos' && (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-base font-bold text-slate-900">
                    Kanban de Pedidos — {filialPainel.cidade}
                  </h2>
                  <p className="text-xs text-slate-500">
                    Crie um pedido no App do Cliente ao lado e acompanhe aqui instantaneamente com
                    resumo para o PDV A7Pharma.
                  </p>
                </div>
                <Badge variante="primaria">{pedidosPainel.length} pedido(s) na filial</Badge>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
                {colunasKanban.map((col) => {
                  const cards = pedidosPainel.filter((p) => col.statuses.includes(p.status));
                  return (
                    <div
                      key={col.titulo}
                      className="rounded-xl bg-white border border-slate-200 p-3 flex flex-col gap-2.5"
                    >
                      <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                        <h3 className="text-xs font-bold text-slate-800">{col.titulo}</h3>
                        <span className="px-2 py-0.5 rounded-full bg-slate-100 text-[11px] font-bold text-slate-700">
                          {cards.length}
                        </span>
                      </div>

                      {cards.length === 0 ? (
                        <p className="text-[11px] text-slate-400 py-4 text-center">
                          Sem pedidos nesta coluna
                        </p>
                      ) : (
                        cards.map((ped) => {
                          const proximoBtn: {
                            label: string;
                            destino: Enums<'status_pedido'>;
                          } | null =
                            ped.status === 'confirmado'
                              ? { label: 'Iniciar separação', destino: 'em_separacao' }
                              : ped.status === 'em_separacao'
                                ? {
                                    label:
                                      ped.tipo_entrega === 'entrega'
                                        ? 'Marcar pronto (rota)'
                                        : 'Pronto p/ retirada',
                                    destino:
                                      ped.tipo_entrega === 'entrega'
                                        ? 'pronto'
                                        : 'aguardando_retirada',
                                  }
                                : ped.status === 'pronto'
                                  ? { label: 'Saiu para entrega', destino: 'saiu_para_entrega' }
                                  : ped.status === 'saiu_para_entrega'
                                    ? { label: 'Concluir entrega', destino: 'entregue' }
                                    : ped.status === 'aguardando_retirada'
                                      ? { label: 'Confirmar retirada', destino: 'retirado' }
                                      : null;

                          return (
                            <div
                              key={ped.id}
                              className="rounded-xl border border-slate-200 bg-slate-50/70 p-2.5 space-y-2"
                            >
                              <div className="flex items-center justify-between gap-2">
                                <span className="text-xs font-bold text-slate-900">
                                  #{ped.numero}
                                </span>
                                <Badge
                                  variante={ped.pagamento.status === 'pago' ? 'sucesso' : 'alerta'}
                                >
                                  {ped.forma_pagamento === 'pix'
                                    ? ped.pagamento.status === 'pago'
                                      ? 'Pix pago'
                                      : 'Pix pendente'
                                    : ped.forma_pagamento === 'cartao_entrega'
                                      ? 'Cartão entrega'
                                      : 'Dinheiro'}
                                </Badge>
                              </div>

                              <div className="text-[11px] text-slate-700">
                                <p className="font-semibold">{ped.cliente_nome}</p>
                                <p className="text-slate-500">
                                  {ped.tipo_entrega === 'entrega'
                                    ? `🛵 ${ped.endereco_snapshot?.bairro ?? 'Entrega'}`
                                    : '🏪 Retirada balcão'}{' '}
                                  • <strong>{formatarReal(ped.total)}</strong>
                                </p>
                              </div>

                              {ped.receita && (
                                <button
                                  type="button"
                                  onClick={() => setSecao('receitas')}
                                  className="w-full text-left px-2 py-1 rounded-lg bg-amber-100 text-[11px] font-bold text-amber-900 cursor-pointer"
                                >
                                  📋 Receita: {ped.receita.status} → Abrir fila
                                </button>
                              )}

                              <div className="flex flex-wrap gap-1.5 pt-1">
                                {proximoBtn && (
                                  <Button
                                    tamanho="sm"
                                    className="text-[11px]"
                                    onClick={() => avancarStatusPedido(ped.id, proximoBtn.destino)}
                                  >
                                    {proximoBtn.label}
                                  </Button>
                                )}
                                <Button
                                  tamanho="sm"
                                  variante="secundaria"
                                  className="text-[11px]"
                                  onClick={() => setPedidoDetalheId(ped.id)}
                                >
                                  PDV A7Pharma
                                </Button>
                              </div>
                            </div>
                          );
                        })
                      )}
                    </div>
                  );
                })}
              </div>

              {/* Detalhe PDV A7Pharma + Timeline */}
              {pedidoDetalhe && (
                <Card className="p-4 bg-white border-2 border-[var(--color-primaria)] space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-sm font-bold text-slate-900">
                      Resumo PDV A7Pharma & Trilha Auditável — Pedido #{pedidoDetalhe.numero}
                    </h3>
                    <Button
                      tamanho="sm"
                      variante="fantasma"
                      onClick={() => setPedidoDetalheId(null)}
                    >
                      Fechar ✕
                    </Button>
                  </div>

                  <pre className="rounded-xl bg-slate-900 text-slate-100 p-3 text-xs overflow-x-auto whitespace-pre-wrap font-mono">
                    {montarResumoPdv(
                      pedidoDetalhe,
                      state.filiais.find((f) => f.id === pedidoDetalhe.filial_id)?.nome ??
                        filialPainel.nome,
                    )}
                  </pre>

                  <div className="flex flex-wrap gap-2">
                    <Button
                      tamanho="sm"
                      onClick={() => {
                        const txt = montarResumoPdv(pedidoDetalhe, filialPainel.nome);
                        void navigator.clipboard?.writeText(txt);
                        setPdvCopiado(true);
                        window.setTimeout(() => setPdvCopiado(false), 2000);
                      }}
                    >
                      {pdvCopiado ? '✓ Resumo copiado!' : '📋 Copiar para lançar no A7Pharma'}
                    </Button>
                    <Button tamanho="sm" variante="secundaria" onClick={() => window.print()}>
                      🖨 Imprimir resumo
                    </Button>
                  </div>

                  <div className="pt-2 border-t border-slate-100">
                    <p className="text-xs font-bold text-slate-700 mb-1.5">
                      Linha do tempo (evento_pedido)
                    </p>
                    <ul className="space-y-1 text-[11px] text-slate-600">
                      {eventosDoDetalhe.map((ev) => (
                        <li key={ev.id}>
                          <strong>{new Date(ev.criado_em).toLocaleTimeString('pt-BR')}</strong> —{' '}
                          {ev.autor} ({ev.papel}
                          ): {ev.descricao}
                        </li>
                      ))}
                    </ul>
                  </div>
                </Card>
              )}
            </>
          )}

          {secao === 'receitas' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-base font-bold text-slate-900">
                    Fila de Validação Farmacêutica
                  </h2>
                  <p className="text-xs text-slate-500">
                    Toda visualização gera log LGPD. Apenas o perfil <strong>Farmacêutico</strong>{' '}
                    pode aprovar ou rejeitar receitas.
                  </p>
                </div>
                <Badge variante={state.papelPainel === 'farmaceutico' ? 'sucesso' : 'alerta'}>
                  Papel atual: {state.papelPainel}
                </Badge>
              </div>

              {state.papelPainel !== 'farmaceutico' && (
                <div className="rounded-xl bg-amber-50 border border-amber-200 p-3 flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs font-semibold text-amber-900">
                    Você está simulando o papel <strong>{state.papelPainel}</strong>. Por norma da
                    ANVISA/CRF, atendentes e entregadores não validam receitas.
                  </p>
                  <Button tamanho="sm" onClick={() => definirPapelPainel('farmaceutico')}>
                    Alternar para Farmacêutico agora
                  </Button>
                </div>
              )}

              {erroReceita && (
                <div className="rounded-xl bg-red-50 border border-red-200 p-2.5 text-xs font-semibold text-red-700">
                  {erroReceita}
                </div>
              )}

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
                {pedidosPainel
                  .filter((p) => p.receita !== null)
                  .map((ped) => {
                    const rec = ped.receita!;
                    return (
                      <Card key={ped.id} className="p-3 space-y-2.5">
                        <div className="flex items-center justify-between">
                          <div>
                            <p className="text-xs font-bold text-slate-900">
                              Pedido #{ped.numero} — {ped.cliente_nome}
                            </p>
                            <p className="text-[11px] text-slate-500">
                              Arquivo: {rec.nome_arquivo}
                            </p>
                          </div>
                          <Badge
                            variante={
                              rec.status === 'aprovada'
                                ? 'sucesso'
                                : rec.status === 'rejeitada'
                                  ? 'neutro'
                                  : 'alerta'
                            }
                          >
                            {rec.status}
                          </Badge>
                        </div>

                        <ul className="text-[11px] text-slate-700 bg-slate-50 rounded-lg p-2">
                          {ped.itens.map((i) => (
                            <li key={i.id}>
                              • {i.qtd}x {i.nome_snapshot}{' '}
                              {i.exige_receita ? '(Exige receita)' : ''}
                            </li>
                          ))}
                        </ul>

                        <Button
                          tamanho="sm"
                          variante="secundaria"
                          onClick={() => {
                            registrarAcessoReceita(rec.id, ped.numero);
                            setReceitaAbertaId(rec.id);
                          }}
                        >
                          👁 Abrir imagem da receita (registra auditoria)
                        </Button>

                        {rec.status !== 'aprovada' && rec.status !== 'rejeitada' && (
                          <div className="space-y-2 pt-2 border-t border-slate-100">
                            <Input
                              label="Motivo (obrigatório para rejeitar ou pedir ajuste)"
                              value={motivoReceita}
                              onChange={(e) => setMotivoReceita(e.target.value)}
                              placeholder="Ex: Receita ilegível ou sem carimbo médico"
                            />
                            <div className="flex flex-wrap gap-1.5">
                              <Button
                                tamanho="sm"
                                onClick={() => {
                                  const err = avaliarReceita(ped.id, 'aprovada');
                                  setErroReceita(err);
                                }}
                              >
                                ✓ Aprovar receita
                              </Button>
                              <Button
                                tamanho="sm"
                                variante="secundaria"
                                onClick={() => {
                                  const err = avaliarReceita(
                                    ped.id,
                                    'ajuste_solicitado',
                                    motivoReceita,
                                  );
                                  setErroReceita(err);
                                  if (!err) setMotivoReceita('');
                                }}
                              >
                                Solicitar nova foto
                              </Button>
                              <Button
                                tamanho="sm"
                                variante="alerta"
                                onClick={() => {
                                  const err = avaliarReceita(ped.id, 'rejeitada', motivoReceita);
                                  setErroReceita(err);
                                  if (!err) setMotivoReceita('');
                                }}
                              >
                                Rejeitar
                              </Button>
                            </div>
                          </div>
                        )}
                      </Card>
                    );
                  })}
              </div>

              {receitaAbertaPedido?.receita && (
                <Card className="p-4 bg-white border-2 border-[var(--color-primaria)] space-y-2">
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-bold text-slate-900">
                      Pré-visualização Receita — Pedido #{receitaAbertaPedido.numero}
                    </h3>
                    <Button
                      tamanho="sm"
                      variante="fantasma"
                      onClick={() => setReceitaAbertaId(null)}
                    >
                      Fechar ✕
                    </Button>
                  </div>
                  <img
                    src={receitaAbertaPedido.receita.arquivo_data_url}
                    alt="Receita médica anexada"
                    className="max-h-80 w-auto rounded-xl border border-slate-200 mx-auto"
                  />
                </Card>
              )}

              <Card className="p-3 bg-white">
                <h3 className="text-xs font-bold text-slate-700 mb-2">
                  Auditoria de Acessos e Decisões (LGPD / CRF)
                </h3>
                {state.auditoriaReceitas.length === 0 ? (
                  <p className="text-[11px] text-slate-400">
                    Abra uma receita acima para registrar o acesso auditável.
                  </p>
                ) : (
                  <ul className="space-y-1 text-[11px] text-slate-600 max-h-40 overflow-y-auto">
                    {state.auditoriaReceitas.map((a) => (
                      <li key={a.id}>
                        <strong>{new Date(a.criado_em).toLocaleTimeString('pt-BR')}</strong> •
                        Pedido #{a.pedido_numero} • {a.usuario_nome} ({a.papel}): {a.acao}
                      </li>
                    ))}
                  </ul>
                )}
              </Card>
            </div>
          )}

          {secao === 'produtos' && (
            <div className="space-y-4">
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  Produtos & Importador CSV A7Pharma
                </h2>
                <p className="text-xs text-slate-500">
                  Mapeamento configurável, suporte a formato brasileiro (1.250,90), deduplicação por
                  EAN e trava RDC 44.
                </p>
              </div>

              <Card className="p-3 bg-white space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs font-bold text-slate-800">
                    Importar estoque da filial {filialPainel.cidade}
                  </p>
                  <div className="flex flex-wrap gap-2">
                    <label className="inline-flex items-center px-3 py-1.5 rounded-xl bg-[var(--color-primaria)] text-white text-xs font-bold cursor-pointer hover:opacity-95">
                      📄 Selecionar .CSV do A7Pharma
                      <input
                        type="file"
                        accept=".csv,text/csv"
                        onChange={handleCsvFile}
                        className="hidden"
                      />
                    </label>
                    <Button tamanho="sm" variante="secundaria" onClick={handleCsvExemplo}>
                      ⚡ Testar com CSV exemplo A7Pharma
                    </Button>
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {(
                    [
                      ['ean', 'Coluna EAN'],
                      ['nome', 'Coluna Produto'],
                      ['qtd', 'Coluna Estoque'],
                      ['preco', 'Coluna Preço'],
                    ] as const
                  ).map(([campo, label]) => (
                    <Input
                      key={campo}
                      label={label}
                      value={mapeamento[campo]}
                      onChange={(e) =>
                        setMapeamento((prev) => ({ ...prev, [campo]: e.target.value }))
                      }
                    />
                  ))}
                </div>

                {resultadoCsv && (
                  <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-2.5 text-xs text-emerald-900">
                    ✓ Importação concluída ({resultadoCsv.totalLinhas} linhas):{' '}
                    <strong>{resultadoCsv.atualizados}</strong> atualizados,{' '}
                    <strong>{resultadoCsv.inseridos}</strong> novos,{' '}
                    <strong>{resultadoCsv.ignorados}</strong> ignorados (EAN duplicado/inválido).{' '}
                    {resultadoCsv.detalhesPromoBloqueada > 0 &&
                      `Trava RDC 44 removeu promoção de ${resultadoCsv.detalhesPromoBloqueada} medicamento(s) com receita.`}
                  </div>
                )}
              </Card>

              <Card className="p-3 bg-white space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-xs font-bold text-slate-700">
                    Estoque completo da loja ({produtosFiltrados.length} itens — inclui qtd=1,
                    antimicrobianos e controlados)
                  </h3>
                  <input
                    value={buscaProduto}
                    onChange={(e) => setBuscaProduto(e.target.value)}
                    placeholder="Filtrar por nome ou EAN..."
                    className="rounded-lg border border-slate-300 px-2.5 py-1 text-xs"
                  />
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-slate-200 text-slate-500">
                        <th className="py-1.5 pr-2">Produto / EAN</th>
                        <th className="py-1.5 px-2">Regulação</th>
                        <th className="py-1.5 px-2">Qtd</th>
                        <th className="py-1.5 px-2">Preço</th>
                        <th className="py-1.5 px-2">Promo</th>
                        <th className="py-1.5 pl-2 text-right">Ação</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {produtosFiltrados.map((item) => {
                        const editando = editandoProdId === item.id;
                        return (
                          <tr key={item.id}>
                            <td className="py-2 pr-2">
                              <p className="font-bold text-slate-800">{item.nome}</p>
                              <p className="text-[10px] text-slate-500">EAN {item.ean}</p>
                            </td>
                            <td className="py-2 px-2">
                              <Badge variante={item.exige_receita ? 'alerta' : 'neutro'}>
                                {LABELS_TIPO_REGULATORIO[item.tipo_regulatorio]}
                              </Badge>
                              {item.qtd < 2 && (
                                <span className="block text-[10px] text-orange-700 font-semibold">
                                  Oculto app (qtd&lt;2)
                                </span>
                              )}
                            </td>
                            <td className="py-2 px-2">
                              {editando ? (
                                <input
                                  value={editQtd}
                                  onChange={(e) => setEditQtd(e.target.value)}
                                  className="w-14 rounded border border-slate-300 px-1.5 py-0.5 text-xs"
                                />
                              ) : (
                                item.qtd
                              )}
                            </td>
                            <td className="py-2 px-2">
                              {editando ? (
                                <input
                                  value={editPreco}
                                  onChange={(e) => setEditPreco(e.target.value)}
                                  className="w-16 rounded border border-slate-300 px-1.5 py-0.5 text-xs"
                                />
                              ) : (
                                formatarReal(item.preco)
                              )}
                            </td>
                            <td className="py-2 px-2">
                              {item.exige_receita ? (
                                <span className="text-[10px] text-slate-400">Bloq. RDC 44</span>
                              ) : editando ? (
                                <input
                                  value={editPromo}
                                  onChange={(e) => setEditPromo(e.target.value)}
                                  placeholder="-"
                                  className="w-16 rounded border border-slate-300 px-1.5 py-0.5 text-xs"
                                />
                              ) : item.preco_promo !== null ? (
                                formatarReal(item.preco_promo)
                              ) : (
                                '—'
                              )}
                            </td>
                            <td className="py-2 pl-2 text-right">
                              {editando ? (
                                <div className="flex justify-end gap-1">
                                  <Button tamanho="sm" onClick={() => salvarEdicaoProduto(item)}>
                                    Salvar
                                  </Button>
                                  <Button
                                    tamanho="sm"
                                    variante="fantasma"
                                    onClick={() => setEditandoProdId(null)}
                                  >
                                    ✕
                                  </Button>
                                </div>
                              ) : (
                                <Button
                                  tamanho="sm"
                                  variante="secundaria"
                                  onClick={() => abrirEdicaoProduto(item)}
                                >
                                  Editar
                                </Button>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </Card>
            </div>
          )}

          {secao === 'entregadores' && (
            <div className="space-y-3">
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  Tela do Entregador — {filialPainel.cidade}
                </h2>
                <p className="text-xs text-slate-500">
                  Link direto para rota no Google Maps e conferência obrigatória da receita física
                  na entrega.
                </p>
              </div>

              {pedidosPainel
                .filter((p) =>
                  [
                    'confirmado',
                    'em_separacao',
                    'pronto',
                    'saiu_para_entrega',
                    'aguardando_retirada',
                    'entregue',
                  ].includes(p.status),
                )
                .map((ped) => {
                  const exigeReceita = ped.itens.some((i) => i.exige_receita);
                  const bloqueiaEntregaReceita =
                    exigeReceita && !ped.conferencia_receita_entregador;
                  const enderecoStr = ped.endereco_snapshot
                    ? `${ped.endereco_snapshot.logradouro}, ${ped.endereco_snapshot.numero}, ${ped.endereco_snapshot.bairro}, ${ped.endereco_snapshot.cidade}`
                    : filialPainel.cidade;
                  const mapsUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(enderecoStr)}`;

                  return (
                    <Card key={ped.id} className="p-3 space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <div>
                          <p className="text-xs font-bold text-slate-900">
                            Pedido #{ped.numero} • {ped.cliente_nome}
                          </p>
                          <p className="text-[11px] text-slate-500">
                            {ped.tipo_entrega === 'entrega' ? enderecoStr : 'Retirada no balcão'}
                          </p>
                        </div>
                        <Badge variante={ped.status === 'entregue' ? 'sucesso' : 'primaria'}>
                          {LABELS_STATUS_PEDIDO[ped.status]}
                        </Badge>
                      </div>

                      {exigeReceita && (
                        <div className="rounded-lg bg-amber-50 border border-amber-200 p-2 flex flex-wrap items-center justify-between gap-2 text-xs">
                          <span className="font-semibold text-amber-900">
                            📋 Contém item com receita médica:{' '}
                            {ped.conferencia_receita_entregador
                              ? '✓ Receita física conferida'
                              : 'Aguardando conferência'}
                          </span>
                          {!ped.conferencia_receita_entregador && (
                            <Button
                              tamanho="sm"
                              variante="secundaria"
                              onClick={() => confirmarConferenciaReceitaEntrega(ped.id)}
                            >
                              Confirmar receita física
                            </Button>
                          )}
                        </div>
                      )}

                      <div className="flex flex-wrap gap-2">
                        {ped.tipo_entrega === 'entrega' && (
                          <a
                            href={mapsUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center px-3 py-1.5 rounded-xl bg-blue-50 text-xs font-bold text-[var(--color-primaria)] hover:bg-blue-100"
                          >
                            🗺 Abrir rota no Maps
                          </a>
                        )}
                        {(ped.status === 'pronto' || ped.status === 'em_separacao') &&
                          ped.tipo_entrega === 'entrega' && (
                            <Button
                              tamanho="sm"
                              onClick={() => avancarStatusPedido(ped.id, 'saiu_para_entrega')}
                            >
                              🛵 Sair para entrega
                            </Button>
                          )}
                        {ped.status === 'saiu_para_entrega' && (
                          <Button
                            tamanho="sm"
                            disabled={bloqueiaEntregaReceita}
                            onClick={() => avancarStatusPedido(ped.id, 'entregue')}
                          >
                            {bloqueiaEntregaReceita
                              ? 'Confira a receita física antes'
                              : '✓ Marcar entregue'}
                          </Button>
                        )}
                      </div>
                    </Card>
                  );
                })}
            </div>
          )}

          {secao === 'loja' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-base font-bold text-slate-900">
                    Relatório Mensal & Configurações — {filialPainel.cidade}
                  </h2>
                  <p className="text-xs text-slate-500">
                    Indicadores calculados em tempo real sobre os pedidos desta filial.
                  </p>
                </div>
                <Button tamanho="sm" onClick={exportarRelatorioCsv}>
                  📥 Exportar CSV
                </Button>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <Card className="p-3">
                  <p className="text-[11px] font-semibold text-slate-500">Faturamento</p>
                  <p className="text-lg font-bold text-[var(--color-primaria)]">
                    {formatarReal(kpis.faturamento)}
                  </p>
                </Card>
                <Card className="p-3">
                  <p className="text-[11px] font-semibold text-slate-500">Pedidos válidos</p>
                  <p className="text-lg font-bold text-slate-900">{kpis.totalPedidos}</p>
                </Card>
                <Card className="p-3">
                  <p className="text-[11px] font-semibold text-slate-500">Ticket médio</p>
                  <p className="text-lg font-bold text-slate-900">
                    {formatarReal(kpis.ticketMedio)}
                  </p>
                </Card>
                <Card className="p-3">
                  <p className="text-[11px] font-semibold text-slate-500">Receitas aprovadas</p>
                  <p className="text-lg font-bold text-emerald-700">{kpis.receitasAprovadas}</p>
                </Card>
              </div>

              <form onSubmit={handleSalvarLoja}>
                <Card className="p-3 bg-white space-y-2.5">
                  <h3 className="text-xs font-bold text-slate-700">
                    Horário de Funcionamento e WhatsApp
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    <Input
                      label="Seg a Sáb"
                      value={horarioSegSab}
                      onChange={(e) => setHorarioSegSab(e.target.value)}
                      placeholder="07:00-21:00"
                    />
                    <Input
                      label="Domingo"
                      value={horarioDom}
                      onChange={(e) => setHorarioDom(e.target.value)}
                      placeholder="08:00-14:00"
                    />
                    <Input
                      label="WhatsApp"
                      value={whatsappFilial}
                      onChange={(e) => setWhatsappFilial(e.target.value)}
                    />
                  </div>
                  <div className="flex items-center gap-2">
                    <Button type="submit" tamanho="sm">
                      Salvar horários
                    </Button>
                    {salvoLoja && (
                      <span className="text-xs font-semibold text-emerald-700">✓ Atualizado</span>
                    )}
                  </div>
                </Card>
              </form>

              <Card className="p-3 bg-white space-y-3">
                <h3 className="text-xs font-bold text-slate-700">
                  Zonas de Entrega — {filialPainel.cidade}
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {zonasPainel.map((z) => (
                    <div
                      key={z.id}
                      className="flex items-center justify-between rounded-lg bg-slate-50 px-3 py-2 text-xs"
                    >
                      <div>
                        <p className="font-bold text-slate-800">{z.bairro}</p>
                        <p className="text-[11px] text-slate-500">
                          Taxa {formatarReal(z.taxa)} • Mín. {formatarReal(z.pedido_minimo)} •{' '}
                          {z.prazo_min} min
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => removerZona(z.id)}
                        className="text-[11px] text-red-600 font-semibold cursor-pointer"
                      >
                        Remover
                      </button>
                    </div>
                  ))}
                </div>

                <form
                  onSubmit={handleAdicionarZona}
                  className="grid grid-cols-2 sm:grid-cols-6 gap-2 pt-2 border-t border-slate-100 items-end"
                >
                  <div className="sm:col-span-2">
                    <Input
                      label="Novo bairro"
                      value={zonaBairro}
                      onChange={(e) => setZonaBairro(e.target.value)}
                      placeholder="Ex: Boa Vista"
                    />
                  </div>
                  <Input
                    label="Taxa (R$)"
                    value={zonaTaxa}
                    onChange={(e) => setZonaTaxa(e.target.value)}
                  />
                  <Input
                    label="Prazo (min)"
                    value={zonaPrazo}
                    onChange={(e) => setZonaPrazo(e.target.value)}
                  />
                  <Input
                    label="Mínimo (R$)"
                    value={zonaMinimo}
                    onChange={(e) => setZonaMinimo(e.target.value)}
                  />
                  <Button type="submit" tamanho="sm">
                    + Zona
                  </Button>
                </form>
              </Card>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
