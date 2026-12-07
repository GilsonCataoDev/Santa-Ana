import { createContext, useContext } from 'react';
import type { Session } from '@supabase/supabase-js';
import type { Tables } from '@santa-ana/shared';

export type ClienteRow = Tables<'cliente'>;

export interface ClienteAuthContextValue {
  session: Session | null;
  perfil: ClienteRow | null;
  carregando: boolean;
  recarregarPerfil: () => Promise<void>;
  sair: () => Promise<void>;
}

export const ClienteAuthContext = createContext<ClienteAuthContextValue | null>(null);

export function useClienteAuth(): ClienteAuthContextValue {
  const ctx = useContext(ClienteAuthContext);
  if (!ctx) {
    throw new Error('useClienteAuth deve ser usado dentro de ClienteAuthProvider.');
  }
  return ctx;
}
