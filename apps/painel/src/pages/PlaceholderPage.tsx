import { Badge, Card } from '@santa-ana/ui';

interface PlaceholderPageProps {
  titulo: string;
  descricao: string;
}

export function PlaceholderPage({ titulo, descricao }: PlaceholderPageProps) {
  return (
    <Card className="max-w-xl">
      <Badge variante="primaria">Estrutura inicial</Badge>
      <h1 className="mt-2 font-titulo text-2xl font-bold text-primaria-escura">{titulo}</h1>
      <p className="mt-1 text-sm text-slate-600">{descricao}</p>
    </Card>
  );
}
