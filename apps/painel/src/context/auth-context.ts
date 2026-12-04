import { createContext, useContext } from 'react';
import type { Session } from '@supabase/supabase-js';
import type { Tables } from '@santa-ana/shared';

export type UsuarioLojaRow = Tables<'usuario_loja'>;

export interface AuthContextValue {
  session: Session | null;
  usuarioLoja: UsuarioLojaRow | null;
  carregando: boolean;
  sair: () => Promise<void>;
}

export const AuthContext = createContext<AuthContextValue | null>(null);

export function useAuthPainel(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuthPainel deve ser usado dentro de AuthProvider.');
  }
  return ctx;
}
