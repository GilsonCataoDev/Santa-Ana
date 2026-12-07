import { useEffect, useState } from 'react';
import { Button } from '@santa-ana/ui';
import { ClienteView } from './components/ClienteView.tsx';
import { PainelView } from './components/PainelView.tsx';
import { DemoProvider } from './store/DemoProvider.tsx';
import { useDemo } from './store/demo-context.ts';

type ModoVisao = 'lado-a-lado' | 'cliente' | 'painel';

function resolverVisaoInicial(): ModoVisao {
  const hash = window.location.hash.replace('#', '');
  if (hash === 'cliente' || hash === 'painel' || hash === 'lado-a-lado') {
    return hash;
  }
  return window.innerWidth >= 1024 ? 'lado-a-lado' : 'cliente';
}

function ShowcaseShell() {
  const { resetarDemo } = useDemo();
  const [modo, setModo] = useState<ModoVisao>(resolverVisaoInicial);
  const [mostrarGuia, setMostrarGuia] = useState(true);

  useEffect(() => {
    const onHashChange = () => {
      const hash = window.location.hash.replace('#', '');
      if (hash === 'cliente' || hash === 'painel' || hash === 'lado-a-lado') {
        setModo(hash);
      }
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  function trocarModo(novo: ModoVisao) {
    setModo(novo);
    window.history.replaceState(null, '', `#${novo}`);
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#F1F5F9]">
      {/* Barra superior da demonstração */}
      <header className="bg-white border-b border-slate-200 sticky top-0 z-30">
        <div className="max-w-[1440px] mx-auto px-4 py-2.5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-[var(--color-primaria)] text-white flex items-center justify-center font-bold text-lg">
              +
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-sm sm:text-base font-bold text-slate-900">
                  Farmácia Santa Ana — Demonstração Interativa
                </h1>
                <span className="px-2 py-0.5 rounded-full bg-blue-50 text-[var(--color-primaria)] text-[11px] font-bold">
                  Demo ao vivo • Dados no navegador
                </span>
              </div>
              <p className="text-[11px] text-slate-500">
                Ribeirão-PE e Garanhuns-PE • App PWA do Cliente + Painel Balcão / Farmacêutico /
                Entregador
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex rounded-xl bg-slate-100 p-1">
              {(
                [
                  ['lado-a-lado', '📱 + 🖥 Lado a Lado'],
                  ['cliente', '📱 App Cliente'],
                  ['painel', '🖥 Painel Farmácia'],
                ] as const
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => trocarModo(id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                    modo === id
                      ? 'bg-white text-[var(--color-primaria)] shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            <Button tamanho="sm" variante="secundaria" onClick={() => resetarDemo()}>
              ↺ Resetar Demo
            </Button>
          </div>
        </div>

        {mostrarGuia && (
          <div className="bg-[var(--color-fundo-claro)] border-t border-blue-200">
            <div className="max-w-[1440px] mx-auto px-4 py-2 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-700">
              <p>
                <strong>Roteiro rápido (2 min):</strong> (1) No App Cliente, busque{' '}
                <em>Losartana</em> ou <em>Dipirona</em> e finalize via Pix • (2) Clique em{' '}
                <strong>Simular Pix pago</strong> e <strong>Usar receita exemplo</strong> • (3) No
                Painel, troque o papel para <strong>Farmacêutico</strong>, valide a receita e veja o
                Kanban + resumo <strong>PDV A7Pharma</strong>.
              </p>
              <button
                type="button"
                onClick={() => setMostrarGuia(false)}
                className="text-[11px] font-bold text-[var(--color-primaria)] hover:underline cursor-pointer shrink-0"
              >
                Ocultar dica ✕
              </button>
            </div>
          </div>
        )}
      </header>

      {/* Palco principal */}
      <main className="flex-1 max-w-[1440px] w-full mx-auto p-4">
        {modo === 'lado-a-lado' && (
          <div className="grid grid-cols-1 xl:grid-cols-[430px_minmax(0,1fr)] gap-5 items-start">
            <section aria-label="App do Cliente" className="space-y-2">
              <div className="flex items-center justify-between px-1">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  1. Experiência do Cliente (PWA)
                </span>
                <span className="text-[11px] text-slate-400">Sincronizado em tempo real</span>
              </div>
              <ClienteView modoCompacto />
            </section>

            <section aria-label="Painel da Farmácia" className="space-y-2 min-w-0">
              <div className="flex items-center justify-between px-1">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  2. Painel da Farmácia (Balcão, Farmacêutico & Entrega)
                </span>
                <span className="text-[11px] text-slate-400">Alarme + A7Pharma CSV</span>
              </div>
              <PainelView />
            </section>
          </div>
        )}

        {modo === 'cliente' && <ClienteView modoCompacto={false} />}
        {modo === 'painel' && <PainelView />}
      </main>
    </div>
  );
}

export function App() {
  return (
    <DemoProvider>
      <ShowcaseShell />
    </DemoProvider>
  );
}
