import { useMemo, useState, type ReactNode } from 'react';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '../lib/supabase';
import { FilialContext, type FilialRow } from './filial-context';

const STORAGE_KEY = 'santa-ana:filial-id';

export function FilialProvider({ children }: { children: ReactNode }) {
  const [filialIdSalva, setFilialIdSalva] = useState<string | null>(() => {
    try {
      return localStorage.getItem(STORAGE_KEY);
    } catch {
      return null;
    }
  });

  const {
    data: filiais = [],
    isLoading,
    error,
  } = useQuery({
    queryKey: ['filiais-ativas'],
    queryFn: async (): Promise<FilialRow[]> => {
      const { data, error: dbError } = await supabase
        .from('filial')
        .select('*')
        .eq('ativa', true)
        .order('nome');

      if (dbError) throw dbError;
      return data ?? [];
    },
  });

  const filialSelecionada = useMemo(() => {
    if (filiais.length === 0) return null;
    return filiais.find((f) => f.id === filialIdSalva) ?? filiais[0];
  }, [filiais, filialIdSalva]);

  const selecionarFilial = (filialId: string) => {
    setFilialIdSalva(filialId);
    try {
      localStorage.setItem(STORAGE_KEY, filialId);
    } catch {
      // ignora indisponibilidade de localStorage
    }
  };

  return (
    <FilialContext.Provider
      value={{
        filiais,
        filialSelecionada,
        selecionarFilial,
        carregando: isLoading,
        erro: error instanceof Error ? error.message : null,
      }}
    >
      {children}
    </FilialContext.Provider>
  );
}
