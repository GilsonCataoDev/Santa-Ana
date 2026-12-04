import { Link, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { LABELS_TIPO_REGULATORIO, formatarReal } from '@santa-ana/shared';
import { Badge, Button, Card } from '@santa-ana/ui';
import { useFilial } from '../context/filial-context';
import { supabase } from '../lib/supabase';

export function ProdutoPage() {
  const { id } = useParams<{ id: string }>();
  const { filialSelecionada } = useFilial();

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

  const precoFinal = produto.preco_promo ?? produto.preco;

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
        </div>

        <div>
          <h1 className="font-titulo text-xl font-bold text-primaria-escura">{produto.nome}</h1>
          <p className="text-sm text-slate-600">
            {produto.marca} · EAN {produto.ean}
          </p>
        </div>

        <div className="rounded-xl bg-fundo-claro p-3">
          {produto.preco_promo !== null ? (
            <p className="text-xs text-slate-500 line-through">{formatarReal(produto.preco)}</p>
          ) : null}
          <p className="font-titulo text-2xl font-bold text-primaria-escura">
            {formatarReal(precoFinal)}
          </p>
          <p className="text-xs text-slate-600">
            Disponível em {produto.filial_nome} ({produto.qtd} em estoque)
          </p>
        </div>

        <Button disabled tamanho="lg">
          Adicionar à sacola (próxima etapa)
        </Button>
      </Card>
    </div>
  );
}
