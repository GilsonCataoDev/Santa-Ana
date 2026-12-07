import type { Enums } from '@santa-ana/shared';

export interface DemoFilial {
  id: string;
  nome: string;
  cnpj: string;
  afe: string;
  farmaceutico_nome: string;
  crf: string;
  endereco: string;
  cidade: string;
  lat: number;
  lng: number;
  horarios: { seg_sab: string; dom: string };
  whatsapp: string;
  cep_prefixo: string;
  ativa: boolean;
}

export interface DemoZona {
  id: string;
  filial_id: string;
  bairro: string;
  cidade: string;
  taxa: number;
  prazo_min: number;
  pedido_minimo: number;
}

export interface DemoProduto {
  id: string;
  ean: string;
  nome: string;
  marca: string;
  categoria: string;
  tipo_regulatorio: Enums<'tipo_regulatorio'>;
  exige_receita: boolean;
  vendavel_app: boolean;
}

export interface DemoEstoque {
  produto_id: string;
  filial_id: string;
  qtd: number;
  preco: number;
  preco_promo: number | null;
}

export interface DemoCatalogoItem extends DemoProduto {
  filial_id: string;
  qtd: number;
  preco: number;
  preco_promo: number | null;
}

export interface DemoEndereco {
  id: string;
  cep: string;
  logradouro: string;
  numero: string;
  complemento?: string;
  bairro: string;
  cidade: string;
  referencia?: string;
}

export interface DemoCliente {
  id: string;
  nome: string;
  telefone: string;
  cpf: string | null;
  lgpd_aceito: boolean;
  enderecos: DemoEndereco[];
}

export interface DemoItemPedido {
  id: string;
  produto_id: string;
  ean: string;
  nome_snapshot: string;
  qtd: number;
  preco_unit: number;
  exige_receita: boolean;
}

export interface DemoReceita {
  id: string;
  pedido_id: string;
  arquivo_data_url: string;
  nome_arquivo: string;
  status: Enums<'status_receita'>;
  motivo_rejeicao: string | null;
  validado_por: string | null;
  validado_em: string | null;
  enviada_em: string;
}

export interface DemoPagamento {
  id: string;
  pedido_id: string;
  metodo: 'pix' | 'cartao_entrega' | 'dinheiro';
  status: 'pendente' | 'pago' | 'expirado' | 'cancelado';
  pix_copia_cola: string | null;
  pix_expira_em: string | null;
  pago_em: string | null;
}

export interface DemoEvento {
  id: string;
  pedido_id: string;
  autor: string;
  papel: string;
  tipo: string;
  descricao: string;
  criado_em: string;
}

export interface DemoPedido {
  id: string;
  numero: number;
  filial_id: string;
  cliente_id: string;
  cliente_nome: string;
  cliente_telefone: string;
  tipo_entrega: 'entrega' | 'retirada';
  endereco_snapshot: (DemoEndereco & { prazo_min?: number }) | null;
  status: Enums<'status_pedido'>;
  subtotal: number;
  frete: number;
  desconto: number;
  total: number;
  forma_pagamento: 'pix' | 'cartao_entrega' | 'dinheiro';
  troco_para: number | null;
  observacao: string | null;
  itens: DemoItemPedido[];
  receita: DemoReceita | null;
  pagamento: DemoPagamento;
  conferencia_receita_entregador: boolean;
  criado_em: string;
}

export interface DemoHistoricoCsv {
  id: string;
  filial_id: string;
  arquivo: string;
  total_linhas: number;
  atualizados: number;
  inseridos: number;
  ignorados: number;
  criado_em: string;
}

export interface DemoAuditReceita {
  id: string;
  receita_id: string;
  pedido_numero: number;
  usuario_nome: string;
  papel: string;
  acao: string;
  criado_em: string;
}

export interface DemoCartItem {
  produto_id: string;
  filial_id: string;
  qtd: number;
}

export interface DemoState {
  filiais: DemoFilial[];
  zonas: DemoZona[];
  produtos: DemoProduto[];
  estoques: DemoEstoque[];
  cliente: DemoCliente;
  pedidos: DemoPedido[];
  eventos: DemoEvento[];
  auditoriaReceitas: DemoAuditReceita[];
  historicoCsv: DemoHistoricoCsv[];
  cart: DemoCartItem[];
  filialClienteId: string;
  filialPainelId: string;
  papelPainel: Enums<'papel_loja'>;
  alarmeAtivo: boolean;
  proximoNumeroPedido: number;
}

