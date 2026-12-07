import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { z } from 'zod';
import { Button, Card, Input } from '@santa-ana/ui';
import { supabase } from '../lib/supabase';

const loginSchema = z.object({
  email: z.string().email('Informe um e-mail válido'),
  password: z.string().min(6, 'A senha deve ter ao menos 6 caracteres'),
});

const CONTAS_DEMO = [
  { label: 'Admin Ribeirão', email: 'admin.ribeirao@santaana.local' },
  { label: 'Farmacêutico Ribeirão', email: 'farma.ribeirao@santaana.local' },
  { label: 'Atendente Ribeirão', email: 'atendente.ribeirao@santaana.local' },
  { label: 'Entregador Ribeirão', email: 'entregador.ribeirao@santaana.local' },
  { label: 'Admin Garanhuns', email: 'admin.garanhuns@santaana.local' },
] as const;

export function LoginPage() {
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [erro, setErro] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  const aoEntrar = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setErro(null);

    const parsed = loginSchema.safeParse({ email, password });
    if (!parsed.success) {
      setErro(parsed.error.issues[0]?.message ?? 'Dados inválidos');
      return;
    }

    setEnviando(true);
    const { error } = await supabase.auth.signInWithPassword(parsed.data);
    setEnviando(false);

    if (error) {
      setErro(error.message);
      return;
    }

    navigate('/pedidos');
  };

  return (
    <div className="flex min-h-dvh items-center justify-center bg-fundo-claro p-4">
      <Card className="w-full max-w-md p-6">
        <div className="mb-5">
          <p className="font-titulo text-xl font-bold text-primaria-escura">
            Farmácia Santa Ana · Painel
          </p>
          <p className="text-sm text-slate-600">
            Acesse com sua conta de atendente, farmacêutico, entregador ou admin.
          </p>
        </div>

        <form onSubmit={(e) => void aoEntrar(e)} className="flex flex-col gap-4">
          <Input
            label="E-mail"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="equipe@farmaciasantaana.com.br"
            autoComplete="email"
          />
          <Input
            label="Senha"
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="••••••"
            autoComplete="current-password"
          />

          {erro ? <p className="text-xs font-semibold text-alerta">{erro}</p> : null}

          <Button type="submit" disabled={enviando} tamanho="lg">
            {enviando ? 'Entrando...' : 'Entrar no painel'}
          </Button>

          <Button type="button" variante="fantasma" onClick={() => navigate('/pedidos')}>
            Abrir esqueleto do Kanban (sem login)
          </Button>
        </form>

        {import.meta.env.DEV ? (
          <div className="mt-5 border-t border-slate-100 pt-4">
            <p className="mb-2 text-[11px] font-semibold uppercase tracking-wide text-slate-400">
              Preenchimento rápido (ambiente local · senha 123456)
            </p>
            <div className="flex flex-wrap gap-1.5">
              {CONTAS_DEMO.map((conta) => (
                <button
                  key={conta.email}
                  type="button"
                  onClick={() => {
                    setEmail(conta.email);
                    setPassword('123456');
                    setErro(null);
                  }}
                  className="rounded-lg bg-fundo-claro px-2.5 py-1 text-xs font-semibold text-primaria-escura hover:bg-primaria/15"
                >
                  {conta.label}
                </button>
              ))}
            </div>
          </div>
        ) : null}
      </Card>
    </div>
  );
}
