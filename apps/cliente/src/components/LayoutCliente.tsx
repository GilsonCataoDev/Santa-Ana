import { useEffect, useState } from 'react';
import { NavLink, Outlet } from 'react-router-dom';
import { limparDigitos } from '@santa-ana/shared';
import { Badge } from '@santa-ana/ui';
import { useFilial } from '../context/filial-context';
import { useSacola } from '../context/sacola-context';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

const NAV_ITENS = [
  { to: '/', label: 'Início', end: true },
  { to: '/busca', label: 'Busca', end: false },
  { to: '/sacola', label: 'Sacola', end: false },
  { to: '/pedidos', label: 'Pedidos', end: false },
  { to: '/perfil', label: 'Perfil', end: false },
];

export function LayoutCliente() {
  const { filialSelecionada } = useFilial();
  const { totalItens } = useSacola();
  const [promptInstalacao, setPromptInstalacao] = useState<BeforeInstallPromptEvent | null>(null);
  const [bannerDispensado, setBannerDispensado] = useState(false);

  useEffect(() => {
    const aoPrompt = (event: Event) => {
      event.preventDefault();
      setPromptInstalacao(event as BeforeInstallPromptEvent);
    };
    window.addEventListener('beforeinstallprompt', aoPrompt);
    return () => window.removeEventListener('beforeinstallprompt', aoPrompt);
  }, []);

  const aoInstalarPwa = async () => {
    if (!promptInstalacao) return;
    await promptInstalacao.prompt();
    const escolha = await promptInstalacao.userChoice;
    if (escolha.outcome === 'accepted') {
      setPromptInstalacao(null);
    }
  };

  const horarios = (filialSelecionada?.horarios ?? null) as {
    seg_sab?: string;
    dom?: string;
  } | null;

  const whatsappUrl = filialSelecionada
    ? `https://wa.me/${limparDigitos(filialSelecionada.whatsapp)}?text=${encodeURIComponent(
        `Olá! Vim pelo app da ${filialSelecionada.nome}.`,
      )}`
    : null;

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

      <main className="flex-1 px-4 pt-4">
        {promptInstalacao && !bannerDispensado ? (
          <div className="mb-4 flex items-center justify-between gap-2 rounded-2xl border border-primaria/20 bg-white p-3 text-xs shadow-sm">
            <div>
              <p className="font-titulo font-bold text-primaria-escura">
                Instalar app Farmácia Santa Ana
              </p>
              <p className="text-slate-600">Acesse rápido direto da tela inicial do celular.</p>
            </div>
            <div className="flex shrink-0 items-center gap-1.5">
              <button
                type="button"
                onClick={() => void aoInstalarPwa()}
                className="rounded-xl bg-primaria px-3 py-1.5 font-semibold text-white hover:bg-primaria-escura"
              >
                Instalar
              </button>
              <button
                type="button"
                aria-label="Dispensar"
                onClick={() => setBannerDispensado(true)}
                className="rounded-xl px-2 py-1.5 text-slate-400 hover:bg-slate-100"
              >
                ×
              </button>
            </div>
          </div>
        ) : null}
        <Outlet />
      </main>

      {filialSelecionada ? (
        <footer className="mx-4 mb-24 mt-6 rounded-2xl border border-primaria/15 bg-white p-4 text-[11px] text-slate-600 shadow-sm">
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="font-titulo text-xs font-bold text-primaria-escura">
                {filialSelecionada.nome}
              </p>
              <p className="mt-0.5">
                {filialSelecionada.endereco} · {filialSelecionada.cidade}
              </p>
            </div>
            {whatsappUrl ? (
              <a
                href={whatsappUrl}
                target="_blank"
                rel="noreferrer"
                className="shrink-0 rounded-xl bg-sucesso px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-sucesso/90"
              >
                WhatsApp da loja
              </a>
            ) : null}
          </div>

          {horarios ? (
            <p className="mt-2">
              <strong>Horário:</strong> Seg–Sáb {horarios.seg_sab ?? '07:00-21:00'} · Dom{' '}
              {horarios.dom ?? '08:00-14:00'}
            </p>
          ) : null}

          <p className="mt-1">
            <strong>CNPJ:</strong> {filialSelecionada.cnpj} · <strong>AFE:</strong>{' '}
            {filialSelecionada.afe}
          </p>
          <p className="mt-0.5">
            <strong>Farmacêutico(a) Responsável:</strong> {filialSelecionada.farmaceutico_nome} ·{' '}
            {filialSelecionada.crf}
          </p>
          <p className="mt-2 border-t border-slate-100 pt-2 text-[10px] text-slate-500">
            Medicamentos controlados não são comercializados pelo aplicativo. Antibióticos estão
            disponíveis apenas para retirada presencial mediante retenção de receita. Receitas
            enviadas são protegidas pela LGPD e descartadas automaticamente em 6 meses.
          </p>
        </footer>
      ) : (
        <div className="pb-24" />
      )}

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
              `relative flex flex-1 flex-col items-center justify-center rounded-xl py-1.5 text-xs font-semibold transition-colors ${
                isActive ? 'bg-fundo-claro text-primaria' : 'text-slate-500 hover:text-primaria'
              }`
            }
          >
            <span>{item.label}</span>
            {item.to === '/sacola' && totalItens > 0 ? (
              <span className="mt-0.5 rounded-full bg-sucesso px-1.5 py-0.2 text-[10px] font-bold text-white">
                {totalItens}
              </span>
            ) : null}
          </NavLink>
        ))}
      </nav>
    </div>
  );
}