const SVG_RECEITA_EXEMPLO = `<svg xmlns="http://www.w3.org/2000/svg" width="520" height="360" viewBox="0 0 520 360">
  <rect width="520" height="360" rx="16" fill="#FFFFFF" stroke="#CBD5E1" stroke-width="2"/>
  <rect x="0" y="0" width="520" height="62" rx="16" fill="#1C4FA1"/>
  <rect x="0" y="42" width="520" height="20" fill="#1C4FA1"/>
  <text x="24" y="34" font-family="sans-serif" font-size="18" font-weight="700" fill="#FFFFFF">RECEITUÁRIO MÉDICO — EXEMPLO DEMO</text>
  <text x="24" y="52" font-family="sans-serif" font-size="11" fill="#DBEAFE">Unidade Básica de Saúde • Ribeirão - PE</text>
  <text x="24" y="96" font-family="sans-serif" font-size="13" font-weight="700" fill="#0F172A">Paciente: Maria Eduarda (EXEMPLO)</text>
  <text x="24" y="116" font-family="sans-serif" font-size="12" fill="#475569">Uso contínuo • Via oral</text>
  <line x1="24" y1="132" x2="496" y2="132" stroke="#E2E8F0" stroke-width="1.5"/>
  <text x="24" y="164" font-family="sans-serif" font-size="16" font-weight="700" fill="#1C4FA1">1. Losartana Potássica 50 mg ........ 1 caixa (30 comp.)</text>
  <text x="36" y="188" font-family="sans-serif" font-size="13" fill="#334155">Tomar 1 comprimido ao dia, pela manhã, conforme orientação.</text>
  <rect x="24" y="218" width="472" height="58" rx="10" fill="#EAF1FB" stroke="#93C5FD"/>
  <text x="38" y="242" font-family="sans-serif" font-size="12" font-weight="700" fill="#0F2D63">Carimbo e Assinatura Médica (Ilustrativo para Demo)</text>
  <text x="38" y="262" font-family="sans-serif" font-size="12" fill="#1E3A8A">Dr. João Pedro Almeida — CRM-PE 00000 (EXEMPLO)</text>
  <text x="24" y="328" font-family="sans-serif" font-size="11" fill="#64748B">Documento fictício apenas para testar a fila farmacêutica e conferência na entrega.</text>
</svg>`;

export const RECEITA_EXEMPLO_DATA_URL = `data:image/svg+xml;utf8,${encodeURIComponent(SVG_RECEITA_EXEMPLO)}`;

export const CSV_EXEMPLO_A7PHARMA = [
  'COD_BARRAS;DESCRICAO;LABORATORIO;GRUPO;ESTOQUE;PRECO_VENDA;PRECO_PROMO;TIPO_REGULATORIO',
  '7891000000011;Dipirona Monoidratada 500mg 10 comp;Medley;Remédios sem receita;32;11,90;8,50;mip',
  '7891000000134;Magnésio Dimalato 60 cápsulas;Sundown;Suplementos;14;59,90;49,90;livre',
  '7891000000189;Losartana Potássica 50mg 30 comp;Medley;Remédios com receita;22;18,90;15,90;tarja_vermelha',
  '7891000000257;Nebulizador Ultrassônico Portátil;G-Tech;Equipamentos;4;1.250,90;;livre',
  '7891000000134;Magnésio Dimalato (Duplicado teste EAN);Sundown;Suplementos;20;59,90;;livre',
].join('\n');

const FILIAIS_INICIAIS: DemoFilial[] = [
  {
    id: '11111111-1111-4111-8111-111111111101',
    nome: 'Farmácia Santa Ana - Ribeirão',
    cnpj: '00.000.000/0001-01 (EXEMPLO)',
    afe: 'AFE-EXEMPLO-0001',
    farmaceutico_nome: 'Dra. Ana Beatriz Silva (EXEMPLO)',
    crf: 'CRF-PE 00001 (EXEMPLO)',
    endereco: 'Av. Principal, 120 - Centro',
    cidade: 'Ribeirão - PE',
    lat: -8.5131,
    lng: -35.3775,
    horarios: { seg_sab: '07:00-21:00', dom: '08:00-14:00' },
    whatsapp: '5581999990001',
    cep_prefixo: '55540',
    ativa: true,
  },
  {
    id: '11111111-1111-4111-8111-111111111102',
    nome: 'Farmácia Santa Ana - Garanhuns',
    cnpj: '00.000.000/0002-02 (EXEMPLO)',
    afe: 'AFE-EXEMPLO-0002',
    farmaceutico_nome: 'Dr. Marcos Vinícius Costa (EXEMPLO)',
    crf: 'CRF-PE 00002 (EXEMPLO)',
    endereco: 'Av. Santo Antônio, 450 - Centro',
    cidade: 'Garanhuns - PE',
    lat: -8.8907,
    lng: -36.4966,
    horarios: { seg_sab: '07:00-22:00', dom: '08:00-18:00' },
    whatsapp: '5587999990002',
    cep_prefixo: '5529',
    ativa: true,
  },
];

