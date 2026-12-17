import { cloneElement, isValidElement, useId } from 'react';
import type { ReactElement, ReactNode } from 'react';

export const controlClass =
  'block w-full rounded-control border border-line-strong bg-surface px-3 h-10 text-sm text-ink placeholder:text-ink-muted/70 ' +
  'aria-[invalid=true]:border-danger-700 disabled:bg-canvas disabled:text-ink-muted';

interface FieldProps {
  label: string;
  /** Mensaje de error del campo (cliente o servidor) */
  error?: string;
  hint?: ReactNode;
  required?: boolean;
  className?: string;
  /** Un único control: <input>, <select> o <textarea> */
  children: ReactElement<Record<string, unknown>>;
}

/**
 * Etiqueta + control + ayuda + error, conectados con id/aria-describedby
 * para que el lector de pantalla anuncie el error junto al campo.
 */
export function Field({ label, error, hint, required, className = '', children }: FieldProps) {
  const id = useId();
  const hintId = hint ? `${id}-hint` : undefined;
  const errorId = error ? `${id}-error` : undefined;
  const describedBy = [hintId, errorId].filter(Boolean).join(' ') || undefined;

  const control = isValidElement(children)
    ? cloneElement(children, {
        id,
        'aria-invalid': error ? true : undefined,
        'aria-describedby': describedBy,
        'aria-required': required || undefined,
      })
    : children;

  return (
    <div className={className}>
      <label htmlFor={id} className="mb-1.5 block text-sm font-medium text-ink">
        {label}
        {required && (
          <span className="text-danger-700" aria-hidden="true">
            {' '}
            *
          </span>
        )}
      </label>
      {control}
      {hint && (
        <p id={hintId} className="mt-1.5 text-xs text-ink-muted">
          {hint}
        </p>
      )}
      {error && (
        <p id={errorId} className="mt-1.5 text-sm text-danger-700">
          {error}
        </p>
      )}
    </div>
  );
}
