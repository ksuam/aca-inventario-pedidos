import type { ReactNode } from 'react';
import { ApiError } from '../../api/client';
import { Button, Spinner } from './Button';

export function LoadingState({ label = 'Cargando…' }: { label?: string }) {
  return (
    <div role="status" className="flex items-center justify-center gap-3 py-12 text-sm text-ink-muted">
      <Spinner className="size-5 text-brand-600" />
      {label}
    </div>
  );
}

export function EmptyState({
  title,
  description,
  action,
}: {
  title: string;
  description?: string;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center gap-2 px-4 py-12 text-center">
      <svg viewBox="0 0 48 48" className="mb-1 size-10 text-line-strong" aria-hidden="true">
        <rect x="6" y="14" width="36" height="26" rx="3" fill="none" stroke="currentColor" strokeWidth="2.5" />
        <path d="M6 22h36M18 8h12" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />
      </svg>
      <p className="font-medium text-ink">{title}</p>
      {description && <p className="max-w-sm text-sm text-ink-muted">{description}</p>}
      {action && <div className="mt-2">{action}</div>}
    </div>
  );
}

/** Mensaje de error de una carga o acción, con reintento opcional. */
export function ErrorState({ error, onRetry }: { error: unknown; onRetry?: () => void }) {
  return (
    <div role="alert" className="m-4 rounded-control border border-danger-700/30 bg-danger-50 p-4 text-sm">
      <p className="font-medium text-danger-700">{errorMessage(error)}</p>
      {onRetry && (
        <Button variant="secondary" size="sm" className="mt-3" onClick={onRetry}>
          Reintentar
        </Button>
      )}
    </div>
  );
}

/** Texto legible para cualquier error (de la API o inesperado). */
export function errorMessage(error: unknown): string {
  if (error instanceof ApiError) {
    if (error.status === 403) return 'No tienes permiso para realizar esta acción.';
    if (error.status >= 500) return 'El servidor tuvo un problema. Inténtalo de nuevo en un momento.';
    return error.message;
  }
  return 'Ocurrió un error inesperado.';
}