const ZONAS_INICIAIS: DemoZona[] = [
  {
    id: 'z-01',
    filial_id: '11111111-1111-4111-8111-111111111101',
    bairro: 'Centro',
    cidade: 'Ribeirão - PE',
    taxa: 5.0,
    prazo_min: 25,
    pedido_minimo: 20.0,
  },
  {
    id: 'z-02',
    filial_id: '11111111-1111-4111-8111-111111111101',
    bairro: 'Vila Rica',
    cidade: 'Ribeirão - PE',
    taxa: 7.0,
    prazo_min: 35,
    pedido_minimo: 25.0,
  },
  {
    id: 'z-03',
    filial_id: '11111111-1111-4111-8111-111111111101',
    bairro: 'Bandeirantes',
    cidade: 'Ribeirão - PE',
    taxa: 7.5,
    prazo_min: 35,
    pedido_minimo: 25.0,
  },
  {
    id: 'z-04',
    filial_id: '11111111-1111-4111-8111-111111111101',
    bairro: 'Eldorado',
    cidade: 'Ribeirão - PE',
    taxa: 9.0,
    prazo_min: 45,
    pedido_minimo: 30.0,
  },
  {
    id: 'z-05',
    filial_id: '11111111-1111-4111-8111-111111111102',
    bairro: 'Santo Antônio',
    cidade: 'Garanhuns - PE',
    taxa: 5.0,
    prazo_min: 25,
    pedido_minimo: 20.0,
  },
  {
    id: 'z-06',
    filial_id: '11111111-1111-4111-8111-111111111102',
    bairro: 'Heliópolis',
    cidade: 'Garanhuns - PE',
    taxa: 6.5,
    prazo_min: 30,
    pedido_minimo: 25.0,
  },
  {
    id: 'z-07',
    filial_id: '11111111-1111-4111-8111-111111111102',
    bairro: 'Boa Vista',
    cidade: 'Garanhuns - PE',
    taxa: 7.5,
    prazo_min: 35,
    pedido_minimo: 25.0,
  },
  {
    id: 'z-08',
    filial_id: '11111111-1111-4111-8111-111111111102',
    bairro: 'Cohab I',
    cidade: 'Garanhuns - PE',
    taxa: 9.0,
    prazo_min: 45,
    pedido_minimo: 30.0,
  },
];

