import type { ReactNode } from 'react';
import type { OrderStatus } from '../../api/types';
import { STATUS_LABEL } from '../../lib/format';

type Tone = 'neutral' | 'brand' | 'ok' | 'warn' | 'danger' | 'info';

const TONES: Record<Tone, string> = {
  neutral: 'bg-line/70 text-ink-muted',
  brand: 'bg-brand-50 text-brand-700',
  ok: 'bg-ok-50 text-ok-700',
  warn: 'bg-warn-50 text-warn-800',
  danger: 'bg-danger-50 text-danger-700',
  info: 'bg-info-50 text-info-800',
};

export function Badge({ tone = 'neutral', children }: { tone?: Tone; children: ReactNode }) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium whitespace-nowrap ${TONES[tone]}`}
    >
      {children}
    </span>
  );
}

const STATUS_TONE: Record<OrderStatus, Tone> = {
  PENDIENTE: 'warn',
  CONFIRMADO: 'info',
  ENTREGADO: 'ok',
  CANCELADO: 'neutral',
};

export function StatusBadge({ status }: { status: OrderStatus }) {
  return (
    <Badge tone={STATUS_TONE[status]}>
      <span className="size-1.5 rounded-full bg-current" aria-hidden="true" />
      {STATUS_LABEL[status]}
    </Badge>
  );
}

/** Cantidad en stock con aviso si está en el mínimo o por debajo. */
export function StockBadge({ stock, minStock }: { stock: number; minStock: number }) {
  if (stock === 0) return <Badge tone="danger">Agotado</Badge>;
  if (stock <= minStock) return <Badge tone="warn">Stock bajo</Badge>;
  return null;
}
