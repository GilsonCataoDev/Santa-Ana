import { useCallback, useEffect, useState, type ReactNode } from 'react';
import type { Session } from '@supabase/supabase-js';
import { supabase } from '../lib/supabase';
import { ClienteAuthContext, type ClienteRow } from './cliente-auth-context';

export function ClienteAuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [perfil, setPerfil] = useState<ClienteRow | null>(null);
  const [carregando, setCarregando] = useState(true);

  const carregarPerfil = useCallback(async (userId: string | undefined) => {
    if (!userId) {
      setPerfil(null);
      return;
    }

    const { data } = await supabase.from('cliente').select('*').eq('id', userId).maybeSingle();

    setPerfil(data ?? null);
  }, []);

  useEffect(() => {
    let ativo = true;

    supabase.auth.getSession().then(async ({ data }) => {
      if (!ativo) return;
      setSession(data.session);
      await carregarPerfil(data.session?.user.id);
      if (ativo) setCarregando(false);
    });

    const { data: listener } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession);
      void carregarPerfil(nextSession?.user.id);
    });

    return () => {
      ativo = false;
      listener.subscription.unsubscribe();
    };
  }, [carregarPerfil]);

  const recarregarPerfil = useCallback(async () => {
    await carregarPerfil(session?.user.id);
  }, [carregarPerfil, session?.user.id]);

  const sair = async () => {
    await supabase.auth.signOut();
    setPerfil(null);
  };

  return (
    <ClienteAuthContext.Provider value={{ session, perfil, carregando, recarregarPerfil, sair }}>
      {children}
    </ClienteAuthContext.Provider>
  );
}
