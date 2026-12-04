import { useEffect, useState, type ReactNode } from 'react';
import type { Session } from '@supabase/supabase-js';
import { supabase } from '../lib/supabase';
import { AuthContext, type UsuarioLojaRow } from './auth-context';

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [usuarioLoja, setUsuarioLoja] = useState<UsuarioLojaRow | null>(null);
  const [carregando, setCarregando] = useState(true);

  useEffect(() => {
    let ativo = true;

    const carregarUsuarioLoja = async (userId: string | undefined) => {
      if (!userId) {
        if (ativo) setUsuarioLoja(null);
        return;
      }

      const { data } = await supabase
        .from('usuario_loja')
        .select('*')
        .eq('id', userId)
        .maybeSingle();

      if (ativo) setUsuarioLoja(data ?? null);
    };

    supabase.auth.getSession().then(async ({ data }) => {
      if (!ativo) return;
      setSession(data.session);
      await carregarUsuarioLoja(data.session?.user.id);
      if (ativo) setCarregando(false);
    });

    const { data: listener } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession);
      void carregarUsuarioLoja(nextSession?.user.id);
    });

    return () => {
      ativo = false;
      listener.subscription.unsubscribe();
    };
  }, []);

  const sair = async () => {
    await supabase.auth.signOut();
    setUsuarioLoja(null);
  };

  return (
    <AuthContext.Provider value={{ session, usuarioLoja, carregando, sair }}>
      {children}
    </AuthContext.Provider>
  );
}
