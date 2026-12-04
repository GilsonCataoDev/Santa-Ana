import { createContext, useContext } from 'react';
import type { Tables } from '@santa-ana/shared';

export type FilialRow = Tables<'filial'>;

export interface FilialContextValue {
  filiais: FilialRow[];
  filialSelecionada: FilialRow | null;
  selecionarFilial: (filialId: string) => void;
  carregando: boolean;
  erro: string | null;
}

export const FilialContext = createContext<FilialContextValue | null>(null);

export function useFilial(): FilialContextValue {
  const ctx = useContext(FilialContext);
  if (!ctx) {
    throw new Error('useFilial deve ser usado dentro de FilialProvider.');
  }
  return ctx;
}