const PRODUTOS_INICIAIS: DemoProduto[] = [
  {
    id: '22222222-2222-4222-8222-222222222201',
    ean: '7891000000011',
    nome: 'Dipirona Monoidratada 500mg 10 comp',
    marca: 'Medley',
    categoria: 'Remédios sem receita',
    tipo_regulatorio: 'mip',
    exige_receita: false,
    vendavel_app: true,
  },
  {
    id: '22222222-2222-4222-8222-222222222202',
    ean: '7891000000028',
    nome: 'Paracetamol 750mg 20 comp',
    marca: 'Neo Química',
    categoria: 'Remédios sem receita',
    tipo_regulatorio: 'mip',
    exige_receita: false,
    vendavel_app: true,
  },
  {
    id: '22222222-2222-4222-8222-222222222203',
    ean: '7891000000035',
    nome: 'Ibuprofeno 400mg 10 cápsulas',
    marca: 'EMS',
    categoria: 'Remédios sem receita',
    tipo_regulatorio: 'mip',
    exige_receita: false,
    vendavel_app: true,
  },
  {
    id: '22222222-2222-4222-8222-222222222204',
    ean: '7891000000042',
    nome: 'Loratadina 10mg 12 comp',
    marca: 'Cimed',
    categoria: 'Remédios sem receita',
    tipo_regulatorio: 'mip',
    exige_receita: false,
    vendavel_app: true,
  },
  {
    id: '22222222-2222-4222-8222-222222222205',
    ean: '7891000000059',
    nome: 'Soro Fisiológico 0,9% 500ml',
    marca: 'Adv',
    categoria: 'Remédios sem receita',
    tipo_regulatorio: 'mip',
    exige_receita: false,
    vendavel_app: true,
  },
  {
    id: '22222222-2222-4222-8222-222222222206',
    ean: '7891000000066',
    nome: 'Fralda Pampers Confort Sec M 44un',
    marca: 'Pampers',
    categoria: 'Bebês',
    tipo_regulatorio: 'livre',
    exige_receita: false,
    vendavel_app: true,
  },
  {
    id: '22222222-2222-4222-8222-222222222207',
    ean: '7891000000073',
    nome: 'Pomada Bepantol Baby 60g',
    marca: 'Bayer',
    categoria: 'Bebês',
    tipo_regulatorio: 'livre',
    exige_receita: false,
    vendavel_app: true,
  },
  {
    id: '22222222-2222-4222-8222-222222222208',
    ean: '7891000000080',
    nome: 'Lenço Umedecido Huggies 48un',
    marca: 'Huggies',
    categoria: 'Bebês',
    tipo_regulatorio: 'livre',
    exige_receita: false,
    vendavel_app: true,
  },
  {
    id: '22222222-2222-4222-8222-222222222209',
    ean: '7891000000097',
    nome: 'Sabonete Líquido Johnson Cabeça aos Pés 400ml',
    marca: "Johnson's",
    categoria: 'Bebês',
    tipo_regulatorio: 'livre',
    exige_receita: false,
    vendavel_app: true,
  },
  {
    id: '22222222-2222-4222-8222-222222222210',
    ean: '7891000000103',
    nome: 'Vitamina C 1g Efervescente 10 comp',
    marca: 'Cewin',
    categoria: 'Suplementos',
    tipo_regulatorio: 'livre',
    exige_receita: false,
    vendavel_app: true,
  },
  {
    id: '22222222-2222-4222-8222-222222222211',
    ean: '7891000000110',
    nome: 'Vitamina D3 2000UI 30 cápsulas',
    marca: 'Addera',
    categoria: 'Suplementos',
    tipo_regulatorio: 'livre',
    exige_receita: false,
    vendavel_app: true,
  },
  {
    id: '22222222-2222-4222-8222-222222222212',
    ean: '7891000000127',
    nome: 'Polivitamínico Lavitan A-Z 60 comp',
    marca: 'Cimed',
    categoria: 'Suplementos',
    tipo_regulatorio: 'livre',
    exige_receita: false,
    vendavel_app: true,
  },
  {
    id: '22222222-2222-4222-8222-222222222213',
    ean: '7891000000134',
    nome: 'Magnésio Dimalato 60 cápsulas',
    marca: 'Sundown',
    categoria: 'Suplementos',
    tipo_regulatorio: 'livre',
    exige_receita: false,
    vendavel_app: true,
  },
  {
    id: '22222222-2222-4222-8222-222222222214',
    ean: '7891000000141',
    nome: 'Protetor Solar La Roche Anthelios FPS 60 50g',
    marca: 'La Roche-Posay',
    categoria: 'Perfumaria',
    tipo_regulatorio: 'livre',
    exige_receita: false,
    vendavel_app: true,
  },
  {
    id: '22222222-2222-4222-8222-222222222215',
    ean: '7891000000158',
    nome: 'Hidratante Corporal Cerave 200ml',
    marca: 'CeraVe',
    categoria: 'Perfumaria',
    tipo_regulatorio: 'livre',
    exige_receita: false,
    vendavel_app: true,
  },
  {
    id: '22222222-2222-4222-8222-222222222216',
    ean: '7891000000165',
    nome: 'Desodorante Rexona Clinical Aerosol 150ml',
    marca: 'Rexona',
    categoria: 'Perfumaria',
    tipo_regulatorio: 'livre',
    exige_receita: false,
    vendavel_app: true,
  },
  {
    id: '22222222-2222-4222-8222-222222222217',
    ean: '7891000000172',
    nome: 'Creme Dental Sensodyne Rápido Alívio 90g',
    marca: 'Sensodyne',
    categoria: 'Perfumaria',
    tipo_regulatorio: 'livre',
    exige_receita: false,
    vendavel_app: true,
  },
  {
    id: '22222222-2222-4222-8222-222222222218',
    ean: '7891000000189',
    nome: 'Losartana Potássica 50mg 30 comp',
    marca: 'Medley',
    categoria: 'Remédios com receita',
    tipo_regulatorio: 'tarja_vermelha',
    exige_receita: true,
    vendavel_app: true,
  },
  {
    id: '22222222-2222-4222-8222-222222222219',
    ean: '7891000000196',
    nome: 'Amoxicilina 500mg 21 cápsulas',
    marca: 'EMS',
    categoria: 'Remédios com receita',
    tipo_regulatorio: 'antimicrobiano',
    exige_receita: true,
    vendavel_app: false,
  },
  {
    id: '22222222-2222-4222-8222-222222222220',
    ean: '7891000000202',
    nome: 'Clonazepam 2mg 30 comp',
    marca: 'Medley',
    categoria: 'Controlados',
    tipo_regulatorio: 'controlado',
    exige_receita: true,
    vendavel_app: false,
  },
];

