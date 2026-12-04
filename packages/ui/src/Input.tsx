import { useId, type InputHTMLAttributes } from 'react';

export interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  erro?: string;
  dica?: string;
}

/** Campo de entrada com rótulo, dica e estado de erro acessíveis. */
export function Input({ label, erro, dica, id, className = '', ...props }: InputProps) {
  const generatedId = useId();
  const inputId = id ?? generatedId;

  return (
    <div className="flex flex-col gap-1.5">
      {label ? (
        <label htmlFor={inputId} className="text-sm font-semibold text-primaria-escura">
          {label}
        </label>
      ) : null}
      <input
        id={inputId}
        aria-invalid={erro ? true : undefined}
        className={`w-full rounded-xl border bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 transition focus:outline-none focus:ring-2 ${
          erro
            ? 'border-alerta focus:border-alerta focus:ring-alerta/20'
            : 'border-slate-200 focus:border-primaria focus:ring-primaria/20'
        } ${className}`.trim()}
        {...props}
      />
      {erro ? (
        <p className="text-xs font-medium text-alerta">{erro}</p>
      ) : dica ? (
        <p className="text-xs text-slate-500">{dica}</p>
      ) : null}
    </div>
  );
}
