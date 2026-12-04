import type { HTMLAttributes } from 'react';

export interface BadgeProps extends HTMLAttributes<HTMLSpanElement> {
  variante?: 'primaria' | 'sucesso' | 'alerta' | 'neutro';
}

const CLASSES_VARIANTE: Record<NonNullable<BadgeProps['variante']>, string> = {
  primaria: 'bg-fundo-claro text-primaria-escura',
  sucesso: 'bg-sucesso/15 text-sucesso',
  alerta: 'bg-alerta/15 text-alerta',
  neutro: 'bg-slate-100 text-slate-700',
};

/** Etiqueta de status ou categoria. */
export function Badge({ variante = 'primaria', className = '', ...props }: BadgeProps) {
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ${CLASSES_VARIANTE[variante]} ${className}`.trim()}
      {...props}
    />
  );
}