const ESTOQUES_INICIAIS: DemoEstoque[] = [
  // Ribeirão-PE
  {
    produto_id: '22222222-2222-4222-8222-222222222201',
    filial_id: '11111111-1111-4111-8111-111111111101',
    qtd: 25,
    preco: 11.9,
    preco_promo: 8.9,
  },
  {
    produto_id: '22222222-2222-4222-8222-222222222202',
    filial_id: '11111111-1111-4111-8111-111111111101',
    qtd: 18,
    preco: 16.5,
    preco_promo: null,
  },
  {
    produto_id: '22222222-2222-4222-8222-222222222203',
    filial_id: '11111111-1111-4111-8111-111111111101',
    qtd: 14,
    preco: 21.9,
    preco_promo: 17.9,
  },
  {
    produto_id: '22222222-2222-4222-8222-222222222204',
    filial_id: '11111111-1111-4111-8111-111111111101',
    qtd: 12,
    preco: 14.9,
    preco_promo: null,
  },
  {
    produto_id: '22222222-2222-4222-8222-222222222205',
    filial_id: '11111111-1111-4111-8111-111111111101',
    qtd: 30,
    preco: 8.5,
    preco_promo: null,
  },
  {
    produto_id: '22222222-2222-4222-8222-222222222206',
    filial_id: '11111111-1111-4111-8111-111111111101',
    qtd: 9,
    preco: 64.9,
    preco_promo: 57.9,
  },
  {
    produto_id: '22222222-2222-4222-8222-222222222207',
    filial_id: '11111111-1111-4111-8111-111111111101',
    qtd: 10,
    preco: 42.9,
    preco_promo: null,
  },
  {
    produto_id: '22222222-2222-4222-8222-222222222208',
    filial_id: '11111111-1111-4111-8111-111111111101',
    qtd: 20,
    preco: 15.9,
    preco_promo: 12.9,
  },
  {
    produto_id: '22222222-2222-4222-8222-222222222209',
    filial_id: '11111111-1111-4111-8111-111111111101',
    qtd: 11,
    preco: 31.9,
    preco_promo: null,
  },
  {
    produto_id: '22222222-2222-4222-8222-222222222210',
    filial_id: '11111111-1111-4111-8111-111111111101',
    qtd: 16,
    preco: 28.9,
    preco_promo: 24.5,
  },
  {
    produto_id: '22222222-2222-4222-8222-222222222211',
    filial_id: '11111111-1111-4111-8111-111111111101',
    qtd: 8,
    preco: 44.9,
    preco_promo: null,
  },
  {
    produto_id: '22222222-2222-4222-8222-222222222212',
    filial_id: '11111111-1111-4111-8111-111111111101',
    qtd: 15,
    preco: 34.9,
    preco_promo: 27.9,
  },
  {
    produto_id: '22222222-2222-4222-8222-222222222213',
    filial_id: '11111111-1111-4111-8111-111111111101',
    qtd: 1,
    preco: 59.9,
    preco_promo: null,
  },
  {
    produto_id: '22222222-2222-4222-8222-222222222214',
    filial_id: '11111111-1111-4111-8111-111111111101',
    qtd: 7,
    preco: 99.9,
    preco_promo: 84.9,
  },
  {
    produto_id: '22222222-2222-4222-8222-222222222215',
    filial_id: '11111111-1111-4111-8111-111111111101',
    qtd: 6,
    preco: 74.9,
    preco_promo: null,
  },
  {
    produto_id: '22222222-2222-4222-8222-222222222216',
    filial_id: '11111111-1111-4111-8111-111111111101',
    qtd: 19,
    preco: 26.9,
    preco_promo: 22.9,
  },
  {
    produto_id: '22222222-2222-4222-8222-222222222217',
    filial_id: '11111111-1111-4111-8111-111111111101',
    qtd: 22,
    preco: 23.9,
    preco_promo: null,
  },
  {
    produto_id: '22222222-2222-4222-8222-222222222218',
    filial_id: '11111111-1111-4111-8111-111111111101',
    qtd: 14,
    preco: 18.9,
    preco_promo: null,
  },
  {
    produto_id: '22222222-2222-4222-8222-222222222219',
    filial_id: '11111111-1111-4111-8111-111111111101',
    qtd: 10,
    preco: 32.0,
    preco_promo: null,
  },
  {
    produto_id: '22222222-2222-4222-8222-222222222220',
    filial_id: '11111111-1111-4111-8111-111111111101',
    qtd: 8,
    preco: 24.0,
    preco_promo: null,
  },

  // Garanhuns-PE
  {
    produto_id: '22222222-2222-4222-8222-222222222201',
    filial_id: '11111111-1111-4111-8111-111111111102',
    qtd: 40,
    preco: 11.5,
    preco_promo: 8.5,
  },
  {
    produto_id: '22222222-2222-4222-8222-222222222202',
    filial_id: '11111111-1111-4111-8111-111111111102',
    qtd: 24,
    preco: 15.9,
    preco_promo: null,
  },
  {
    produto_id: '22222222-2222-4222-8222-222222222203',
    filial_id: '11111111-1111-4111-8111-111111111102',
    qtd: 17,
    preco: 21.5,
    preco_promo: null,
  },
  {
    produto_id: '22222222-2222-4222-8222-222222222204',
    filial_id: '11111111-1111-4111-8111-111111111102',
    qtd: 1,
    preco: 14.9,
    preco_promo: null,
  },
  {
    produto_id: '22222222-2222-4222-8222-222222222205',
    filial_id: '11111111-1111-4111-8111-111111111102',
    qtd: 28,
    preco: 8.9,
    preco_promo: null,
  },
  {
    produto_id: '22222222-2222-4222-8222-222222222206',
    filial_id: '11111111-1111-4111-8111-111111111102',
    qtd: 12,
    preco: 64.9,
    preco_promo: 58.9,
  },
  {
    produto_id: '22222222-2222-4222-8222-222222222207',
    filial_id: '11111111-1111-4111-8111-111111111102',
    qtd: 13,
    preco: 41.9,
    preco_promo: null,
  },
  {
    produto_id: '22222222-2222-4222-8222-222222222208',
    filial_id: '11111111-1111-4111-8111-111111111102',
    qtd: 18,
    preco: 15.5,
    preco_promo: null,
  },
  {
    produto_id: '22222222-2222-4222-8222-222222222209',
    filial_id: '11111111-1111-4111-8111-111111111102',
    qtd: 9,
    preco: 32.9,
    preco_promo: 28.9,
  },
  {
    produto_id: '22222222-2222-4222-8222-222222222210',
    filial_id: '11111111-1111-4111-8111-111111111102',
    qtd: 20,
    preco: 28.9,
    preco_promo: null,
  },
  {
    produto_id: '22222222-2222-4222-8222-222222222211',
    filial_id: '11111111-1111-4111-8111-111111111102',
    qtd: 11,
    preco: 43.9,
    preco_promo: 38.9,
  },
  {
    produto_id: '22222222-2222-4222-8222-222222222212',
    filial_id: '11111111-1111-4111-8111-111111111102',
    qtd: 19,
    preco: 34.9,
    preco_promo: null,
  },
  {
    produto_id: '22222222-2222-4222-8222-222222222213',
    filial_id: '11111111-1111-4111-8111-111111111102',
    qtd: 8,
    preco: 59.9,
    preco_promo: 52.9,
  },
  {
    produto_id: '22222222-2222-4222-8222-222222222214',
    filial_id: '11111111-1111-4111-8111-111111111102',
    qtd: 10,
    preco: 99.9,
    preco_promo: null,
  },
  {
    produto_id: '22222222-2222-4222-8222-222222222215',
    filial_id: '11111111-1111-4111-8111-111111111102',
    qtd: 9,
    preco: 73.9,
    preco_promo: 66.9,
  },
  {
    produto_id: '22222222-2222-4222-8222-222222222216',
    filial_id: '11111111-1111-4111-8111-111111111102',
    qtd: 15,
    preco: 26.9,
    preco_promo: null,
  },
  {
    produto_id: '22222222-2222-4222-8222-222222222217',
    filial_id: '11111111-1111-4111-8111-111111111102',
    qtd: 16,
    preco: 22.9,
    preco_promo: 19.9,
  },
  {
    produto_id: '22222222-2222-4222-8222-222222222218',
    filial_id: '11111111-1111-4111-8111-111111111102',
    qtd: 20,
    preco: 18.5,
    preco_promo: null,
  },
  {
    produto_id: '22222222-2222-4222-8222-222222222219',
    filial_id: '11111111-1111-4111-8111-111111111102',
    qtd: 12,
    preco: 31.5,
    preco_promo: null,
  },
  {
    produto_id: '22222222-2222-4222-8222-222222222220',
    filial_id: '11111111-1111-4111-8111-111111111102',
    qtd: 6,
    preco: 24.5,
    preco_promo: null,
  },
];

