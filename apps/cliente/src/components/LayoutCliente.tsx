import { NavLink, Outlet } from 'react-router-dom';
import { Badge } from '@santa-ana/ui';
import { useFilial } from '../context/filial-context';

const NAV_ITENS = [
  { to: '/', label: 'Início', end: true },
  { to: '/busca', label: 'Busca', end: false },
  { to: '/sacola', label: 'Sacola', end: false },
  { to: '/pedidos', label: 'Pedidos', end: false },
  { to: '/perfil', label: 'Perfil', end: false },
];

export function LayoutCliente() {
  const { filialSelecionada } = useFilial();

  return (
    <div className="mx-auto flex min-h-dvh max-w-lg flex-col bg-fundo-claro shadow-sm">
      <header className="sticky top-0 z-20 bg-primaria px-4 py-3 text-white shadow-sm">
        <div className="flex items-center justify-between gap-2">
          <div>
            <p className="font-titulo text-lg font-bold leading-tight">Farmácia Santa Ana</p>
            <p className="text-xs text-white/80">Delivery próprio com cuidado farmacêutico</p>
          </div>
          {filialSelecionada ? (
            <Badge className="shrink-0 bg-white/15 text-white">{filialSelecionada.cidade}</Badge>
          ) : null}
        </div>
      </header>

      <main className="flex-1 px-4 pb-24 pt-4">
        <Outlet />
      </main>

      <nav
        aria-label="Navegação principal"
        className="fixed bottom-0 left-1/2 z-20 flex w-full max-w-lg -translate-x-1/2 border-t border-primaria/15 bg-white/95 px-2 py-2 backdrop-blur"
      >
        {NAV_ITENS.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.end}
            className={({ isActive }) =>
              `flex flex-1 flex-col items-center justify-center rounded-xl py-1.5 text-xs font-semibold transition-colors ${
                isActive ? 'bg-fundo-claro text-primaria' : 'text-slate-500 hover:text-primaria'
              }`
            }
          >
            <span>{item.label}</span>
          </NavLink>
        ))}
      </nav>
    </div>
  );
}
