import { z } from 'zod';
import { limparDigitos } from './utils.ts';

export const cepSchema = z
  .string()
  .transform(limparDigitos)
  .refine((v) => v.length === 8, 'CEP deve conter 8 dígitos');

export const enderecoSchema = z.object({
  cep: cepSchema,
  logradouro: z.string().trim().min(2, 'Informe o logradouro'),
  numero: z.string().trim().min(1, 'Informe o número'),
  bairro: z.string().trim().min(2, 'Informe o bairro'),
  cidade: z.string().trim().min(2, 'Informe a cidade'),
  referencia: z.string().trim().optional(),
});

export const clientePerfilSchema = z.object({
  nome: z.string().trim().min(2, 'Informe seu nome completo'),
  telefone: z
    .string()
    .transform(limparDigitos)
    .refine((v) => v.length >= 10 && v.length <= 11, 'Telefone inválido com DDD'),
  cpf: z
    .string()
    .transform(limparDigitos)
    .refine((v) => v.length === 0 || v.length === 11, 'CPF deve conter 11 dígitos')
    .optional(),
});

export const itemPedidoInputSchema = z.object({
  produto_id: z.string().uuid(),
  qtd: z.number().int().positive(),
});

export const criarPedidoSchema = z.object({
  filial_id: z.string().uuid(),
  tipo_entrega: z.enum(['entrega', 'retirada']),
  forma_pagamento: z.enum(['pix', 'cartao_entrega', 'dinheiro']),
  troco_para: z.number().positive().optional(),
  observacao: z.string().trim().max(300).optional(),
  itens: z.array(itemPedidoInputSchema).min(1, 'Adicione ao menos um item ao pedido'),
});

export const mapeamentoA7PharmaSchema = z.object({
  ean: z.string().min(1).default('COD_BARRAS'),
  nome: z.string().min(1).default('DESCRICAO'),
  marca: z.string().min(1).default('LABORATORIO'),
  categoria: z.string().min(1).default('GRUPO'),
  qtd: z.string().min(1).default('ESTOQUE'),
  preco: z.string().min(1).default('PRECO_VENDA'),
  preco_promo: z.string().min(1).optional().default('PRECO_PROMO'),
  tipo_regulatorio: z.string().min(1).optional().default('TIPO_REGULATORIO'),
});

export type EnderecoInput = z.infer<typeof enderecoSchema>;
export type ClientePerfilInput = z.infer<typeof clientePerfilSchema>;
export type CriarPedidoInput = z.infer<typeof criarPedidoSchema>;
export type MapeamentoA7Pharma = z.infer<typeof mapeamentoA7PharmaSchema>;
