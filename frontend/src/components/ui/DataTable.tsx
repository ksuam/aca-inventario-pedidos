import type { ReactNode } from 'react';

export interface Column<T> {
  header: string;
  cell: (row: T) => ReactNode;
  /** Clases para alinear (p. ej. "text-right") */
  className?: string;
  /** En móvil se muestra como título de la tarjeta */
  primary?: boolean;
  /** Ocultar en móvil (información secundaria) */
  hideOnMobile?: boolean;
}

/**
 * Tabla semántica en pantallas medianas y grandes; en móvil cada fila se
 * convierte en una tarjeta (lista) para evitar el desplazamiento horizontal.
 */
export function DataTable<T>({
  caption,
  columns,
  rows,
  rowKey,
}: {
  caption: string;
  columns: Column<T>[];
  rows: T[];
  rowKey: (row: T) => string | number;
}) {
  const primary = columns.find((c) => c.primary) ?? columns[0];
  return (
    <>
      <div className="hidden overflow-x-auto md:block">
        <table className="w-full text-left text-sm">
          <caption className="sr-only">{caption}</caption>
          <thead>
            <tr className="border-b border-line text-xs tracking-wide text-ink-muted uppercase">
              {columns.map((c) => (
                <th key={c.header} scope="col" className={`px-5 py-3 font-medium ${c.className ?? ''}`}>
                  {c.header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {rows.map((row) => (
              <tr key={rowKey(row)} className="hover:bg-canvas">
                {columns.map((c) => (
                  <td key={c.header} className={`px-5 py-3 align-middle ${c.className ?? ''}`}>
                    {c.cell(row)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <ul className="divide-y divide-line md:hidden" aria-label={caption}>
        {rows.map((row) => (
          <li key={rowKey(row)} className="px-4 py-3">
            <div className="mb-1.5 font-medium">{primary.cell(row)}</div>
            <dl className="grid grid-cols-2 gap-x-4 gap-y-1 text-sm">
              {columns
                .filter((c) => c !== primary && !c.hideOnMobile)
                .map((c) => (
                  <div key={c.header} className="contents">
                    <dt className="text-ink-muted">{c.header}</dt>
                    <dd className="text-right">{c.cell(row)}</dd>
                  </div>
                ))}
            </dl>
          </li>
        ))}
      </ul>
    </>
  );
}
