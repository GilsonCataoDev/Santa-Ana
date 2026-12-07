import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { limparDigitos, type Enums, type MapeamentoA7Pharma } from '@santa-ana/shared';
import { tocarAlarmePedidoNovo } from '../lib/alarme.ts';
import { DemoContext, type CriarPedidoDemoInput, type ResultadoCsvDemo } from './demo-context.ts';
import {
  criarEstadoInicialDemo,
  gerarPixCopiaCola,
  type DemoCatalogoItem,
  type DemoCliente,
  type DemoEndereco,
  type DemoPedido,
  type DemoState,
  type DemoZona,
} from './seed-data.ts';

const STORAGE_KEY = 'santa-ana:demo-v1';

function gerarId(prefixo: string): string {
  return `${prefixo}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

function carregarEstadoSalvo(): DemoState {
  try {
    const bruto = window.localStorage.getItem(STORAGE_KEY);
    if (!bruto) return criarEstadoInicialDemo();
    const parsed = JSON.parse(bruto) as Partial<DemoState>;
    if (!parsed.filiais?.length || !parsed.produtos?.length || !parsed.cliente) {
      return criarEstadoInicialDemo();
    }
    const base = criarEstadoInicialDemo();
    return { ...base, ...parsed };
  } catch {
    return criarEstadoInicialDemo();
  }
}

function parseNumeroBR(valor: string | undefined): number | null {
  if (!valor) return null;
  const limpo = valor.trim().replace(/\s+/g, '');
  if (!limpo) return null;
  const normalizado =
    limpo.includes(',') && limpo.includes('.')
      ? limpo.replace(/\./g, '').replace(',', '.')
      : limpo.includes(',')
        ? limpo.replace(',', '.')
        : limpo;
  const num = Number(normalizado);
  return Number.isFinite(num) ? num : null;
}

function detectarDelimitador(cabecalho: string): string {
  const pontoVirgula = (cabecalho.match(/;/g) ?? []).length;
  const virgula = (cabecalho.match(/,/g) ?? []).length;
  return pontoVirgula >= virgula ? ';' : ',';
}

function normalizarTipoRegulatorio(valor: string | undefined): Enums<'tipo_regulatorio'> {
  const txt = (valor ?? '').trim().toLowerCase();
  if (txt.includes('controlado')) return 'controlado';
  if (txt.includes('antimicrob')) return 'antimicrobiano';
  if (txt.includes('vermelha') || txt.includes('receita')) return 'tarja_vermelha';
  if (txt === 'mip') return 'mip';
  return 'livre';
}

function nomeResponsavelPapel(papel: Enums<'papel_loja'>, nomeFilial: string): string {
  const cidadeCurta = nomeFilial.includes('Garanhuns') ? 'Garanhuns' : 'Ribeirão';
  if (papel === 'farmaceutico') {
    return cidadeCurta === 'Garanhuns'
      ? 'Dr. Marcos Vinícius (CRF-PE 00002)'
      : 'Dra. Ana Beatriz (CRF-PE 00001)';
  }
  if (papel === 'atendente') return `Atendente Balcão — ${cidadeCurta}`;
  if (papel === 'entregador') return `Entregador — ${cidadeCurta}`;
  return `Admin — ${cidadeCurta}`;
}

export function DemoProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<DemoState>(carregarEstadoSalvo);
  const [alertaNovoPedido, setAlertaNovoPedido] = useState<{
    numero: number;
    nomeFilial: string;
    hora: string;
  } | null>(null);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // ignora quota excedida no modo privado
    }
  }, [state]);

  const filialCliente = useMemo(
    () => state.filiais.find((f) => f.id === state.filialClienteId) ?? state.filiais[0],
    [state.filiais, state.filialClienteId],
  );

  const filialPainel = useMemo(
    () => state.filiais.find((f) => f.id === state.filialPainelId) ?? state.filiais[0],
    [state.filiais, state.filialPainelId],
  );

  const montarCatalogo = useCallback(
    (filialId: string, apenasPublico: boolean): DemoCatalogoItem[] => {
      const lista: DemoCatalogoItem[] = [];
      for (const est of state.estoques) {
        if (est.filial_id !== filialId) continue;
        const prod = state.produtos.find((p) => p.id === est.produto_id);
        if (!prod) continue;
        if (apenasPublico) {
          if (prod.tipo_regulatorio === 'controlado') continue;
          if (est.qtd < 2) continue;
        }
        const precoPromoSeguro = prod.exige_receita ? null : est.preco_promo;
        lista.push({
          ...prod,
          filial_id: filialId,
          qtd: est.qtd,
          preco: est.preco,
          preco_promo: precoPromoSeguro,
        });
      }
      return lista;
    },
    [state.estoques, state.produtos],
  );

  const catalogoCliente = useMemo(
    () => montarCatalogo(filialCliente.id, true),
    [montarCatalogo, filialCliente.id],
  );

  const catalogoPainel = useMemo(
    () => montarCatalogo(filialPainel.id, false),
    [montarCatalogo, filialPainel.id],
  );

  const pedidosCliente = useMemo(
    () => [...state.pedidos].sort((a, b) => b.numero - a.numero),
    [state.pedidos],
  );

  const pedidosPainel = useMemo(
    () =>
      state.pedidos
        .filter((p) => p.filial_id === filialPainel.id)
        .sort((a, b) => b.numero - a.numero),
    [state.pedidos, filialPainel.id],
  );

  const limparAlertaNovoPedido = useCallback(() => setAlertaNovoPedido(null), []);

  const resetarDemo = useCallback(() => {
    const novo = criarEstadoInicialDemo();
    setState(novo);
    setAlertaNovoPedido(null);
    try {
      window.localStorage.removeItem(STORAGE_KEY);
    } catch {
      // ignora
    }
  }, []);

  const selecionarFilialCliente = useCallback((filialId: string) => {
    setState((prev) => ({
      ...prev,
      filialClienteId: filialId,
      // Garante carrinho de filial única ao trocar de loja
      cart: prev.cart.filter((item) => item.filial_id === filialId),
    }));
  }, []);

  const selecionarFilialPainel = useCallback((filialId: string) => {
    setState((prev) => ({ ...prev, filialPainelId: filialId }));
  }, []);

  const definirPapelPainel = useCallback((papel: Enums<'papel_loja'>) => {
    setState((prev) => ({ ...prev, papelPainel: papel }));
  }, []);

  const alternarAlarme = useCallback(() => {
    setState((prev) => ({ ...prev, alarmeAtivo: !prev.alarmeAtivo }));
  }, []);

  const adicionarAoCarrinho = useCallback(
    (produtoId: string): string | null => {
      const item = catalogoCliente.find((p) => p.id === produtoId);
      if (!item) return 'Produto indisponível nesta filial (estoque mínimo de 2 unidades).';
      if (
        !item.vendavel_app ||
        item.tipo_regulatorio === 'antimicrobiano' ||
        item.tipo_regulatorio === 'controlado'
      ) {
        return 'Disponível apenas na loja física (regra sanitária ANVISA).';
      }

      let erro: string | null = null;
      setState((prev) => {
        const outroLoja = prev.cart.some((c) => c.filial_id !== filialCliente.id);
        const baseCart = outroLoja ? [] : [...prev.cart];
        const existente = baseCart.find((c) => c.produto_id === produtoId);
        if (existente) {
          if (existente.qtd + 1 > item.qtd) {
            erro = 'Quantidade máxima em estoque atingida.';
            return prev;
          }
          existente.qtd += 1;
        } else {
          baseCart.push({ produto_id: produtoId, filial_id: filialCliente.id, qtd: 1 });
        }
        return { ...prev, cart: baseCart };
      });
      return erro;
    },
    [catalogoCliente, filialCliente.id],
  );

  const alterarQtdCarrinho = useCallback((produtoId: string, delta: number) => {
    setState((prev) => {
      const next = prev.cart
        .map((c) => (c.produto_id === produtoId ? { ...c, qtd: c.qtd + delta } : c))
        .filter((c) => c.qtd > 0);
      return { ...prev, cart: next };
    });
  }, []);

  const limparCarrinho = useCallback(() => {
    setState((prev) => ({ ...prev, cart: [] }));
  }, []);

  const criarPedido = useCallback(
    (
      input: CriarPedidoDemoInput,
    ): { ok: true; pedido: DemoPedido } | { ok: false; erro: string } => {
      if (state.cart.length === 0) {
        return { ok: false, erro: 'Sua sacola está vazia.' };
      }

      const itensCatalogo = state.cart
        .map((c) => {
          const prod = catalogoCliente.find((p) => p.id === c.produto_id);
          return prod ? { cart: c, prod } : null;
        })
        .filter((x): x is NonNullable<typeof x> => x !== null);

      if (itensCatalogo.length === 0) {
        return { ok: false, erro: 'Nenhum item válido para a filial selecionada.' };
      }

      for (const { cart, prod } of itensCatalogo) {
        if (!prod.vendavel_app) {
          return { ok: false, erro: `${prod.nome} está disponível apenas na loja.` };
        }
        if (cart.qtd > prod.qtd) {
          return { ok: false, erro: `Estoque insuficiente para ${prod.nome}.` };
        }
      }

      let enderecoSnapshot: DemoPedido['endereco_snapshot'] = null;
      let frete = 0;

      if (input.tipoEntrega === 'entrega') {
        const end =
          state.cliente.enderecos.find((e) => e.id === input.enderecoId) ??
          state.cliente.enderecos[0];
        if (!end) {
          return { ok: false, erro: 'Cadastre ou selecione um endereço de entrega.' };
        }
        const zona = state.zonas.find(
          (z) =>
            z.filial_id === filialCliente.id &&
            z.bairro.trim().toLowerCase() === end.bairro.trim().toLowerCase(),
        );
        if (!zona) {
          return {
            ok: false,
            erro: `Bairro "${end.bairro}" fora das zonas atendidas por ${filialCliente.nome}. Escolha retirada na loja ou troque a filial/endereço.`,
          };
        }
        const subtotalTmp = itensCatalogo.reduce((acc, { cart, prod }) => {
          const unit =
            !prod.exige_receita && prod.preco_promo !== null ? prod.preco_promo : prod.preco;
          return acc + unit * cart.qtd;
        }, 0);
        if (subtotalTmp < zona.pedido_minimo) {
          return {
            ok: false,
            erro: `Pedido mínimo para ${zona.bairro} é R$ ${zona.pedido_minimo.toFixed(2).replace('.', ',')}.`,
          };
        }
        frete = zona.taxa;
        enderecoSnapshot = { ...end, prazo_min: zona.prazo_min };
      }

      let subtotal = 0;
      let desconto = 0;
      const itensPedido = itensCatalogo.map(({ cart, prod }) => {
        const promoValida =
          !prod.exige_receita && prod.preco_promo !== null ? prod.preco_promo : null;
        const unit = promoValida ?? prod.preco;
        subtotal += unit * cart.qtd;
        if (promoValida !== null && promoValida < prod.preco) {
          desconto += (prod.preco - promoValida) * cart.qtd;
        }
        return {
          id: gerarId('item'),
          produto_id: prod.id,
          ean: prod.ean,
          nome_snapshot: prod.nome,
          qtd: cart.qtd,
          preco_unit: Number(unit.toFixed(2)),
          exige_receita: prod.exige_receita,
        };
      });

      subtotal = Number(subtotal.toFixed(2));
      desconto = Number(desconto.toFixed(2));
      const total = Number((subtotal + frete).toFixed(2));
      const temReceita = itensPedido.some((i) => i.exige_receita);
      const numero = state.proximoNumeroPedido;
      const pedidoId = gerarId('ped');
      const agoraIso = new Date().toISOString();

      let statusInicial: Enums<'status_pedido'>;
      if (input.formaPagamento === 'pix') {
        statusInicial = 'aguardando_pagamento';
      } else if (temReceita) {
        statusInicial = 'aguardando_receita';
      } else {
        statusInicial = 'confirmado';
      }

      const pedido: DemoPedido = {
        id: pedidoId,
        numero,
        filial_id: filialCliente.id,
        cliente_id: state.cliente.id,
        cliente_nome: state.cliente.nome,
        cliente_telefone: state.cliente.telefone,
        tipo_entrega: input.tipoEntrega,
        endereco_snapshot: enderecoSnapshot,
        status: statusInicial,
        subtotal,
        frete,
        desconto,
        total,
        forma_pagamento: input.formaPagamento,
        troco_para: input.formaPagamento === 'dinheiro' ? (input.trocoPara ?? null) : null,
        observacao: input.observacao?.trim() ? input.observacao.trim() : null,
        itens: itensPedido,
        receita: null,
        pagamento: {
          id: gerarId('pag'),
          pedido_id: pedidoId,
          metodo: input.formaPagamento,
          status: 'pendente',
          pix_copia_cola: input.formaPagamento === 'pix' ? gerarPixCopiaCola(numero, total) : null,
          pix_expira_em:
            input.formaPagamento === 'pix'
              ? new Date(Date.now() + 30 * 60_000).toISOString()
              : null,
          pago_em: null,
        },
        conferencia_receita_entregador: false,
        criado_em: agoraIso,
      };

      setState((prev) => ({
        ...prev,
        proximoNumeroPedido: prev.proximoNumeroPedido + 1,
        cart: [],
        estoques: prev.estoques.map((est) => {
          if (est.filial_id !== filialCliente.id) return est;
          const comprado = itensPedido.find((i) => i.produto_id === est.produto_id);
          return comprado ? { ...est, qtd: Math.max(0, est.qtd - comprado.qtd) } : est;
        }),
        pedidos: [pedido, ...prev.pedidos],
        eventos: [
          {
            id: gerarId('ev'),
            pedido_id: pedidoId,
            autor: state.cliente.nome,
            papel: 'cliente',
            tipo: 'criado',
            descricao: `Pedido #${numero} criado (${input.formaPagamento.replace('_', ' ')}).`,
            criado_em: agoraIso,
          },
          ...prev.eventos,
        ],
      }));

      if (state.alarmeAtivo) {
        tocarAlarmePedidoNovo();
      }
      setAlertaNovoPedido({
        numero,
        nomeFilial: filialCliente.nome,
        hora: new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }),
      });

      return { ok: true, pedido };
    },
    [
      catalogoCliente,
      filialCliente,
      state.alarmeAtivo,
      state.cart,
      state.cliente,
      state.proximoNumeroPedido,
      state.zonas,
    ],
  );

  const simularPagamentoPix = useCallback((pedidoId: string) => {
    const agoraIso = new Date().toISOString();
    setState((prev) => {
      const alvo = prev.pedidos.find((p) => p.id === pedidoId);
      if (!alvo) return prev;
      const exigeReceita = alvo.itens.some((i) => i.exige_receita);
      const receitaAprovada = alvo.receita?.status === 'aprovada';
      const proximoStatus: Enums<'status_pedido'> =
        exigeReceita && !receitaAprovada ? 'aguardando_receita' : 'confirmado';

      return {
        ...prev,
        pedidos: prev.pedidos.map((p) =>
          p.id !== pedidoId
            ? p
            : {
                ...p,
                status: proximoStatus,
                pagamento: { ...p.pagamento, status: 'pago', pago_em: agoraIso },
              },
        ),
        eventos: [
          {
            id: gerarId('ev'),
            pedido_id: pedidoId,
            autor: 'Webhook Pix Simulado',
            papel: 'sistema',
            tipo: 'pagamento_confirmado',
            descricao: `Pix de R$ ${alvo.total.toFixed(2).replace('.', ',')} confirmado — status: ${proximoStatus}.`,
            criado_em: agoraIso,
          },
          ...prev.eventos,
        ],
      };
    });
  }, []);

  const enviarReceita = useCallback(
    (pedidoId: string, arquivoDataUrl: string, nomeArquivo: string) => {
      const agoraIso = new Date().toISOString();
      setState((prev) => ({
        ...prev,
        pedidos: prev.pedidos.map((p) =>
          p.id !== pedidoId
            ? p
            : {
                ...p,
                status:
                  p.status === 'aguardando_pagamento'
                    ? 'aguardando_pagamento'
                    : 'aguardando_receita',
                receita: {
                  id: p.receita?.id ?? gerarId('rec'),
                  pedido_id: pedidoId,
                  arquivo_data_url: arquivoDataUrl,
                  nome_arquivo: nomeArquivo,
                  status: 'pendente',
                  motivo_rejeicao: null,
                  validado_por: null,
                  validado_em: null,
                  enviada_em: agoraIso,
                },
              },
        ),
        eventos: [
          {
            id: gerarId('ev'),
            pedido_id: pedidoId,
            autor: prev.cliente.nome,
            papel: 'cliente',
            tipo: 'receita_enviada',
            descricao: `Receita "${nomeArquivo}" enviada para avaliação do farmacêutico.`,
            criado_em: agoraIso,
          },
          ...prev.eventos,
        ],
      }));
    },
    [],
  );

  const cancelarPedidoCliente = useCallback((pedidoId: string) => {
    const agoraIso = new Date().toISOString();
    setState((prev) => {
      const alvo = prev.pedidos.find((p) => p.id === pedidoId);
      if (!alvo) return prev;
      return {
        ...prev,
        pedidos: prev.pedidos.map((p) => (p.id === pedidoId ? { ...p, status: 'cancelado' } : p)),
        estoques: prev.estoques.map((est) => {
          if (est.filial_id !== alvo.filial_id) return est;
          const item = alvo.itens.find((i) => i.produto_id === est.produto_id);
          return item ? { ...est, qtd: est.qtd + item.qtd } : est;
        }),
        eventos: [
          {
            id: gerarId('ev'),
            pedido_id: pedidoId,
            autor: prev.cliente.nome,
            papel: 'cliente',
            tipo: 'cancelado',
            descricao: `Pedido #${alvo.numero} cancelado pelo cliente; estoque recomposto.`,
            criado_em: agoraIso,
          },
          ...prev.eventos,
        ],
      };
    });
  }, []);

  const registrarAcessoReceita = useCallback(
    (receitaId: string, pedidoNumero: number) => {
      const agoraIso = new Date().toISOString();
      const autor = nomeResponsavelPapel(state.papelPainel, filialPainel.nome);
      setState((prev) => ({
        ...prev,
        auditoriaReceitas: [
          {
            id: gerarId('aud'),
            receita_id: receitaId,
            pedido_numero: pedidoNumero,
            usuario_nome: autor,
            papel: prev.papelPainel,
            acao: 'Visualizou imagem da receita (URL assinada temporária 60s)',
            criado_em: agoraIso,
          },
          ...prev.auditoriaReceitas,
        ],
      }));
    },
    [filialPainel.nome, state.papelPainel],
  );

  const avaliarReceita = useCallback(
    (
      pedidoId: string,
      decisao: 'aprovada' | 'rejeitada' | 'ajuste_solicitado',
      motivo?: string,
    ): string | null => {
      if (state.papelPainel !== 'farmaceutico') {
        return 'Apenas o papel Farmacêutico pode validar ou rejeitar receitas (regra ANVISA / CRF).';
      }
      if (decisao !== 'aprovada' && !motivo?.trim()) {
        return 'Informe o motivo para rejeitar ou solicitar ajuste da receita.';
      }
      const agoraIso = new Date().toISOString();
      const responsavel = nomeResponsavelPapel('farmaceutico', filialPainel.nome);

      setState((prev) => {
        const alvo = prev.pedidos.find((p) => p.id === pedidoId);
        if (!alvo || !alvo.receita) return prev;
        const novoStatusPedido: Enums<'status_pedido'> =
          decisao === 'aprovada'
            ? alvo.forma_pagamento === 'pix' && alvo.pagamento.status !== 'pago'
              ? 'aguardando_pagamento'
              : 'confirmado'
            : decisao === 'rejeitada'
              ? 'cancelado'
              : 'aguardando_receita';

        return {
          ...prev,
          pedidos: prev.pedidos.map((p) =>
            p.id !== pedidoId || !p.receita
              ? p
              : {
                  ...p,
                  status: novoStatusPedido,
                  receita: {
                    ...p.receita,
                    status: decisao,
                    motivo_rejeicao: decisao === 'aprovada' ? null : (motivo?.trim() ?? null),
                    validado_por: responsavel,
                    validado_em: agoraIso,
                  },
                },
          ),
          auditoriaReceitas: [
            {
              id: gerarId('aud'),
              receita_id: alvo.receita.id,
              pedido_numero: alvo.numero,
              usuario_nome: responsavel,
              papel: 'farmaceutico',
              acao:
                decisao === 'aprovada'
                  ? 'Aprovou a receita médica'
                  : `${decisao === 'rejeitada' ? 'Rejeitou' : 'Solicitou ajuste na'} receita: ${motivo?.trim()}`,
              criado_em: agoraIso,
            },
            ...prev.auditoriaReceitas,
          ],
          eventos: [
            {
              id: gerarId('ev'),
              pedido_id: pedidoId,
              autor: responsavel,
              papel: 'farmaceutico',
              tipo: `receita_${decisao}`,
              descricao:
                decisao === 'aprovada'
                  ? `Receita aprovada pelo farmacêutico — pedido liberado (${novoStatusPedido}).`
                  : `Receita ${decisao === 'rejeitada' ? 'rejeitada' : 'com ajuste solicitado'}: ${motivo?.trim()}.`,
              criado_em: agoraIso,
            },
            ...prev.eventos,
          ],
        };
      });
      return null;
    },
    [filialPainel.nome, state.papelPainel],
  );

  const avancarStatusPedido = useCallback(
    (pedidoId: string, novoStatus: Enums<'status_pedido'>) => {
      const agoraIso = new Date().toISOString();
      const autor = nomeResponsavelPapel(state.papelPainel, filialPainel.nome);
      setState((prev) => ({
        ...prev,
        pedidos: prev.pedidos.map((p) => (p.id === pedidoId ? { ...p, status: novoStatus } : p)),
        eventos: [
          {
            id: gerarId('ev'),
            pedido_id: pedidoId,
            autor,
            papel: prev.papelPainel,
            tipo: 'status_alterado',
            descricao: `Status atualizado para ${novoStatus}.`,
            criado_em: agoraIso,
          },
          ...prev.eventos,
        ],
      }));
    },
    [filialPainel.nome, state.papelPainel],
  );

  const confirmarConferenciaReceitaEntrega = useCallback(
    (pedidoId: string) => {
      const agoraIso = new Date().toISOString();
      const autor = nomeResponsavelPapel(state.papelPainel, filialPainel.nome);
      setState((prev) => ({
        ...prev,
        pedidos: prev.pedidos.map((p) =>
          p.id === pedidoId ? { ...p, conferencia_receita_entregador: true } : p,
        ),
        eventos: [
          {
            id: gerarId('ev'),
            pedido_id: pedidoId,
            autor,
            papel: prev.papelPainel,
            tipo: 'conferencia_receita_fisica',
            descricao:
              'Entregador confirmou conferência e retenção da receita física no ato da entrega.',
            criado_em: agoraIso,
          },
          ...prev.eventos,
        ],
      }));
    },
    [filialPainel.nome, state.papelPainel],
  );

  const atualizarEstoque = useCallback(
    (
      produtoId: string,
      filialId: string,
      qtd: number,
      preco: number,
      precoPromo: number | null,
    ) => {
      setState((prev) => {
        const prod = prev.produtos.find((p) => p.id === produtoId);
        const promoSegura = prod?.exige_receita ? null : precoPromo;
        return {
          ...prev,
          estoques: prev.estoques.map((e) =>
            e.produto_id === produtoId && e.filial_id === filialId
              ? { ...e, qtd: Math.max(0, Math.floor(qtd)), preco, preco_promo: promoSegura }
              : e,
          ),
        };
      });
    },
    [],
  );

  const importarCsvA7Pharma = useCallback(
    (
      filialId: string,
      nomeArquivo: string,
      conteudoCsv: string,
      mapeamento: MapeamentoA7Pharma,
    ): ResultadoCsvDemo => {
      const linhas = conteudoCsv
        .split(/\r?\n/)
        .map((l) => l.trim())
        .filter(Boolean);
      if (linhas.length < 2) {
        return {
          totalLinhas: 0,
          atualizados: 0,
          inseridos: 0,
          ignorados: 0,
          detalhesPromoBloqueada: 0,
        };
      }

      const delim = detectarDelimitador(linhas[0]);
      const headers = linhas[0].split(delim).map((h) => h.trim().replace(/^"|"$/g, ''));
      const idx = (col: string | undefined) => (col ? headers.indexOf(col.trim()) : -1);

      const iEan = idx(mapeamento.ean);
      const iNome = idx(mapeamento.nome);
      const iMarca = idx(mapeamento.marca);
      const iCat = idx(mapeamento.categoria);
      const iQtd = idx(mapeamento.qtd);
      const iPreco = idx(mapeamento.preco);
      const iPromo = idx(mapeamento.preco_promo);
      const iReg = idx(mapeamento.tipo_regulatorio);

      const eansVistos = new Set<string>();
      let atualizados = 0;
      let inseridos = 0;
      let ignorados = 0;
      let detalhesPromoBloqueada = 0;

      setState((prev) => {
        const novosProdutos = [...prev.produtos];
        const novosEstoques = [...prev.estoques];

        for (let i = 1; i < linhas.length; i += 1) {
          const cols = linhas[i].split(delim).map((c) => c.trim().replace(/^"|"$/g, ''));
          const ean = limparDigitos(cols[iEan] ?? '');
          const nome = cols[iNome] ?? '';
          const preco = parseNumeroBR(cols[iPreco]);
          const qtd = parseNumeroBR(cols[iQtd]);

          if (
            !ean ||
            !nome ||
            preco === null ||
            preco <= 0 ||
            qtd === null ||
            eansVistos.has(ean)
          ) {
            ignorados += 1;
            continue;
          }
          eansVistos.add(ean);

          const tipoReg = normalizarTipoRegulatorio(cols[iReg]);
          const exigeReceita = tipoReg !== 'livre' && tipoReg !== 'mip';
          const vendavelApp = tipoReg !== 'antimicrobiano' && tipoReg !== 'controlado';
          const promoBruta = parseNumeroBR(cols[iPromo]);
          if (exigeReceita && promoBruta !== null) {
            detalhesPromoBloqueada += 1;
          }
          const precoPromo =
            !exigeReceita && promoBruta !== null && promoBruta < preco ? promoBruta : null;

          let prod = novosProdutos.find((p) => p.ean === ean);
          if (!prod) {
            prod = {
              id: gerarId('prod'),
              ean,
              nome,
              marca: cols[iMarca] || 'Diversos',
              categoria: cols[iCat] || 'Remédios sem receita',
              tipo_regulatorio: tipoReg,
              exige_receita: exigeReceita,
              vendavel_app: vendavelApp,
            };
            novosProdutos.push(prod);
            inseridos += 1;
          } else {
            atualizados += 1;
          }

          const estIdx = novosEstoques.findIndex(
            (e) => e.produto_id === prod.id && e.filial_id === filialId,
          );
          if (estIdx >= 0) {
            novosEstoques[estIdx] = {
              ...novosEstoques[estIdx],
              qtd: Math.max(0, Math.floor(qtd)),
              preco,
              preco_promo: precoPromo,
            };
          } else {
            novosEstoques.push({
              produto_id: prod.id,
              filial_id: filialId,
              qtd: Math.max(0, Math.floor(qtd)),
              preco,
              preco_promo: precoPromo,
            });
          }
        }

        return {
          ...prev,
          produtos: novosProdutos,
          estoques: novosEstoques,
          historicoCsv: [
            {
              id: gerarId('csv'),
              filial_id: filialId,
              arquivo: nomeArquivo,
              total_linhas: linhas.length - 1,
              atualizados,
              inseridos,
              ignorados,
              criado_em: new Date().toISOString(),
            },
            ...prev.historicoCsv,
          ],
        };
      });

      return {
        totalLinhas: linhas.length - 1,
        atualizados,
        inseridos,
        ignorados,
        detalhesPromoBloqueada,
      };
    },
    [],
  );

  const atualizarHorariosFilial = useCallback(
    (filialId: string, horarios: { seg_sab: string; dom: string }, whatsapp: string) => {
      setState((prev) => ({
        ...prev,
        filiais: prev.filiais.map((f) => (f.id === filialId ? { ...f, horarios, whatsapp } : f)),
      }));
    },
    [],
  );

  const adicionarZona = useCallback(
    (filialId: string, zona: Omit<DemoZona, 'id' | 'filial_id'>) => {
      setState((prev) => ({
        ...prev,
        zonas: [...prev.zonas, { id: gerarId('z'), filial_id: filialId, ...zona }],
      }));
    },
    [],
  );

  const removerZona = useCallback((zonaId: string) => {
    setState((prev) => ({
      ...prev,
      zonas: prev.zonas.filter((z) => z.id !== zonaId),
    }));
  }, []);

  const atualizarCliente = useCallback(
    (dados: Partial<Pick<DemoCliente, 'nome' | 'telefone' | 'cpf' | 'lgpd_aceito'>>) => {
      setState((prev) => ({
        ...prev,
        cliente: { ...prev.cliente, ...dados },
      }));
    },
    [],
  );

  const adicionarEndereco = useCallback((endereco: Omit<DemoEndereco, 'id'>): DemoEndereco => {
    const novo: DemoEndereco = { id: gerarId('end'), ...endereco };
    setState((prev) => ({
      ...prev,
      cliente: { ...prev.cliente, enderecos: [...prev.cliente.enderecos, novo] },
    }));
    return novo;
  }, []);

  const removerEndereco = useCallback((enderecoId: string) => {
    setState((prev) => ({
      ...prev,
      cliente: {
        ...prev.cliente,
        enderecos: prev.cliente.enderecos.filter((e) => e.id !== enderecoId),
      },
    }));
  }, []);

  return (
    <DemoContext.Provider
      value={{
        state,
        filialCliente,
        filialPainel,
        catalogoCliente,
        catalogoPainel,
        pedidosCliente,
        pedidosPainel,
        alertaNovoPedido,
        limparAlertaNovoPedido,
        resetarDemo,
        selecionarFilialCliente,
        selecionarFilialPainel,
        definirPapelPainel,
        alternarAlarme,
        adicionarAoCarrinho,
        alterarQtdCarrinho,
        limparCarrinho,
        criarPedido,
        simularPagamentoPix,
        enviarReceita,
        cancelarPedidoCliente,
        registrarAcessoReceita,
        avaliarReceita,
        avancarStatusPedido,
        confirmarConferenciaReceitaEntrega,
        atualizarEstoque,
        importarCsvA7Pharma,
        atualizarHorariosFilial,
        adicionarZona,
        removerZona,
        atualizarCliente,
        adicionarEndereco,
        removerEndereco,
      }}
    >
      {children}
    </DemoContext.Provider>
  );
}
