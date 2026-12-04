import type { Enums } from './database.types';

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
