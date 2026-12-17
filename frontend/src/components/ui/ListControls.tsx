import { useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { Button } from './Button';
import { controlClass } from './Field';

/** Buscador de un listado: aplica el texto 300 ms después de dejar de escribir. */
export function SearchBar({
  value,
  onChange,
  placeholder,
  label,
  children,
}: {
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
  label: string;
  /** Filtros adicionales junto al buscador */
  children?: ReactNode;
}) {
  const [text, setText] = useState(value);
  // Si el valor cambia desde fuera (p. ej. al navegar), se sincroniza durante el render.
  const [lastValue, setLastValue] = useState(value);
  if (value !== lastValue) {
    setLastValue(value);
    setText(value);
  }
  useEffect(() => {
    if (text === value) return;
    const timer = setTimeout(() => onChange(text), 300);
    return () => clearTimeout(timer);
  }, [text, value, onChange]);

  return (
    <form
      role="search"
      className="flex flex-col gap-3 border-b border-line p-4 sm:flex-row sm:items-center"
      onSubmit={(e) => {
        e.preventDefault();
        onChange(text);
      }}
    >
      <label className="sr-only" htmlFor="list-search">
        {label}
      </label>
      <input
        id="list-search"
        type="search"
        className={`${controlClass} sm:max-w-xs`}
        placeholder={placeholder}
        value={text}
        onChange={(e) => setText(e.target.value)}
      />
      {children}
    </form>
  );
}

export function Pagination({
  page,
  totalPages,
  total,
  onPage,
}: {
  page: number;
  totalPages: number;
  total: number;
  onPage: (page: number) => void;
}) {
  return (
    <nav
      aria-label="Paginación"
      className="flex items-center justify-between gap-3 border-t border-line px-4 py-3 text-sm text-ink-muted"
    >
      <p>
        {total} {total === 1 ? 'resultado' : 'resultados'} · página {page} de {totalPages}
      </p>
      <div className="flex gap-2">
        <Button variant="secondary" size="sm" disabled={page <= 1} onClick={() => onPage(page - 1)}>
          Anterior
        </Button>
        <Button
          variant="secondary"
          size="sm"
          disabled={page >= totalPages}
          onClick={() => onPage(page + 1)}
        >
          Siguiente
        </Button>
      </div>
    </nav>
  );
}
