import { Link } from 'react-router-dom';
import { Badge, Button, Card } from '@santa-ana/ui';

interface PlaceholderPageProps {
  titulo: string;
  descricao: string;
}

export function PlaceholderPage({ titulo, descricao }: PlaceholderPageProps) {
  return (
    <Card className="flex flex-col items-start gap-3">
      <Badge variante="primaria">Estrutura inicial</Badge>
      <h1 className="font-titulo text-xl font-bold text-primaria-escura">{titulo}</h1>
      <p className="text-sm text-slate-600">{descricao}</p>
      <Link to="/busca">
        <Button variante="secundaria" tamanho="sm">
          Explorar catálogo
        </Button>
      </Link>
    </Card>
  );
}
