import { useEffect, useMemo, useState, type ReactNode } from 'react';
import {
  SacolaContext,
  type CatalogoProdutoRow,
  type ItemSacola,
  type ResultadoAdicionarSacola,
} from './sacola-context';

const STORAGE_KEY = 'santa-ana:sacola-v1';

interface EstadoSacola {
  filialId: string | null;
  itens: ItemSacola[];
}

function lerSacolaInicial(): EstadoSacola {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { filialId: null, itens: [] };
    const parsed = JSON.parse(raw) as Partial<EstadoSacola>;
    if (!Array.isArray(parsed.itens)) return { filialId: null, itens: [] };
    return {
      filialId: typeof parsed.filialId === 'string' ? parsed.filialId : null,
      itens: parsed.itens,
    };
  } catch {
    return { filialId: null, itens: [] };
  }
}

export function SacolaProvider({ children }: { children: ReactNode }) {
  const [estado, setEstado] = useState<EstadoSacola>(lerSacolaInicial);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(estado));
    } catch {
      // ignora indisponibilidade de localStorage
    }
  }, [estado]);

  const adicionarItem = (
    produto: CatalogoProdutoRow,
    qtd = 1,
    substituirFilial = false,
  ): ResultadoAdicionarSacola => {
    if (
      estado.itens.length > 0 &&
      estado.filialId &&
      estado.filialId !== produto.filial_id &&
      !substituirFilial
    ) {
      return { adicionado: false, conflitoFilial: true };
    }

    const precoUnit = produto.preco_promo ?? produto.preco;

    setEstado((atual) => {
      const mesmaFilial = atual.filialId === produto.filial_id;
      const baseItens = mesmaFilial ? atual.itens : [];
      const existente = baseItens.find((i) => i.produtoId === produto.produto_id);

      if (existente) {
        return {
          filialId: produto.filial_id,
          itens: baseItens.map((i) =>
            i.produtoId === produto.produto_id
              ? {
                  ...i,
                  qtd: Math.min(produto.qtd, i.qtd + qtd),
                  maxQtd: produto.qtd,
                  precoUnit,
                }
              : i,
          ),
        };
      }

      return {
        filialId: produto.filial_id,
        itens: [
          ...baseItens,
          {
            produtoId: produto.produto_id,
            nome: produto.nome,
            marca: produto.marca,
            precoUnit,
            qtd: Math.min(produto.qtd, Math.max(1, qtd)),
            maxQtd: produto.qtd,
            exigeReceita: produto.exige_receita,
          },
        ],
      };
    });

    return { adicionado: true };
  };

  const alterarQtd = (produtoId: string, novaQtd: number) => {
    setEstado((atual) => {
      if (novaQtd <= 0) {
        const restantes = atual.itens.filter((i) => i.produtoId !== produtoId);
        return {
          filialId: restantes.length > 0 ? atual.filialId : null,
          itens: restantes,
        };
      }

      return {
        ...atual,
        itens: atual.itens.map((i) =>
          i.produtoId === produtoId ? { ...i, qtd: Math.min(i.maxQtd, novaQtd) } : i,
        ),
      };
    });
  };

  const removerItem = (produtoId: string) => {
    alterarQtd(produtoId, 0);
  };

  const limparSacola = () => {
    setEstado({ filialId: null, itens: [] });
  };

  const { totalItens, subtotal, exigeReceita } = useMemo(() => {
    let totalQtd = 0;
    let totalValor = 0;
    let receita = false;
    for (const item of estado.itens) {
      totalQtd += item.qtd;
      totalValor += item.precoUnit * item.qtd;
      if (item.exigeReceita) receita = true;
    }
    return {
      totalItens: totalQtd,
      subtotal: Math.round(totalValor * 100) / 100,
      exigeReceita: receita,
    };
  }, [estado.itens]);

  return (
    <SacolaContext.Provider
      value={{
        filialSacolaId: estado.filialId,
        itens: estado.itens,
        totalItens,
        subtotal,
        exigeReceita,
        adicionarItem,
        alterarQtd,
        removerItem,
        limparSacola,
      }}
    >
      {children}
    </SacolaContext.Provider>
  );
}
