import { useCallback } from 'react';
import type { FieldValues, Path, UseFormSetError } from 'react-hook-form';
import { useSearchParams } from 'react-router';
import { ApiError } from '../api/client';

/**
 * Estado de un listado (página, búsqueda y filtros) guardado en la URL:
 * se puede recargar o compartir el enlace sin perder el filtro.
 */
export function useListParams<K extends string>(filterKeys: readonly K[] = []) {
  const [params, setParams] = useSearchParams();
  const page = Math.max(1, Number(params.get('page')) || 1);
  const search = params.get('q') ?? '';
  const filters = Object.fromEntries(filterKeys.map((k) => [k, params.get(k) ?? ''])) as Record<
    K,
    string
  >;

  const update = useCallback(
    (changes: Record<string, string | number | undefined>) => {
      setParams(
        (prev) => {
          const next = new URLSearchParams(prev);
          for (const [key, value] of Object.entries(changes)) {
            if (value === undefined || value === '' || (key === 'page' && value === 1)) next.delete(key);
            else next.set(key, String(value));
          }
          // Cambiar búsqueda o filtros vuelve a la primera página.
          if (!('page' in changes)) next.delete('page');
          return next;
        },
        { replace: true },
      );
    },
    [setParams],
  );

  return {
    page,
    search,
    filters,
    setPage: useCallback((p: number) => update({ page: p }), [update]),
    setSearch: useCallback((q: string) => update({ q }), [update]),
    setFilter: useCallback((key: K, value: string) => update({ [key]: value }), [update]),
  };
}

/**
 * Lleva los errores de validación de la API (400 con details por campo) a los campos
 * del formulario. Devuelve true si pudo asignar alguno.
 */
export function applyServerErrors<T extends FieldValues>(
  error: unknown,
  setError: UseFormSetError<T>,
  fields: readonly string[],
): boolean {
  if (!(error instanceof ApiError)) return false;
  let applied = false;
  for (const fe of error.fieldErrors) {
    const root = fe.field.split('.')[0];
    if (fields.includes(root)) {
      setError(root as Path<T>, { type: 'server', message: fe.errors[0] });
      applied = true;
    }
  }
  return applied;
}
