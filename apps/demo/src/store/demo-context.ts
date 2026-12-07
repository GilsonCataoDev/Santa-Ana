import { createContext, useContext } from 'react';
import type { Enums, MapeamentoA7Pharma } from '@santa-ana/shared';
import type {
  DemoCatalogoItem,
  DemoCliente,
  DemoEndereco,
  DemoFilial,
  DemoPedido,
  DemoState,
  DemoZona,
} from './seed-data.ts';

export interface CriarPedidoDemoInput {
  tipoEntrega: 'entrega' | 'retirada';
  enderecoId?: string;
  formaPagamento: 'pix' | 'cartao_entrega' | 'dinheiro';
  trocoPara?: number | null;
  observacao?: string;
}

export interface ResultadoCsvDemo {
  totalLinhas: number;
  atualizados: number;
  inseridos: number;
  ignorados: number;
  detalhesPromoBloqueada: number;
}

export interface DemoContextValue {
  state: DemoState;
  filialCliente: DemoFilial;
  filialPainel: DemoFilial;
  catalogoCliente: DemoCatalogoItem[];
  catalogoPainel: DemoCatalogoItem[];
  pedidosCliente: DemoPedido[];
  pedidosPainel: DemoPedido[];
  alertaNovoPedido: { numero: number; nomeFilial: string; hora: string } | null;
  limparAlertaNovoPedido: () => void;
  resetarDemo: () => void;
  selecionarFilialCliente: (filialId: string) => void;
  selecionarFilialPainel: (filialId: string) => void;
  definirPapelPainel: (papel: Enums<'papel_loja'>) => void;
  alternarAlarme: () => void;
  adicionarAoCarrinho: (produtoId: string) => string | null;
  alterarQtdCarrinho: (produtoId: string, delta: number) => void;
  limparCarrinho: () => void;
  criarPedido: (
    input: CriarPedidoDemoInput,
  ) => { ok: true; pedido: DemoPedido } | { ok: false; erro: string };
  simularPagamentoPix: (pedidoId: string) => void;
  enviarReceita: (pedidoId: string, arquivoDataUrl: string, nomeArquivo: string) => void;
  cancelarPedidoCliente: (pedidoId: string) => void;
  registrarAcessoReceita: (receitaId: string, pedidoNumero: number) => void;
  avaliarReceita: (
    pedidoId: string,
    decisao: 'aprovada' | 'rejeitada' | 'ajuste_solicitado',
    motivo?: string,
  ) => string | null;
  avancarStatusPedido: (pedidoId: string, novoStatus: Enums<'status_pedido'>) => void;
  confirmarConferenciaReceitaEntrega: (pedidoId: string) => void;
  atualizarEstoque: (
    produtoId: string,
    filialId: string,
    qtd: number,
    preco: number,
    precoPromo: number | null,
  ) => void;
  importarCsvA7Pharma: (
    filialId: string,
    nomeArquivo: string,
    conteudoCsv: string,
    mapeamento: MapeamentoA7Pharma,
  ) => ResultadoCsvDemo;
  atualizarHorariosFilial: (
    filialId: string,
    horarios: { seg_sab: string; dom: string },
    whatsapp: string,
  ) => void;
  adicionarZona: (filialId: string, zona: Omit<DemoZona, 'id' | 'filial_id'>) => void;
  removerZona: (zonaId: string) => void;
  atualizarCliente: (
    dados: Partial<Pick<DemoCliente, 'nome' | 'telefone' | 'cpf' | 'lgpd_aceito'>>,
  ) => void;
  adicionarEndereco: (endereco: Omit<DemoEndereco, 'id'>) => DemoEndereco;
  removerEndereco: (enderecoId: string) => void;
}

export const DemoContext = createContext<DemoContextValue | null>(null);

export function useDemo(): DemoContextValue {
  const ctx = useContext(DemoContext);
  if (!ctx) {
    throw new Error('useDemo precisa ser usado dentro de DemoProvider');
  }
  return ctx;
}
