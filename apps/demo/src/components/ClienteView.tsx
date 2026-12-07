import { useMemo, useState, type ChangeEvent, type FormEvent } from 'react';
import {
  CATEGORIAS_INICIO,
  formatarCep,
  formatarReal,
  LABELS_STATUS_PEDIDO,
  LABELS_TIPO_REGULATORIO,
  limparDigitos,
  verificarFilialAberta,
} from '@santa-ana/shared';
import { Badge, Button, Card, Input } from '@santa-ana/ui';
import { useDemo } from '../store/demo-context.ts';
import {
  RECEITA_EXEMPLO_DATA_URL,
  type DemoCatalogoItem,
  type DemoPedido,
} from '../store/seed-data.ts';

type AbaCliente = 'inicio' | 'busca' | 'sacola' | 'pedidos' | 'perfil';

function badgeStatusPedido(
  status: DemoPedido['status'],
): 'primaria' | 'sucesso' | 'alerta' | 'neutro' {
  if (status === 'entregue' || status === 'retirado' || status === 'confirmado') return 'sucesso';
  if (status === 'aguardando_receita' || status === 'aguardando_pagamento') return 'alerta';
  if (status === 'cancelado' || status === 'expirado') return 'neutro';
  return 'primaria';
}

function textoWhatsApp(whatsapp: string, texto: string): string {
  return `https://wa.me/${limparDigitos(whatsapp)}?text=${encodeURIComponent(texto)}`;
}

