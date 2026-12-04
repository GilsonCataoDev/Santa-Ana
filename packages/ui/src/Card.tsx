import type { HTMLAttributes } from 'react';

export type CardProps = HTMLAttributes<HTMLDivElement>;

/** Cartão de superfície com borda suave e sombra discreta. */
export function Card({ className = '', ...props }: CardProps) {
  return (
    <div
      className={`rounded-2xl border border-primaria/10 bg-white p-4 shadow-sm ${className}`.trim()}
      {...props}
    />
  );
}