export function gerarPixCopiaCola(pedidoNumero: number, total: number): string {
  const centavos = Math.round(total * 100)
    .toString()
    .padStart(6, '0');
  return `00020126580014BR.GOV.BCB.PIX0128pix@santaana-demo.local5204591253039865406${centavos}5802BR5925FARMACIA SANTA ANA DEMO6009RIBEIRAO62070503${pedidoNumero}6304A1B2`;
}

export function criarEstadoInicialDemo(): DemoState {
  const agora = Date.now();
  const iso = (minutosAtras: number) => new Date(agora - minutosAtras * 60_000).toISOString();

  return {
    filiais: structuredClone(FILIAIS_INICIAIS),
    zonas: structuredClone(ZONAS_INICIAIS),
    produtos: structuredClone(PRODUTOS_INICIAIS),
    estoques: structuredClone(ESTOQUES_INICIAIS),
    cliente: {
      id: '33333333-3333-4333-8333-333333333301',
      nome: 'Maria Eduarda (EXEMPLO)',
      telefone: '81999990000',
      cpf: null,
      lgpd_aceito: true,
      enderecos: [
        {
          id: '44444444-4444-4444-8444-444444444401',
          cep: '55540000',
          logradouro: 'Rua da Matriz',
          numero: '100',
          bairro: 'Centro',
          cidade: 'Ribeirão - PE',
          referencia: 'Próximo à praça',
        },
        {
          id: '44444444-4444-4444-8444-444444444402',
          cep: '55293000',
          logradouro: 'Av. Rui Barbosa',
          numero: '250',
          bairro: 'Santo Antônio',
          cidade: 'Garanhuns - PE',
          referencia: 'Casa azul',
        },
      ],
    },
    pedidos: [
      {
        id: '55555555-5555-4555-8555-555555555501',
        numero: 1001,
        filial_id: '11111111-1111-4111-8111-111111111101',
        cliente_id: '33333333-3333-4333-8333-333333333301',
        cliente_nome: 'Maria Eduarda (EXEMPLO)',
        cliente_telefone: '81999990000',
        tipo_entrega: 'entrega',
        endereco_snapshot: {
          id: '44444444-4444-4444-8444-444444444401',
          cep: '55540000',
          logradouro: 'Rua da Matriz',
          numero: '100',
          bairro: 'Centro',
          cidade: 'Ribeirão - PE',
          referencia: 'Próximo à praça',
          prazo_min: 25,
        },
        status: 'confirmado',
        subtotal: 57.9,
        frete: 5.0,
        desconto: 7.0,
        total: 62.9,
        forma_pagamento: 'cartao_entrega',
        troco_para: null,
        observacao: 'Tocar campainha no portão branco.',
        itens: [
          {
            id: '66666666-6666-4666-8666-666666666601',
            produto_id: '22222222-2222-4222-8222-222222222206',
            ean: '7891000000066',
            nome_snapshot: 'Fralda Pampers Confort Sec M 44un',
            qtd: 1,
            preco_unit: 57.9,
            exige_receita: false,
          },
        ],
        receita: null,
        pagamento: {
          id: 'pag-1001',
          pedido_id: '55555555-5555-4555-8555-555555555501',
          metodo: 'cartao_entrega',
          status: 'pendente',
          pix_copia_cola: null,
          pix_expira_em: null,
          pago_em: null,
        },
        conferencia_receita_entregador: false,
        criado_em: iso(42),
      },
      {
        id: '55555555-5555-4555-8555-555555555502',
        numero: 1002,
        filial_id: '11111111-1111-4111-8111-111111111102',
        cliente_id: '33333333-3333-4333-8333-333333333301',
        cliente_nome: 'Maria Eduarda (EXEMPLO)',
        cliente_telefone: '81999990000',
        tipo_entrega: 'retirada',
        endereco_snapshot: null,
        status: 'em_separacao',
        subtotal: 28.9,
        frete: 0.0,
        desconto: 4.0,
        total: 28.9,
        forma_pagamento: 'pix',
        troco_para: null,
        observacao: 'Retirada rápida no balcão (Garanhuns).',
        itens: [
          {
            id: '66666666-6666-4666-8666-666666666602',
            produto_id: '22222222-2222-4222-8222-222222222209',
            ean: '7891000000097',
            nome_snapshot: 'Sabonete Líquido Johnson Cabeça aos Pés 400ml',
            qtd: 1,
            preco_unit: 28.9,
            exige_receita: false,
          },
        ],
        receita: null,
        pagamento: {
          id: 'pag-1002',
          pedido_id: '55555555-5555-4555-8555-555555555502',
          metodo: 'pix',
          status: 'pago',
          pix_copia_cola: gerarPixCopiaCola(1002, 28.9),
          pix_expira_em: iso(-30),
          pago_em: iso(25),
        },
        conferencia_receita_entregador: false,
        criado_em: iso(28),
      },
      {
        id: '55555555-5555-4555-8555-555555555503',
        numero: 1003,
        filial_id: '11111111-1111-4111-8111-111111111101',
        cliente_id: '33333333-3333-4333-8333-333333333301',
        cliente_nome: 'Maria Eduarda (EXEMPLO)',
        cliente_telefone: '81999990000',
        tipo_entrega: 'entrega',
        endereco_snapshot: {
          id: '44444444-4444-4444-8444-444444444401',
          cep: '55540000',
          logradouro: 'Rua da Matriz',
          numero: '100',
          bairro: 'Centro',
          cidade: 'Ribeirão - PE',
          referencia: 'Próximo à praça',
          prazo_min: 25,
        },
        status: 'aguardando_receita',
        subtotal: 27.8,
        frete: 5.0,
        desconto: 3.0,
        total: 32.8,
        forma_pagamento: 'pix',
        troco_para: null,
        observacao: 'Inclui Losartana 50mg — receita anexada para conferência.',
        itens: [
          {
            id: '66666666-6666-4666-8666-666666666603',
            produto_id: '22222222-2222-4222-8222-222222222218',
            ean: '7891000000189',
            nome_snapshot: 'Losartana Potássica 50mg 30 comp',
            qtd: 1,
            preco_unit: 18.9,
            exige_receita: true,
          },
          {
            id: '66666666-6666-4666-8666-666666666604',
            produto_id: '22222222-2222-4222-8222-222222222201',
            ean: '7891000000011',
            nome_snapshot: 'Dipirona Monoidratada 500mg 10 comp',
            qtd: 1,
            preco_unit: 8.9,
            exige_receita: false,
          },
        ],
        receita: {
          id: 'rec-1003',
          pedido_id: '55555555-5555-4555-8555-555555555503',
          arquivo_data_url: RECEITA_EXEMPLO_DATA_URL,
          nome_arquivo: 'receita-losartana-exemplo.svg',
          status: 'pendente',
          motivo_rejeicao: null,
          validado_por: null,
          validado_em: null,
          enviada_em: iso(11),
        },
        pagamento: {
          id: 'pag-1003',
          pedido_id: '55555555-5555-4555-8555-555555555503',
          metodo: 'pix',
          status: 'pago',
          pix_copia_cola: gerarPixCopiaCola(1003, 32.8),
          pix_expira_em: iso(-25),
          pago_em: iso(12),
        },
        conferencia_receita_entregador: false,
        criado_em: iso(14),
      },
    ],
    eventos: [
      {
        id: 'ev-1',
        pedido_id: '55555555-5555-4555-8555-555555555501',
        autor: 'Maria Eduarda (EXEMPLO)',
        papel: 'cliente',
        tipo: 'criado',
        descricao: 'Pedido #1001 criado para entrega (Cartão na entrega).',
        criado_em: iso(42),
      },
      {
        id: 'ev-2',
        pedido_id: '55555555-5555-4555-8555-555555555502',
        autor: 'Sistema Pix',
        papel: 'sistema',
        tipo: 'pagamento_confirmado',
        descricao: 'Pix de R$ 28,90 confirmado — enviado para separação.',
        criado_em: iso(25),
      },
      {
        id: 'ev-3',
        pedido_id: '55555555-5555-4555-8555-555555555503',
        autor: 'Maria Eduarda (EXEMPLO)',
        papel: 'cliente',
        tipo: 'receita_enviada',
        descricao: 'Pix pago e receita anexada; aguardando validação do farmacêutico.',
        criado_em: iso(11),
      },
    ],
    auditoriaReceitas: [],
    historicoCsv: [
      {
        id: 'csv-inicial',
        filial_id: '11111111-1111-4111-8111-111111111101',
        arquivo: 'carga-inicial-a7pharma.csv',
        total_linhas: 20,
        atualizados: 20,
        inseridos: 0,
        ignorados: 0,
        criado_em: iso(180),
      },
    ],
    cart: [],
    filialClienteId: '11111111-1111-4111-8111-111111111101',
    filialPainelId: '11111111-1111-4111-8111-111111111101',
    papelPainel: 'admin',
    alarmeAtivo: true,
    proximoNumeroPedido: 1004,
  };
}
