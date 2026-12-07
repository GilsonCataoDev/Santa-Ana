import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { LABELS_TIPO_REGULATORIO, formatarReal, limparDigitos } from '@santa-ana/shared';
import { Badge, Button, Card } from '@santa-ana/ui';
import { useFilial } from '../context/filial-context';
import { useSacola } from '../context/sacola-context';
import { supabase } from '../lib/supabase';

export function ProdutoPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { filialSelecionada } = useFilial();
  const { itens, filialSacolaId, adicionarItem, alterarQtd } = useSacola();
  const [confirmarTroca, setConfirmarTroca] = useState(false);

  const { data: produto, isLoading } = useQuery({
    queryKey: ['produto-detalhe', filialSelecionada?.id, id],
    enabled: Boolean(filialSelecionada?.id && id),
    queryFn: async () => {
      if (!filialSelecionada || !id) return null;
      const { data, error } = await supabase
        .from('catalogo_filial')
        .select('*')
        .eq('filial_id', filialSelecionada.id)
        .eq('produto_id', id)
        .maybeSingle();

      if (error) throw error;
      return data;
    },
  });

  if (isLoading) {
    return (
      <Card>
        <p className="text-sm text-slate-500">Carregando detalhes do produto...</p>
      </Card>
    );
  }

  if (!produto) {
    return (
      <Card className="flex flex-col gap-3">
        <p className="font-titulo text-base font-bold text-primaria-escura">
          Produto não disponível nesta filial
        </p>
        <Link to="/busca">
          <Button variante="secundaria">Voltar para a busca</Button>
        </Link>
      </Card>
    );
  }

  const somenteLoja = !produto.vendavel_app || produto.tipo_regulatorio === 'antimicrobiano';
  const temPromo = !produto.exige_receita && produto.preco_promo !== null;
  const precoFinal = temPromo && produto.preco_promo !== null ? produto.preco_promo : produto.preco;

  const naSacola =
    filialSacolaId === produto.filial_id
      ? itens.find((i) => i.produtoId === produto.produto_id)
      : undefined;

  const aoAdicionar = (substituir = false) => {
    const res = adicionarItem(produto, 1, substituir);
    if (res.conflitoFilial) {
      setConfirmarTroca(true);
    } else {
      setConfirmarTroca(false);
    }
  };

  const whatsappUrl = filialSelecionada
    ? `https://wa.me/${limparDigitos(filialSelecionada.whatsapp)}?text=${encodeURIComponent(
        `Olá! Gostaria de consultar a disponibilidade presencial do item "${produto.nome}" na loja ${filialSelecionada.cidade}.`,
      )}`
    : null;

  return (
    <div className="flex flex-col gap-4">
      <Link to="/busca" className="text-xs font-bold text-primaria hover:underline">
        &larr; Voltar para busca
      </Link>

      <Card className="flex flex-col gap-3">
        <div className="flex flex-wrap gap-2">
          <Badge variante="primaria">{produto.categoria}</Badge>
          <Badge variante={produto.exige_receita ? 'alerta' : 'sucesso'}>
            {LABELS_TIPO_REGULATORIO[produto.tipo_regulatorio]}
          </Badge>
          {somenteLoja ? <Badge variante="neutro">Disponível apenas na loja</Badge> : null}
        </div>

        <div>
          <h1 className="font-titulo text-xl font-bold text-primaria-escura">{produto.nome}</h1>
          <p className="text-sm text-slate-600">
            {produto.marca} · EAN {produto.ean}
          </p>
        </div>

        <div className="rounded-xl bg-fundo-claro p-3">
          {temPromo ? (
            <p className="text-xs text-slate-500 line-through">{formatarReal(produto.preco)}</p>
          ) : null}
          <p className="font-titulo text-2xl font-bold text-primaria-escura">
            {formatarReal(precoFinal)}
          </p>
          <p className="text-xs text-slate-600">
            Disponível em {produto.filial_nome} ({produto.qtd} em estoque)
          </p>
        </div>

        {somenteLoja ? (
          <div className="flex flex-col gap-3 rounded-xl border border-alerta/30 bg-alerta/5 p-3">
            <p className="text-xs text-slate-700">
              Por exigência sanitária (RDC 20 / RDC 44), antimicrobianos não são vendidos pelo
              aplicativo na primeira versão. Retirada somente no balcão com apresentação e retenção
              da receita.
            </p>
            {whatsappUrl ? (
              <a
                href={whatsappUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center justify-center rounded-xl bg-sucesso px-4 py-2.5 font-titulo text-sm font-semibold text-white transition hover:bg-sucesso/90"
              >
                Consultar no WhatsApp da loja
              </a>
            ) : null}
          </div>
        ) : (
          <>
            {confirmarTroca ? (
              <div className="rounded-xl border border-alerta/40 bg-alerta/5 p-3">
                <p className="text-xs text-slate-700">
                  Sua sacola atual pertence a outra filial. Deseja substituir pela sacola desta
                  loja?
                </p>
                <div className="mt-2 flex gap-2">
                  <Button tamanho="sm" variante="alerta" onClick={() => aoAdicionar(true)}>
                    Substituir sacola
                  </Button>
                  <Button tamanho="sm" variante="fantasma" onClick={() => setConfirmarTroca(false)}>
                    Cancelar
                  </Button>
                </div>
              </div>
            ) : null}

            {naSacola ? (
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Button
                    variante="secundaria"
                    onClick={() => alterarQtd(produto.produto_id, naSacola.qtd - 1)}
                  >
                    -
                  </Button>
                  <span className="min-w-8 text-center font-titulo text-base font-bold text-primaria-escura">
                    {naSacola.qtd}
                  </span>
                  <Button
                    variante="secundaria"
                    disabled={naSacola.qtd >= produto.qtd}
                    onClick={() => alterarQtd(produto.produto_id, naSacola.qtd + 1)}
                  >
                    +
                  </Button>
                </div>
                <Button onClick={() => navigate('/sacola')}>Ir para sacola</Button>
              </div>
            ) : (
              <Button tamanho="lg" onClick={() => aoAdicionar(false)}>
                Adicionar à sacola
              </Button>
            )}
          </>
        )}
      </Card>
    </div>
  );
}
