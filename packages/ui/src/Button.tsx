import type { ButtonHTMLAttributes } from 'react';

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variante?: 'primaria' | 'secundaria' | 'fantasma' | 'alerta';
  tamanho?: 'sm' | 'md' | 'lg';
}

const CLASSES_VARIANTE: Record<NonNullable<ButtonProps['variante']>, string> = {
  primaria: 'bg-primaria text-white hover:bg-primaria-escura',
  secundaria: 'bg-fundo-claro text-primaria-escura hover:bg-primaria/15',
  fantasma: 'bg-transparent text-primaria-escura hover:bg-fundo-claro',
  alerta: 'bg-alerta text-white hover:bg-alerta/90',
};

const CLASSES_TAMANHO: Record<NonNullable<ButtonProps['tamanho']>, string> = {
  sm: 'px-3 py-1.5 text-sm',
  md: 'px-4 py-2.5 text-sm',
  lg: 'px-5 py-3 text-base',
};

/** Botão base da Farmácia Santa Ana. */
export function Button({
  variante = 'primaria',
  tamanho = 'md',
  type = 'button',
  className = '',
  disabled,
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      disabled={disabled}
      className={`inline-flex items-center justify-center gap-2 rounded-xl font-titulo font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primaria focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 ${CLASSES_VARIANTE[variante]} ${CLASSES_TAMANHO[tamanho]} ${className}`.trim()}
      {...props}
    />
  );
}
