import { createContext, useContext } from 'react';
import type { Tables } from '@santa-ana/shared';

export type CatalogoProdutoRow = Tables<'catalogo_filial'>;

export interface ItemSacola {
  produtoId: string;
  nome: string;
  marca: string;
  precoUnit: number;
  qtd: number;
  maxQtd: number;
  exigeReceita: boolean;
}

export interface ResultadoAdicionarSacola {
  adicionado: boolean;
  conflitoFilial?: boolean;
}

export interface SacolaContextValue {
  filialSacolaId: string | null;
  itens: ItemSacola[];
  totalItens: number;
  subtotal: number;
  exigeReceita: boolean;
  adicionarItem: (
    produto: CatalogoProdutoRow,
    qtd?: number,
    substituirFilial?: boolean,
  ) => ResultadoAdicionarSacola;
  alterarQtd: (produtoId: string, novaQtd: number) => void;
  removerItem: (produtoId: string) => void;
  limparSacola: () => void;
}

export const SacolaContext = createContext<SacolaContextValue | null>(null);

export function useSacola(): SacolaContextValue {
  const ctx = useContext(SacolaContext);
  if (!ctx) {
    throw new Error('useSacola deve ser usado dentro de SacolaProvider.');
  }
  return ctx;
}
