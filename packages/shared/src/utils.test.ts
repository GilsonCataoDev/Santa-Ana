import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  cepSchema,
  clientePerfilSchema,
  criarPedidoSchema,
  enderecoSchema,
  mapeamentoA7PharmaSchema,
} from './schemas.ts';
import { formatarCep, formatarReal, limparDigitos, verificarFilialAberta } from './utils.ts';

describe('Utilitários @santa-ana/shared', () => {
  it('limparDigitos remove caracteres não numéricos', () => {
    assert.equal(limparDigitos('55.540-000'), '55540000');
    assert.equal(limparDigitos('(81) 9 9999-0001'), '81999990001');
  });

  it('formatarReal formata valores em BRL', () => {
    assert.match(formatarReal(57.9), /R\$\s*57,90/);
    assert.match(formatarReal(0), /R\$\s*0,00/);
  });

  it('formatarCep formata até 8 dígitos com hífen', () => {
    assert.equal(formatarCep('55540000'), '55540-000');
    assert.equal(formatarCep('5554'), '5554');
  });

  it('verificarFilialAberta avalia horário de semana e domingo corretamente', () => {
    const horarios = { seg_sab: '07:00-21:00', dom: '08:00-14:00' };

    // Sábado 10:30 -> aberto
    const sabadoAberto = new Date(2026, 11, 5, 10, 30);
    assert.deepEqual(verificarFilialAberta(horarios, sabadoAberto), {
      aberta: true,
      horarioHoje: '07:00-21:00',
    });

    // Sábado 21:00 -> fechado (limite exclusivo)
    const sabadoFechado = new Date(2026, 11, 5, 21, 0);
    assert.deepEqual(verificarFilialAberta(horarios, sabadoFechado), {
      aberta: false,
      horarioHoje: '07:00-21:00',
    });

    // Domingo 13:00 -> aberto; Domingo 15:00 -> fechado
    const domingoAberto = new Date(2026, 11, 6, 13, 0);
    assert.equal(verificarFilialAberta(horarios, domingoAberto).aberta, true);

    const domingoFechado = new Date(2026, 11, 6, 15, 0);
    assert.equal(verificarFilialAberta(horarios, domingoFechado).aberta, false);

    // Entrada malformada
    assert.deepEqual(verificarFilialAberta(null, sabadoAberto), {
      aberta: false,
      horarioHoje: 'Horário não informado',
    });
  });
});

describe('Schemas Zod @santa-ana/shared', () => {
  it('valida cepSchema e enderecoSchema', () => {
    assert.equal(cepSchema.parse('55540-000'), '55540000');
    assert.throws(() => cepSchema.parse('123'));

    const endereco = enderecoSchema.parse({
      cep: '55540-000',
      logradouro: 'Rua da Matriz',
      numero: '100',
      bairro: 'Centro',
      cidade: 'Ribeirão - PE',
    });
    assert.equal(endereco.cep, '55540000');
  });

  it('valida clientePerfilSchema com e sem CPF', () => {
    const semCpf = clientePerfilSchema.parse({
      nome: 'Maria Eduarda',
      telefone: '(81) 99999-0000',
    });
    assert.equal(semCpf.telefone, '81999990000');
    assert.throws(() => clientePerfilSchema.parse({ nome: 'Maria', telefone: '8199', cpf: '123' }));
  });

  it('valida criarPedidoSchema e mapeamentoA7PharmaSchema', () => {
    const pedido = criarPedidoSchema.parse({
      filial_id: '11111111-1111-4111-8111-111111111101',
      tipo_entrega: 'entrega',
      forma_pagamento: 'pix',
      itens: [{ produto_id: '22222222-2222-4222-8222-222222222201', qtd: 2 }],
    });
    assert.equal(pedido.itens.length, 1);

    const map = mapeamentoA7PharmaSchema.parse({});
    assert.equal(map.ean, 'COD_BARRAS');
    assert.equal(map.preco, 'PRECO_VENDA');
  });
});
