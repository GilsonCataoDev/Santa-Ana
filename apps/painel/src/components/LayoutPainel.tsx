import { Link, NavLink, Outlet } from 'react-router-dom';
import { Badge, Button } from '@santa-ana/ui';
import { useAuthPainel } from '../context/auth-context';

const MENU_ITENS = [
  { to: '/pedidos', label: 'Pedidos' },
  { to: '/receitas', label: 'Receitas' },
  { to: '/produtos', label: 'Produtos' },
  { to: '/entregadores', label: 'Entregadores' },
  { to: '/loja', label: 'Loja e Relatório' },
];

export function LayoutPainel() {
  const { usuarioLoja, session, sair } = useAuthPainel();

  return (
    <div className="flex min-h-dvh bg-fundo-claro">
      <aside className="flex w-64 shrink-0 flex-col justify-between bg-primaria-escura p-5 text-white">
        <div className="flex flex-col gap-6">
          <div>
            <p className="font-titulo text-lg font-bold leading-tight">Farmácia Santa Ana</p>
            <p className="text-xs text-white/70">Painel operacional da loja</p>
          </div>

          <nav aria-label="Menu do painel" className="flex flex-col gap-1.5">
            {MENU_ITENS.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) =>
                  `rounded-xl px-3.5 py-2.5 text-sm font-semibold transition ${
                    isActive
                      ? 'bg-primaria text-white'
                      : 'text-white/80 hover:bg-white/10 hover:text-white'
                  }`
                }
              >
                {item.label}
              </NavLink>
            ))}
          </nav>
        </div>

        <div className="flex flex-col gap-2 rounded-2xl bg-white/10 p-3.5 text-xs">
          {usuarioLoja ? (
            <>
              <p className="font-titulo text-sm font-semibold">{usuarioLoja.nome}</p>
              <Badge className="w-fit bg-white/20 text-white">{usuarioLoja.papel}</Badge>
              <Button
                variante="secundaria"
                tamanho="sm"
                className="mt-1 w-full"
                onClick={() => void sair()}
              >
                Sair
              </Button>
            </>
          ) : session ? (
            <>
              <p className="text-white/85">Sessão ativa sem vínculo em usuario_loja.</p>
              <Button
                variante="secundaria"
                tamanho="sm"
                className="mt-1 w-full"
                onClick={() => void sair()}
              >
                Sair
              </Button>
            </>
          ) : (
            <>
              <p className="text-white/80">Não autenticado</p>
              <Link to="/login">
                <Button variante="secundaria" tamanho="sm" className="w-full">
                  Entrar
                </Button>
              </Link>
            </>
          )}
        </div>
      </aside>

      <main className="flex-1 overflow-x-auto p-6">
        <Outlet />
      </main>
    </div>
  );
}