export function ClienteView({ modoCompacto = false }: { modoCompacto?: boolean }) {
  const {
    state,
    filialCliente,
    catalogoCliente,
    pedidosCliente,
    selecionarFilialCliente,
    adicionarAoCarrinho,
    alterarQtdCarrinho,
    criarPedido,
    simularPagamentoPix,
    enviarReceita,
    cancelarPedidoCliente,
    atualizarCliente,
    adicionarEndereco,
    removerEndereco,
  } = useDemo();

  const [aba, setAba] = useState<AbaCliente>('inicio');
  const [cepInput, setCepInput] = useState('55540-000');
  const [busca, setBusca] = useState('');
  const [categoriaAtiva, setCategoriaAtiva] = useState<string>('Todas');
  const [avisoLoja, setAvisoLoja] = useState<string | null>(null);

  // Sacola / Checkout
  const [tipoEntrega, setTipoEntrega] = useState<'entrega' | 'retirada'>('entrega');
  const [enderecoId, setEnderecoId] = useState<string>(state.cliente.enderecos[0]?.id ?? '');
  const [formaPagamento, setFormaPagamento] = useState<'pix' | 'cartao_entrega' | 'dinheiro'>(
    'pix',
  );
  const [trocoPara, setTrocoPara] = useState('');
  const [observacao, setObservacao] = useState('');
  const [erroCheckout, setErroCheckout] = useState<string | null>(null);

  // Pedidos feedback
  const [copiadoPixId, setCopiadoPixId] = useState<string | null>(null);

  // Perfil & Novo Endereço
  const [salvoPerfil, setSalvoPerfil] = useState(false);
  const [novoCep, setNovoCep] = useState('');
  const [novoLogradouro, setNovoLogradouro] = useState('');
  const [novoNumero, setNovoNumero] = useState('');
  const [novoBairro, setNovoBairro] = useState('Centro');

  const horario = useMemo(
    () => verificarFilialAberta(filialCliente.horarios),
    [filialCliente.horarios],
  );
  const zonasDaFilial = useMemo(
    () => state.zonas.filter((z) => z.filial_id === filialCliente.id),
    [state.zonas, filialCliente.id],
  );

  const qtdSacola = useMemo(() => state.cart.reduce((acc, i) => acc + i.qtd, 0), [state.cart]);

  const itensSacolaDetalhados = useMemo(
    () =>
      state.cart
        .map((c) => {
          const prod = catalogoCliente.find((p) => p.id === c.produto_id);
          return prod ? { cart: c, prod } : null;
        })
        .filter(
          (
            x,
          ): x is {
            cart: { produto_id: string; filial_id: string; qtd: number };
            prod: DemoCatalogoItem;
          } => Boolean(x),
        ),
    [state.cart, catalogoCliente],
  );

  const subtotalSacola = useMemo(
    () =>
      itensSacolaDetalhados.reduce((acc, { cart, prod }) => {
        const unit =
          !prod.exige_receita && prod.preco_promo !== null ? prod.preco_promo : prod.preco;
        return acc + unit * cart.qtd;
      }, 0),
    [itensSacolaDetalhados],
  );

  const enderecoSelecionado = useMemo(
    () => state.cliente.enderecos.find((e) => e.id === enderecoId) ?? state.cliente.enderecos[0],
    [state.cliente.enderecos, enderecoId],
  );

  const zonaDoEndereco = useMemo(() => {
    if (!enderecoSelecionado) return null;
    return (
      zonasDaFilial.find(
        (z) => z.bairro.toLowerCase() === enderecoSelecionado.bairro.trim().toLowerCase(),
      ) ?? null
    );
  }, [zonasDaFilial, enderecoSelecionado]);

  const freteAtual = tipoEntrega === 'retirada' ? 0 : (zonaDoEndereco?.taxa ?? 0);
  const totalSacola = subtotalSacola + freteAtual;

  const ofertasDia = useMemo(
    () =>
      catalogoCliente
        .filter((p) => !p.exige_receita && p.preco_promo !== null && p.vendavel_app)
        .slice(0, 4),
    [catalogoCliente],
  );

  const catalogoFiltrado = useMemo(() => {
    const termo = busca.trim().toLowerCase();
    return catalogoCliente.filter((p) => {
      const bateCat = categoriaAtiva === 'Todas' || p.categoria === categoriaAtiva;
      if (!bateCat) return false;
      if (!termo) return true;
      return (
        p.nome.toLowerCase().includes(termo) ||
        p.marca.toLowerCase().includes(termo) ||
        p.ean.includes(termo) ||
        p.categoria.toLowerCase().includes(termo)
      );
    });
  }, [catalogoCliente, categoriaAtiva, busca]);

  function detectarFilialPorCepOuCidade() {
    const digitos = limparDigitos(cepInput);
    const texto = cepInput.toLowerCase();
    const encontrada =
      state.filiais.find((f) => digitos.startsWith(f.cep_prefixo)) ??
      state.filiais.find((f) => texto.includes(f.cidade.split(' ')[0].toLowerCase()));
    if (encontrada) {
      selecionarFilialCliente(encontrada.id);
      setAvisoLoja(`Loja selecionada automaticamente: ${encontrada.nome}`);
    } else {
      setAvisoLoja('CEP/cidade fora da área automática. Use os botões das filiais acima.');
    }
    window.setTimeout(() => setAvisoLoja(null), 4000);
  }

  function qtdNoCarrinho(produtoId: string): number {
    return state.cart.find((c) => c.produto_id === produtoId)?.qtd ?? 0;
  }

  function handleAdicionar(produtoId: string) {
    const erro = adicionarAoCarrinho(produtoId);
    if (erro) {
      setAvisoLoja(erro);
      window.setTimeout(() => setAvisoLoja(null), 3500);
    }
  }

  function handleFinalizarPedido(e: FormEvent) {
    e.preventDefault();
    setErroCheckout(null);
    const troco =
      formaPagamento === 'dinheiro' && trocoPara ? Number(trocoPara.replace(',', '.')) : null;
    const res = criarPedido({
      tipoEntrega,
      enderecoId: enderecoSelecionado?.id,
      formaPagamento,
      trocoPara: troco,
      observacao,
    });
    if (!res.ok) {
      setErroCheckout(res.erro);
      return;
    }
    setObservacao('');
    setTrocoPara('');
    setAba('pedidos');
  }

  function handleUploadReceita(pedidoId: string, e: ChangeEvent<HTMLInputElement>) {
    const arquivo = e.target.files?.[0];
    if (!arquivo) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        enviarReceita(pedidoId, reader.result, arquivo.name);
      }
    };
    reader.readAsDataURL(arquivo);
  }

  function handleCopiarPix(pedidoId: string, codigo: string) {
    void navigator.clipboard?.writeText(codigo);
    setCopiadoPixId(pedidoId);
    window.setTimeout(() => setCopiadoPixId(null), 2500);
  }

  function handleAdicionarEndereco(e: FormEvent) {
    e.preventDefault();
    if (!novoLogradouro.trim() || !novoNumero.trim() || !novoBairro.trim()) return;
    const end = adicionarEndereco({
      cep: limparDigitos(novoCep) || filialCliente.cep_prefixo.padEnd(8, '0'),
      logradouro: novoLogradouro.trim(),
      numero: novoNumero.trim(),
      bairro: novoBairro.trim(),
      cidade: filialCliente.cidade,
    });
    setEnderecoId(end.id);
    setNovoCep('');
    setNovoLogradouro('');
    setNovoNumero('');
  }

  return (
    <div
      className={`flex flex-col bg-[#F7F9FC] text-slate-900 ${
        modoCompacto
          ? 'rounded-3xl border-[6px] border-slate-900 shadow-2xl overflow-hidden max-w-[430px] mx-auto h-[780px]'
          : 'rounded-2xl border border-slate-200 shadow-sm overflow-hidden min-h-[720px] max-w-3xl mx-auto'
      }`}
    >
      {/* Cabeçalho do App Cliente */}
      <header className="bg-[var(--color-primaria)] text-white px-4 py-3 shrink-0">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-white/15 flex items-center justify-center font-bold text-lg shrink-0">
              +
            </div>
            <div className="min-w-0">
              <p className="font-bold text-sm leading-tight truncate">Farmácia Santa Ana</p>
              <p className="text-[11px] text-blue-100 truncate">{filialCliente.cidade}</p>
            </div>
          </div>
          <span
            className={`px-2 py-0.5 rounded-full text-[11px] font-semibold shrink-0 ${
              horario.aberta
                ? 'bg-emerald-500/25 text-emerald-100'
                : 'bg-amber-500/30 text-amber-100'
            }`}
          >
            {horario.aberta ? '● Aberta agora' : '● Fechada agora'}
          </span>
        </div>

        {/* Seletor rápido de filial */}
        <div className="mt-2.5 flex gap-1.5">
          {state.filiais.map((f) => {
            const ativa = f.id === filialCliente.id;
            return (
              <button
                key={f.id}
                type="button"
                onClick={() => selecionarFilialCliente(f.id)}
                className={`flex-1 py-1.5 px-2.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                  ativa
                    ? 'bg-white text-[var(--color-primaria)] shadow-sm'
                    : 'bg-white/15 text-blue-50 hover:bg-white/25'
                }`}
              >
                {f.cidade}
              </button>
            );
          })}
        </div>
      </header>

      {/* Notificação discreta */}
      {avisoLoja && (
        <div className="bg-blue-50 border-b border-blue-200 px-3 py-2 text-xs font-medium text-blue-900">
          {avisoLoja}
        </div>
      )}

      {/* Conteúdo rolável */}
      <div className="flex-1 overflow-y-auto p-3.5 space-y-4">
        {aba === 'inicio' && (
          <>
            {/* CEP auto-detector */}
            <Card className="p-3 bg-white">
              <p className="text-xs font-bold text-slate-700 mb-1.5">
                Qual o seu CEP ou cidade? (seleciona a loja mais próxima)
              </p>
              <div className="flex gap-2">
                <input
                  value={cepInput}
                  onChange={(e) => setCepInput(e.target.value)}
                  placeholder="Ex: 55540-000 ou 55293-000"
                  className="flex-1 min-w-0 rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs focus:border-[var(--color-primaria)] focus:outline-none"
                />
                <Button tamanho="sm" onClick={detectarFilialPorCepOuCidade}>
                  Verificar
                </Button>
              </div>
              <p className="text-[11px] text-slate-500 mt-1.5">
                Teste: <code className="bg-slate-100 px-1 rounded">55540-000</code> (Ribeirão) ou{' '}
                <code className="bg-slate-100 px-1 rounded">55293-000</code> (Garanhuns). Horário
                hoje: <strong>{horario.horarioHoje}</strong>.
              </p>
            </Card>

            {/* Categorias */}
            <div>
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">
                Categorias
              </h3>
              <div className="flex flex-wrap gap-1.5">
                {CATEGORIAS_INICIO.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => {
                      setCategoriaAtiva(cat);
                      setAba('busca');
                    }}
                    className="px-3 py-1.5 rounded-full bg-white border border-slate-200 text-xs font-semibold text-slate-700 hover:border-[var(--color-primaria)] hover:text-[var(--color-primaria)] transition cursor-pointer"
                  >
                    {cat}
                  </button>
                ))}
              </div>
            </div>

            {/* Ofertas do dia (RDC 44: sem tarjados) */}
            <div>
              <div className="flex items-center justify-between mb-2">
                <h3 className="text-sm font-bold text-slate-800">
                  Ofertas em {filialCliente.cidade}
                </h3>
                <button
                  type="button"
                  onClick={() => {
                    setCategoriaAtiva('Todas');
                    setAba('busca');
                  }}
                  className="text-xs font-semibold text-[var(--color-primaria)] cursor-pointer"
                >
                  Ver tudo →
                </button>
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                {ofertasDia.map((item) => {
                  const qtd = qtdNoCarrinho(item.id);
                  return (
                    <Card key={item.id} className="p-2.5 flex flex-col justify-between">
                      <div>
                        <span className="inline-block text-[10px] font-bold px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700 mb-1">
                          Oferta
                        </span>
                        <p className="text-xs font-bold text-slate-800 line-clamp-2">{item.nome}</p>
                        <p className="text-[11px] text-slate-500">{item.marca}</p>
                      </div>
                      <div className="mt-2.5">
                        <p className="text-[11px] text-slate-400 line-through">
                          {formatarReal(item.preco)}
                        </p>
                        <p className="text-sm font-bold text-[var(--color-primaria)]">
                          {formatarReal(item.preco_promo ?? item.preco)}
                        </p>
                        {qtd === 0 ? (
                          <Button
                            tamanho="sm"
                            className="w-full mt-2"
                            onClick={() => handleAdicionar(item.id)}
                          >
                            + Sacola
                          </Button>
                        ) : (
                          <div className="flex items-center justify-between mt-2 bg-blue-50 rounded-lg p-1">
                            <button
                              type="button"
                              onClick={() => alterarQtdCarrinho(item.id, -1)}
                              className="w-6 h-6 rounded bg-white text-sm font-bold text-[var(--color-primaria)] cursor-pointer"
                            >
                              -
                            </button>
                            <span className="text-xs font-bold">{qtd}</span>
                            <button
                              type="button"
                              onClick={() => handleAdicionar(item.id)}
                              className="w-6 h-6 rounded bg-white text-sm font-bold text-[var(--color-primaria)] cursor-pointer"
                            >
                              +
                            </button>
                          </div>
                        )}
                      </div>
                    </Card>
                  );
                })}
              </div>
            </div>

            {/* Zonas de entrega */}
            <Card className="p-3 bg-white">
              <h3 className="text-xs font-bold text-slate-700 mb-2">
                Bairros atendidos — {filialCliente.cidade}
              </h3>
              <div className="grid grid-cols-2 gap-1.5 text-[11px]">
                {zonasDaFilial.map((z) => (
                  <div
                    key={z.id}
                    className="rounded-lg bg-slate-50 px-2.5 py-1.5 border border-slate-100"
                  >
                    <p className="font-bold text-slate-800">{z.bairro}</p>
                    <p className="text-slate-500">
                      Frete {formatarReal(z.taxa)} • ~{z.prazo_min} min
                    </p>
                  </div>
                ))}
              </div>
            </Card>
          </>
        )}

        {aba === 'busca' && (
          <>
            <div className="space-y-2">
              <input
                value={busca}
                onChange={(e) => setBusca(e.target.value)}
                placeholder="Buscar medicamento, marca ou EAN..."
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs focus:border-[var(--color-primaria)] focus:outline-none"
              />
              <div className="flex gap-1.5 overflow-x-auto pb-1">
                {['Todas', ...CATEGORIAS_INICIO].map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setCategoriaAtiva(cat)}
                    className={`px-2.5 py-1 rounded-full text-[11px] font-semibold whitespace-nowrap cursor-pointer ${
                      categoriaAtiva === cat
                        ? 'bg-[var(--color-primaria)] text-white'
                        : 'bg-white border border-slate-200 text-slate-600'
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>
              <p className="text-[11px] text-slate-500">
                Mostrando {catalogoFiltrado.length} itens com estoque ≥ 2 em {filialCliente.cidade}.
                Controlados ocultos e antimicrobianos restritos à loja física.
              </p>
            </div>

            <div className="space-y-2">
              {catalogoFiltrado.map((item) => {
                const qtd = qtdNoCarrinho(item.id);
                const somenteLoja =
                  !item.vendavel_app || item.tipo_regulatorio === 'antimicrobiano';
                const precoFinal =
                  !item.exige_receita && item.preco_promo !== null ? item.preco_promo : item.preco;

                return (
                  <Card key={item.id} className="p-3 flex items-center justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1 mb-1">
                        <Badge
                          variante={
                            item.tipo_regulatorio === 'antimicrobiano'
                              ? 'alerta'
                              : item.exige_receita
                                ? 'primaria'
                                : 'neutro'
                          }
                        >
                          {LABELS_TIPO_REGULATORIO[item.tipo_regulatorio]}
                        </Badge>
                        {item.exige_receita && (
                          <span className="text-[10px] font-semibold text-blue-700 bg-blue-50 px-1.5 py-0.5 rounded">
                            Exige receita
                          </span>
                        )}
                      </div>
                      <p className="text-xs font-bold text-slate-900">{item.nome}</p>
                      <p className="text-[11px] text-slate-500">
                        {item.marca} • Estoque: {item.qtd} un
                      </p>
                      {somenteLoja && (
                        <p className="text-[11px] font-semibold text-orange-700 mt-1">
                          Disponível apenas na loja física (SNGPC/RDC)
                        </p>
                      )}
                    </div>

                    <div className="text-right shrink-0">
                      {!item.exige_receita && item.preco_promo !== null && (
                        <p className="text-[11px] text-slate-400 line-through">
                          {formatarReal(item.preco)}
                        </p>
                      )}
                      <p className="text-sm font-bold text-[var(--color-primaria)]">
                        {formatarReal(precoFinal)}
                      </p>
                      {somenteLoja ? (
                        <Button
                          tamanho="sm"
                          variante="secundaria"
                          disabled
                          className="mt-1.5 text-[11px]"
                        >
                          Só na loja
                        </Button>
                      ) : qtd === 0 ? (
                        <Button
                          tamanho="sm"
                          className="mt-1.5"
                          onClick={() => handleAdicionar(item.id)}
                        >
                          + Adicionar
                        </Button>
                      ) : (
                        <div className="flex items-center gap-1.5 mt-1.5 bg-blue-50 rounded-lg p-1 justify-end">
                          <button
                            type="button"
                            onClick={() => alterarQtdCarrinho(item.id, -1)}
                            className="w-6 h-6 rounded bg-white text-xs font-bold text-[var(--color-primaria)] cursor-pointer"
                          >
                            -
                          </button>
                          <span className="text-xs font-bold px-1">{qtd}</span>
                          <button
                            type="button"
                            onClick={() => handleAdicionar(item.id)}
                            className="w-6 h-6 rounded bg-white text-xs font-bold text-[var(--color-primaria)] cursor-pointer"
                          >
                            +
                          </button>
                        </div>
                      )}
                    </div>
                  </Card>
                );
              })}
            </div>
          </>
        )}

        {aba === 'sacola' && (
          <form onSubmit={handleFinalizarPedido} className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-800">
                Sua Sacola — {filialCliente.cidade}
              </h3>
              {itensSacolaDetalhados.length > 0 && (
                <button
                  type="button"
                  onClick={() => setAba('busca')}
                  className="text-xs font-semibold text-[var(--color-primaria)] cursor-pointer"
                >
                  + Mais itens
                </button>
              )}
            </div>

            {itensSacolaDetalhados.length === 0 ? (
              <Card className="p-5 text-center space-y-2">
                <p className="text-sm font-semibold text-slate-700">Sua sacola está vazia</p>
                <p className="text-xs text-slate-500">
                  Adicione itens como Dipirona, Fralda Pampers ou Losartana (para testar fluxo com
                  receita).
                </p>
                <Button type="button" tamanho="sm" onClick={() => setAba('busca')}>
                  Explorar catálogo
                </Button>
              </Card>
            ) : (
              <>
                <Card className="p-3 space-y-2.5">
                  {itensSacolaDetalhados.map(({ cart, prod }) => {
                    const unit =
                      !prod.exige_receita && prod.preco_promo !== null
                        ? prod.preco_promo
                        : prod.preco;
                    return (
                      <div
                        key={prod.id}
                        className="flex items-center justify-between gap-2 pb-2 border-b border-slate-100 last:border-b-0 last:pb-0"
                      >
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-slate-800 truncate">{prod.nome}</p>
                          <p className="text-[11px] text-slate-500">
                            {formatarReal(unit)} cada {prod.exige_receita ? '• Exige receita' : ''}
                          </p>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => alterarQtdCarrinho(prod.id, -1)}
                            className="w-6 h-6 rounded border border-slate-200 text-xs font-bold cursor-pointer"
                          >
                            -
                          </button>
                          <span className="text-xs font-bold w-4 text-center">{cart.qtd}</span>
                          <button
                            type="button"
                            onClick={() => handleAdicionar(prod.id)}
                            className="w-6 h-6 rounded border border-slate-200 text-xs font-bold cursor-pointer"
                          >
                            +
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </Card>

                {/* Entrega vs Retirada */}
                <Card className="p-3 space-y-2.5">
                  <p className="text-xs font-bold text-slate-700">Como deseja receber?</p>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setTipoEntrega('entrega')}
                      className={`py-2 px-2.5 rounded-xl border text-xs font-bold cursor-pointer ${
                        tipoEntrega === 'entrega'
                          ? 'border-[var(--color-primaria)] bg-blue-50 text-[var(--color-primaria)]'
                          : 'border-slate-200 text-slate-600'
                      }`}
                    >
                      🛵 Entrega no endereço
                    </button>
                    <button
                      type="button"
                      onClick={() => setTipoEntrega('retirada')}
                      className={`py-2 px-2.5 rounded-xl border text-xs font-bold cursor-pointer ${
                        tipoEntrega === 'retirada'
                          ? 'border-[var(--color-primaria)] bg-blue-50 text-[var(--color-primaria)]'
                          : 'border-slate-200 text-slate-600'
                      }`}
                    >
                      🏪 Retirar na loja
                    </button>
                  </div>

                  {tipoEntrega === 'entrega' && (
                    <div className="space-y-1.5">
                      <label className="text-[11px] font-semibold text-slate-600 block">
                        Endereço de entrega
                      </label>
                      <select
                        value={enderecoSelecionado?.id ?? ''}
                        onChange={(e) => setEnderecoId(e.target.value)}
                        className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs bg-white"
                      >
                        {state.cliente.enderecos.map((e) => (
                          <option key={e.id} value={e.id}>
                            {e.logradouro}, {e.numero} — {e.bairro} ({e.cidade})
                          </option>
                        ))}
                      </select>
                      {zonaDoEndereco ? (
                        <p className="text-[11px] text-emerald-700 font-semibold">
                          ✓ Zona {zonaDoEndereco.bairro}: taxa {formatarReal(zonaDoEndereco.taxa)} •
                          ~{zonaDoEndereco.prazo_min} min (mín.{' '}
                          {formatarReal(zonaDoEndereco.pedido_minimo)})
                        </p>
                      ) : (
                        <p className="text-[11px] text-orange-700 font-semibold">
                          ⚠ Esse endereço é de outra cidade/bairro. Selecione o endereço desta
                          filial ou mude para Retirada.
                        </p>
                      )}
                    </div>
                  )}
                </Card>

                {/* Pagamento */}
                <Card className="p-3 space-y-2">
                  <p className="text-xs font-bold text-slate-700">Forma de pagamento</p>
                  <div className="grid grid-cols-3 gap-1.5">
                    {(
                      [
                        ['pix', 'Pix'],
                        ['cartao_entrega', 'Cartão entrega'],
                        ['dinheiro', 'Dinheiro'],
                      ] as const
                    ).map(([id, label]) => (
                      <button
                        key={id}
                        type="button"
                        onClick={() => setFormaPagamento(id)}
                        className={`py-2 px-1.5 rounded-lg border text-[11px] font-bold cursor-pointer ${
                          formaPagamento === id
                            ? 'border-[var(--color-primaria)] bg-blue-50 text-[var(--color-primaria)]'
                            : 'border-slate-200 text-slate-600'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                  {formaPagamento === 'dinheiro' && (
                    <Input
                      label="Troco para quanto? (R$)"
                      value={trocoPara}
                      onChange={(e) => setTrocoPara(e.target.value)}
                      placeholder="Ex: 100"
                    />
                  )}
                  <Input
                    label="Observação para a farmácia"
                    value={observacao}
                    onChange={(e) => setObservacao(e.target.value)}
                    placeholder="Ex: Entregar na portaria..."
                  />
                </Card>

                {erroCheckout && (
                  <div className="rounded-xl bg-red-50 border border-red-200 p-2.5 text-xs font-semibold text-red-700">
                    {erroCheckout}
                  </div>
                )}

                <Card className="p-3 bg-white space-y-2">
                  <div className="flex justify-between text-xs text-slate-600">
                    <span>Subtotal</span>
                    <span>{formatarReal(subtotalSacola)}</span>
                  </div>
                  <div className="flex justify-between text-xs text-slate-600">
                    <span>Frete</span>
                    <span>{tipoEntrega === 'retirada' ? 'Grátis' : formatarReal(freteAtual)}</span>
                  </div>
                  <div className="flex justify-between text-sm font-bold text-slate-900 pt-1.5 border-t border-slate-100">
                    <span>Total</span>
                    <span className="text-[var(--color-primaria)]">
                      {formatarReal(totalSacola)}
                    </span>
                  </div>
                  <Button type="submit" className="w-full">
                    Confirmar Pedido
                  </Button>
                </Card>
              </>
            )}
          </form>
        )}

        {aba === 'pedidos' && (
          <div className="space-y-3">
            <h3 className="text-sm font-bold text-slate-800">
              Meus Pedidos ({pedidosCliente.length})
            </h3>
            {pedidosCliente.map((ped) => {
              const filialPedido =
                state.filiais.find((f) => f.id === ped.filial_id) ?? filialCliente;
              const exigeReceita = ped.itens.some((i) => i.exige_receita);
              const podeEnviarReceita =
                exigeReceita && (!ped.receita || ped.receita.status === 'ajuste_solicitado');
              const podeCancelar =
                ped.status === 'criado' ||
                ped.status === 'aguardando_pagamento' ||
                ped.status === 'aguardando_receita' ||
                ped.status === 'confirmado';

              return (
                <Card key={ped.id} className="p-3 space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-xs font-bold text-slate-900">
                        Pedido #{ped.numero} • {filialPedido.cidade}
                      </p>
                      <p className="text-[11px] text-slate-500">
                        {ped.tipo_entrega === 'entrega' ? '🛵 Entrega' : '🏪 Retirada na loja'} •{' '}
                        {formatarReal(ped.total)}
                      </p>
                    </div>
                    <Badge variante={badgeStatusPedido(ped.status)}>
                      {LABELS_STATUS_PEDIDO[ped.status]}
                    </Badge>
                  </div>

                  {/* Itens */}
                  <ul className="text-[11px] text-slate-700 bg-slate-50 rounded-lg p-2 space-y-1">
                    {ped.itens.map((it) => (
                      <li key={it.id} className="flex justify-between gap-2">
                        <span>
                          {it.qtd}x {it.nome_snapshot}
                          {it.exige_receita ? ' 📋' : ''}
                        </span>
                        <span className="font-semibold">
                          {formatarReal(it.preco_unit * it.qtd)}
                        </span>
                      </li>
                    ))}
                  </ul>

                  {/* Bloco Pix Copia-e-Cola + Simulação 1 clique */}
                  {ped.forma_pagamento === 'pix' &&
                    ped.pagamento.status === 'pendente' &&
                    ped.status !== 'cancelado' && (
                      <div className="rounded-xl bg-blue-50 border border-blue-200 p-2.5 space-y-2">
                        <p className="text-xs font-bold text-blue-900">
                          Aguardando pagamento via Pix
                        </p>
                        <code className="block text-[10px] break-all bg-white p-1.5 rounded border border-blue-100 text-slate-600">
                          {ped.pagamento.pix_copia_cola}
                        </code>
                        <div className="flex flex-wrap gap-1.5">
                          <Button
                            tamanho="sm"
                            variante="secundaria"
                            onClick={() =>
                              handleCopiarPix(ped.id, ped.pagamento.pix_copia_cola ?? '')
                            }
                          >
                            {copiadoPixId === ped.id ? '✓ Copiado!' : 'Copiar Pix'}
                          </Button>
                          <Button tamanho="sm" onClick={() => simularPagamentoPix(ped.id)}>
                            ⚡ Simular Pix pago
                          </Button>
                        </div>
                      </div>
                    )}

                  {/* Bloco Receita */}
                  {exigeReceita && (
                    <div className="rounded-xl bg-amber-50 border border-amber-200 p-2.5 space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-xs font-bold text-amber-900">Receita médica</p>
                        {ped.receita && (
                          <Badge
                            variante={
                              ped.receita.status === 'aprovada'
                                ? 'sucesso'
                                : ped.receita.status === 'rejeitada'
                                  ? 'neutro'
                                  : 'alerta'
                            }
                          >
                            {ped.receita.status === 'pendente'
                              ? 'Aguardando farmacêutico'
                              : ped.receita.status === 'aprovada'
                                ? 'Aprovada'
                                : ped.receita.status === 'ajuste_solicitado'
                                  ? 'Ajuste solicitado'
                                  : 'Rejeitada'}
                          </Badge>
                        )}
                      </div>
                      {ped.receita?.motivo_rejeicao && (
                        <p className="text-[11px] font-semibold text-red-700">
                          Motivo: {ped.receita.motivo_rejeicao}
                        </p>
                      )}
                      {podeEnviarReceita && (
                        <div className="flex flex-wrap gap-1.5 items-center">
                          <label className="inline-flex items-center px-2.5 py-1.5 rounded-lg bg-white border border-amber-300 text-[11px] font-bold text-amber-900 cursor-pointer hover:bg-amber-100">
                            📷 Enviar foto/PDF
                            <input
                              type="file"
                              accept="image/*,.pdf"
                              onChange={(e) => handleUploadReceita(ped.id, e)}
                              className="hidden"
                            />
                          </label>
                          <Button
                            tamanho="sm"
                            variante="secundaria"
                            onClick={() =>
                              enviarReceita(ped.id, RECEITA_EXEMPLO_DATA_URL, 'receita-exemplo.svg')
                            }
                          >
                            📄 Usar receita exemplo
                          </Button>
                        </div>
                      )}
                    </div>
                  )}

                  <div className="flex flex-wrap gap-2 pt-1">
                    <a
                      href={textoWhatsApp(
                        filialPedido.whatsapp,
                        `Olá! Gostaria de falar sobre o pedido #${ped.numero} na ${filialPedido.nome}.`,
                      )}
                      target="_blank"
                      rel="noreferrer"
                      className="text-[11px] font-bold text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-lg hover:bg-emerald-100"
                    >
                      💬 WhatsApp da loja
                    </a>
                    {podeCancelar && (
                      <button
                        type="button"
                        onClick={() => cancelarPedidoCliente(ped.id)}
                        className="text-[11px] font-semibold text-red-600 hover:underline cursor-pointer"
                      >
                        Cancelar pedido
                      </button>
                    )}
                  </div>
                </Card>
              );
            })}
          </div>
        )}

        {aba === 'perfil' && (
          <div className="space-y-3">
            <Card className="p-3 space-y-2.5">
              <h3 className="text-sm font-bold text-slate-800">Meus Dados (LGPD)</h3>
              <Input
                label="Nome completo"
                value={state.cliente.nome}
                onChange={(e) => atualizarCliente({ nome: e.target.value })}
              />
              <Input
                label="WhatsApp / Telefone"
                value={state.cliente.telefone}
                onChange={(e) => atualizarCliente({ telefone: e.target.value })}
              />
              <label className="flex items-center gap-2 text-xs text-slate-700 pt-1">
                <input
                  type="checkbox"
                  checked={state.cliente.lgpd_aceito}
                  onChange={(e) => atualizarCliente({ lgpd_aceito: e.target.checked })}
                />
                Consentimento LGPD para processamento de pedidos e receitas
              </label>
              <div className="flex items-center gap-2">
                <Button
                  tamanho="sm"
                  onClick={() => {
                    setSalvoPerfil(true);
                    window.setTimeout(() => setSalvoPerfil(false), 2000);
                  }}
                >
                  Salvar perfil
                </Button>
                {salvoPerfil && (
                  <span className="text-xs font-semibold text-emerald-700">
                    ✓ Salvo no navegador
                  </span>
                )}
              </div>
            </Card>

            <Card className="p-3 space-y-2.5">
              <h3 className="text-sm font-bold text-slate-800">Endereços Salvos</h3>
              <div className="space-y-1.5">
                {state.cliente.enderecos.map((e) => (
                  <div
                    key={e.id}
                    className="flex items-center justify-between gap-2 rounded-lg bg-slate-50 p-2 text-xs"
                  >
                    <div>
                      <p className="font-bold text-slate-800">
                        {e.logradouro}, {e.numero}
                      </p>
                      <p className="text-[11px] text-slate-500">
                        {e.bairro} • {e.cidade} • CEP {formatarCep(e.cep)}
                      </p>
                    </div>
                    {state.cliente.enderecos.length > 1 && (
                      <button
                        type="button"
                        onClick={() => removerEndereco(e.id)}
                        className="text-[11px] text-red-600 font-semibold cursor-pointer"
                      >
                        Remover
                      </button>
                    )}
                  </div>
                ))}
              </div>

              <form
                onSubmit={handleAdicionarEndereco}
                className="pt-2 border-t border-slate-100 space-y-2"
              >
                <p className="text-xs font-bold text-slate-700">
                  Adicionar endereço em {filialCliente.cidade}
                </p>
                <div className="grid grid-cols-2 gap-2">
                  <Input
                    label="CEP"
                    value={novoCep}
                    onChange={(e) => setNovoCep(e.target.value)}
                    placeholder="55540000"
                  />
                  <Input
                    label="Bairro"
                    value={novoBairro}
                    onChange={(e) => setNovoBairro(e.target.value)}
                    placeholder="Centro"
                  />
                </div>
                <div className="grid grid-cols-3 gap-2">
                  <div className="col-span-2">
                    <Input
                      label="Rua / Avenida"
                      value={novoLogradouro}
                      onChange={(e) => setNovoLogradouro(e.target.value)}
                      placeholder="Av. Principal"
                    />
                  </div>
                  <Input
                    label="Nº"
                    value={novoNumero}
                    onChange={(e) => setNovoNumero(e.target.value)}
                    placeholder="45"
                  />
                </div>
                <Button type="submit" tamanho="sm" variante="secundaria">
                  + Salvar endereço
                </Button>
              </form>
            </Card>
          </div>
        )}

        {/* Rodapé institucional obrigatório RDC 44 / ANVISA */}
        <footer className="rounded-xl bg-slate-100 border border-slate-200 p-3 text-[11px] text-slate-600 space-y-1">
          <p className="font-bold text-slate-800">{filialCliente.nome}</p>
          <p>
            CNPJ: {filialCliente.cnpj} • AFE/ANVISA: {filialCliente.afe}
          </p>
          <p>
            Resp. Técnico(a): {filialCliente.farmaceutico_nome} • {filialCliente.crf}
          </p>
          <p>
            {filialCliente.endereco} — {filialCliente.cidade}
          </p>
          <p className="text-[10px] text-slate-500 pt-1">
            Medicamentos sob prescrição só são dispensados após avaliação farmacêutica e
            apresentação da receita.
          </p>
        </footer>
      </div>

      {/* Barra inferior do app cliente */}
      <nav className="bg-white border-t border-slate-200 grid grid-cols-5 shrink-0">
        {(
          [
            ['inicio', '🏠', 'Início'],
            ['busca', '🔍', 'Busca'],
            ['sacola', '🛍️', `Sacola${qtdSacola > 0 ? ` (${qtdSacola})` : ''}`],
            ['pedidos', '📦', `Pedidos (${pedidosCliente.length})`],
            ['perfil', '👤', 'Perfil'],
          ] as const
        ).map(([id, icone, label]) => {
          const ativa = aba === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => setAba(id)}
              className={`py-2 px-1 flex flex-col items-center justify-center gap-0.5 text-[10px] font-bold transition cursor-pointer ${
                ativa
                  ? 'text-[var(--color-primaria)] bg-blue-50/70'
                  : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              <span className="text-sm leading-none">{icone}</span>
              <span className="truncate max-w-full">{label}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );
}
