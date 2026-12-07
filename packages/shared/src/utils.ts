import type { Enums } from './database.types.ts';

const formatadorBrl = new Intl.NumberFormat('pt-BR', {
  style: 'currency',
  currency: 'BRL',
});

/** Remove todos os caracteres não numéricos. */
export function limparDigitos(valor: string): string {
  return valor.replace(/\D/g, '');
}

/** Formata um número em Real brasileiro (R$ 0,00). */
export function formatarReal(valor: number): string {
  return formatadorBrl.format(valor);
}

/** Formata uma string de CEP no padrão 00000-000. */
export function formatarCep(cep: string): string {
  const digitos = limparDigitos(cep).slice(0, 8);
  if (digitos.length <= 5) return digitos;
  return `${digitos.slice(0, 5)}-${digitos.slice(5)}`;
}

export const LABELS_STATUS_PEDIDO: Record<Enums<'status_pedido'>, string> = {
  criado: 'Criado',
  aguardando_receita: 'Aguardando receita',
  aguardando_pagamento: 'Aguardando pagamento',
  confirmado: 'Confirmado',
  em_separacao: 'Em separação',
  pronto: 'Pronto',
  saiu_para_entrega: 'Saiu para entrega',
  entregue: 'Entregue',
  aguardando_retirada: 'Aguardando retirada',
  retirado: 'Retirado',
  cancelado: 'Cancelado',
  expirado: 'Expirado',
};

export const LABELS_TIPO_REGULATORIO: Record<Enums<'tipo_regulatorio'>, string> = {
  livre: 'Venda livre',
  mip: 'MIP (sem receita)',
  tarja_vermelha: 'Tarja vermelha (com receita)',
  antimicrobiano: 'Antimicrobiano (indisponível no app)',
  controlado: 'Controlado (indisponível no app)',
};

export const CATEGORIAS_INICIO = [
  'Remédios sem receita',
  'Bebês',
  'Suplementos',
  'Perfumaria',
  'Remédios com receita',
] as const;

export interface StatusHorarioFilial {
  aberta: boolean;
  horarioHoje: string;
}

function minutosDoDia(hhmm: string): number | null {
  const match = /^(\d{1,2}):(\d{2})$/.exec(hhmm.trim());
  if (!match) return null;
  const h = Number(match[1]);
  const m = Number(match[2]);
  if (h < 0 || h > 23 || m < 0 || m > 59) return null;
  return h * 60 + m;
}

/** Verifica se a filial está aberta no momento com base em `horarios` (`seg_sab`, `dom`). */
export function verificarFilialAberta(
  horarios: unknown,
  agora: Date = new Date(),
): StatusHorarioFilial {
  const mapa =
    horarios && typeof horarios === 'object'
      ? (horarios as { seg_sab?: unknown; dom?: unknown })
      : null;

  const ehDomingo = agora.getDay() === 0;
  const faixaBruta = ehDomingo ? mapa?.dom : mapa?.seg_sab;
  const faixa = typeof faixaBruta === 'string' ? faixaBruta.trim() : '';

  if (!faixa) {
    return { aberta: false, horarioHoje: 'Horário não informado' };
  }

  const partes = faixa.split('-');
  if (partes.length !== 2) {
    return { aberta: false, horarioHoje: faixa };
  }

  const inicio = minutosDoDia(partes[0]);
  const fim = minutosDoDia(partes[1]);
  if (inicio === null || fim === null) {
    return { aberta: false, horarioHoje: faixa };
  }

  const minutosAgora = agora.getHours() * 60 + agora.getMinutes();
  return {
    aberta: minutosAgora >= inicio && minutosAgora < fim,
    horarioHoje: faixa,
  };
}
