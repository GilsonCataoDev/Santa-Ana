import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { formatarCep, formatarReal, type Tables } from '@santa-ana/shared';
import { Badge, Button, Card, Input } from '@santa-ana/ui';
import { useClienteAuth } from '../context/cliente-auth-context';
import { useFilial } from '../context/filial-context';
import { useSacola } from '../context/sacola-context';
import { supabase } from '../lib/supabase';

type TipoEntrega = 'entrega' | 'retirada';
type FormaPagamento = 'pix' | 'cartao_entrega' | 'dinheiro';

export function SacolaPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { session, perfil } = useClienteAuth();
  const { filiais } = useFilial();
  const { itens, filialSacolaId, subtotal, exigeReceita, alterarQtd, removerItem, limparSacola } =
    useSacola();

  const [tipoEntrega, setTipoEntrega] = useState<TipoEntrega>('entrega');
  const [enderecoId, setEnderecoId] = useState<string>('');
  const [formaPagamento, setFormaPagamento] = useState<FormaPagamento>('pix');
  const [trocoPara, setTrocoPara] = useState('');
  const [observacao, setObservacao] = useState('');
  const [erroCheckout, setErroCheckout] = useState<string | null>(null);

  const filialSacola = useMemo(
    () => filiais.find((f) => f.id === filialSacolaId) ?? null,
    [filiais, filialSacolaId],
  );

  const { data: enderecos = [] } = useQuery({
    queryKey: ['meus-enderecos', session?.user.id],
    enabled: Boolean(session?.user.id),
    queryFn: async (): Promise<Tables<'endereco'>[]> => {
      if (!session?.user.id) return [];
      const { data, error } = await supabase
        .from('endereco')
        .select('*')
        .eq('cliente_id', session.user.id)
        .order('cidade');

      if (error) throw error;
      return data ?? [];
    },
  });

  const { data: zonas = [] } = useQuery({
    queryKey: ['zonas-entrega', filialSacolaId],
    enabled: Boolean(filialSacolaId),
    queryFn: async (): Promise<Tables<'zona_entrega'>[]> => {
      if (!filialSacolaId) return [];
      const { data, error } = await supabase
        .from('zona_entrega')
        .select('*')
        .eq('filial_id', filialSacolaId)
        .order('bairro');

      if (error) throw error;
      return data ?? [];
    },
  });

  const enderecoSelecionado = useMemo(() => {
    if (enderecos.length === 0) return null;
    if (enderecoId) {
      return enderecos.find((e) => e.id === enderecoId) ?? enderecos[0];
    }
    if (filialSacola) {
      const daMesmaCidade = enderecos.find(
        (e) => e.cidade.trim().toLowerCase() === filialSacola.cidade.trim().toLowerCase(),
      );
      if (daMesmaCidade) return daMesmaCidade;
    }
    return enderecos[0];
  }, [enderecos, enderecoId, filialSacola]);

  const zonaCorrespondente = useMemo(() => {
    if (tipoEntrega !== 'entrega' || !enderecoSelecionado) return null;
    const bairroEnd = enderecoSelecionado.bairro.trim().toLowerCase();
    return zonas.find((z) => z.bairro.trim().toLowerCase() === bairroEnd) ?? null;
  }, [tipoEntrega, enderecoSelecionado, zonas]);

  const frete = tipoEntrega === 'entrega' && zonaCorrespondente ? zonaCorrespondente.taxa : 0;
  const total = Math.round((subtotal + frete) * 100) / 100;

  const abaixoPedidoMinimo =
    tipoEntrega === 'entrega' &&
    zonaCorrespondente !== null &&
    subtotal < zonaCorrespondente.pedido_minimo;

  const criarPedidoMutation = useMutation({
    mutationFn: async () => {
      if (!filialSacolaId) throw new Error('Selecione os itens de uma filial.');
      if (!session || !perfil) {
        throw new Error('Entre na sua conta e complete seu cadastro em Perfil antes de finalizar.');
      }
      if (tipoEntrega === 'entrega' && !enderecoSelecionado) {
        throw new Error('Cadastre ou selecione um endereço para entrega.');
      }

      const trocoNum =
        formaPagamento === 'dinheiro' && trocoPara.trim()
          ? Number(trocoPara.replace(',', '.'))
          : undefined;

      if (trocoNum !== undefined && (Number.isNaN(trocoNum) || trocoNum < total)) {
        throw new Error('O valor de troco deve ser maior ou igual ao total do pedido.');
      }

      const { data, error } = await supabase.rpc('criar_pedido', {
        p_filial_id: filialSacolaId,
        p_tipo_entrega: tipoEntrega,
        p_forma_pagamento: formaPagamento,
        p_itens: itens.map((i) => ({ produto_id: i.produtoId, qtd: i.qtd })),
        p_endereco_id:
          tipoEntrega === 'entrega' && enderecoSelecionado ? enderecoSelecionado.id : undefined,
        p_troco_para: trocoNum,
        p_observacao: observacao.trim() || undefined,
      });

      if (error) throw error;
      return data;
    },
    onSuccess: async () => {
      setErroCheckout(null);
      limparSacola();
      await queryClient.invalidateQueries({ queryKey: ['meus-pedidos'] });
      await queryClient.invalidateQueries({ queryKey: ['catalogo-filial'] });
      navigate('/pedidos');
    },
    onError: (err) => {
      setErroCheckout(err instanceof Error ? err.message : 'Não foi possível finalizar o pedido.');
    },
  });

  if (itens.length === 0) {
    return (
      <Card className="flex flex-col items-start gap-3">
        <Badge variante="primaria">Sacola vazia</Badge>
        <h1 className="font-titulo text-xl font-bold text-primaria-escura">
          Sua sacola está vazia
        </h1>
        <p className="text-sm text-slate-600">
          Adicione medicamentos ou itens de perfumaria no catálogo da sua filial.
        </p>
        <Link to="/busca">
          <Button>Explorar catálogo</Button>
        </Link>
      </Card>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h1 className="font-titulo text-xl font-bold text-primaria-escura">Sua sacola</h1>
          {filialSacola ? (
            <p className="text-xs text-slate-600">Loja: {filialSacola.nome}</p>
          ) : null}
        </div>
        <Button tamanho="sm" variante="fantasma" onClick={limparSacola}>
          Limpar
        </Button>
      </div>

      {exigeReceita ? (
        <Card className="border-alerta/40 bg-alerta/5">
          <p className="font-titulo text-sm font-bold text-alerta">
            Pedido com medicamento sujeito a receita
          </p>
          <p className="mt-1 text-xs text-slate-700">
            Ao finalizar, seu pedido entrará em <strong>Aguardando receita</strong>. Você enviará a
            foto da receita na aba Pedidos para validação do farmacêutico.
          </p>
        </Card>
      ) : null}

      <div className="flex flex-col gap-2.5">
        {itens.map((item) => (
          <Card key={item.produtoId} className="flex items-center justify-between gap-3">
            <div className="flex-1">
              <div className="flex items-center gap-1.5">
                <p className="font-titulo text-sm font-bold text-primaria-escura">{item.nome}</p>
                {item.exigeReceita ? <Badge variante="alerta">Receita</Badge> : null}
              </div>
              <p className="text-xs text-slate-500">
                {item.marca} · {formatarReal(item.precoUnit)} un.
              </p>
            </div>

            <div className="flex items-center gap-1.5">
              <Button
                tamanho="sm"
                variante="secundaria"
                onClick={() => alterarQtd(item.produtoId, item.qtd - 1)}
              >
                -
              </Button>
              <span className="min-w-6 text-center text-sm font-bold">{item.qtd}</span>
              <Button
                tamanho="sm"
                variante="secundaria"
                disabled={item.qtd >= item.maxQtd}
                onClick={() => alterarQtd(item.produtoId, item.qtd + 1)}
              >
                +
              </Button>
              <Button tamanho="sm" variante="fantasma" onClick={() => removerItem(item.produtoId)}>
                ×
              </Button>
            </div>
          </Card>
        ))}
      </div>

      {!session || !perfil ? (
        <Card className="border-primaria/30">
          <p className="font-titulo text-sm font-bold text-primaria-escura">
            Identifique-se para concluir
          </p>
          <p className="mt-1 text-xs text-slate-600">
            {!session
              ? 'Faça login ou crie sua conta no Perfil para finalizar o pedido.'
              : 'Complete seu nome e telefone na aba Perfil antes de enviar o pedido.'}
          </p>
          <Link to="/perfil" className="mt-3 inline-block">
            <Button tamanho="sm">Ir para Perfil</Button>
          </Link>
        </Card>
      ) : (
        <>
          <Card className="flex flex-col gap-3">
            <h2 className="font-titulo text-base font-bold text-primaria-escura">
              Recebimento do pedido
            </h2>
            <div className="grid grid-cols-2 gap-2">
              <Button
                variante={tipoEntrega === 'entrega' ? 'primaria' : 'secundaria'}
                onClick={() => setTipoEntrega('entrega')}
              >
                Entrega
              </Button>
              <Button
                variante={tipoEntrega === 'retirada' ? 'primaria' : 'secundaria'}
                onClick={() => setTipoEntrega('retirada')}
              >
                Retirar na loja
              </Button>
            </div>

            {tipoEntrega === 'entrega' ? (
              enderecos.length === 0 ? (
                <div className="rounded-xl bg-fundo-claro p-3 text-xs">
                  <p className="text-slate-700">Você ainda não cadastrou nenhum endereço.</p>
                  <Link to="/perfil" className="mt-1 inline-block font-bold text-primaria">
                    Cadastrar endereço no Perfil &rarr;
                  </Link>
                </div>
              ) : (
                <div className="flex flex-col gap-2">
                  {enderecos.map((end) => {
                    const ativo = enderecoSelecionado?.id === end.id;
                    return (
                      <button
                        key={end.id}
                        type="button"
                        onClick={() => setEnderecoId(end.id)}
                        className={`rounded-xl border p-2.5 text-left text-xs transition ${
                          ativo ? 'border-primaria bg-fundo-claro/60' : 'border-slate-200 bg-white'
                        }`}
                      >
                        <p className="font-semibold text-primaria-escura">
                          {end.logradouro}, {end.numero} — {end.bairro}
                        </p>
                        <p className="text-slate-500">
                          {end.cidade} · CEP {formatarCep(end.cep)}
                        </p>
                      </button>
                    );
                  })}

                  {enderecoSelecionado && !zonaCorrespondente ? (
                    <p className="text-xs font-semibold text-alerta">
                      O bairro &ldquo;{enderecoSelecionado.bairro}&rdquo; não possui zona cadastrada
                      para esta filial. Selecione outro endereço ou escolha Retirar na loja.
                    </p>
                  ) : zonaCorrespondente ? (
                    <p className="text-xs text-sucesso">
                      Entrega em ~{zonaCorrespondente.prazo_min} min · Taxa{' '}
                      {formatarReal(zonaCorrespondente.taxa)} (mín.{' '}
                      {formatarReal(zonaCorrespondente.pedido_minimo)})
                    </p>
                  ) : null}
                </div>
              )
            ) : (
              <p className="text-xs text-slate-600">
                Retirada gratuita no balcão: {filialSacola?.endereco} ({filialSacola?.cidade}).
              </p>
            )}
          </Card>

          <Card className="flex flex-col gap-3">
            <h2 className="font-titulo text-base font-bold text-primaria-escura">Pagamento</h2>
            <div className="grid grid-cols-3 gap-2">
              <Button
                tamanho="sm"
                variante={formaPagamento === 'pix' ? 'primaria' : 'secundaria'}
                onClick={() => setFormaPagamento('pix')}
              >
                Pix
              </Button>
              <Button
                tamanho="sm"
                variante={formaPagamento === 'cartao_entrega' ? 'primaria' : 'secundaria'}
                onClick={() => setFormaPagamento('cartao_entrega')}
              >
                Cartão
              </Button>
              <Button
                tamanho="sm"
                variante={formaPagamento === 'dinheiro' ? 'primaria' : 'secundaria'}
                onClick={() => setFormaPagamento('dinheiro')}
              >
                Dinheiro
              </Button>
            </div>

            {formaPagamento === 'dinheiro' ? (
              <Input
                label="Troco para (opcional)"
                value={trocoPara}
                onChange={(e) => setTrocoPara(e.target.value)}
                placeholder="Ex.: 100.00"
              />
            ) : null}

            <Input
              label="Observação para a loja (opcional)"
              value={observacao}
              onChange={(e) => setObservacao(e.target.value)}
              placeholder="Interfone, preferência de contato..."
            />
          </Card>

          <Card className="flex flex-col gap-2">
            <div className="flex justify-between text-xs text-slate-600">
              <span>Subtotal</span>
              <span>{formatarReal(subtotal)}</span>
            </div>
            <div className="flex justify-between text-xs text-slate-600">
              <span>Frete</span>
              <span>{tipoEntrega === 'retirada' ? 'Grátis' : formatarReal(frete)}</span>
            </div>
            <div className="flex justify-between border-t border-slate-100 pt-2 font-titulo text-base font-bold text-primaria-escura">
              <span>Total</span>
              <span>{formatarReal(total)}</span>
            </div>

            {abaixoPedidoMinimo && zonaCorrespondente ? (
              <p className="text-xs font-semibold text-alerta">
                Faltam {formatarReal(zonaCorrespondente.pedido_minimo - subtotal)} para atingir o
                pedido mínimo deste bairro.
              </p>
            ) : null}

            {erroCheckout ? (
              <p className="text-xs font-semibold text-alerta">{erroCheckout}</p>
            ) : null}

            <Button
              tamanho="lg"
              className="mt-1"
              disabled={
                criarPedidoMutation.isPending ||
                abaixoPedidoMinimo ||
                (tipoEntrega === 'entrega' && (!enderecoSelecionado || !zonaCorrespondente))
              }
              onClick={() => criarPedidoMutation.mutate()}
            >
              {criarPedidoMutation.isPending ? 'Enviando pedido...' : 'Finalizar pedido'}
            </Button>
          </Card>
        </>
      )}
    </div>
  );
}
