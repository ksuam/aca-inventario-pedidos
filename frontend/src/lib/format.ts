import type { MovementType, OrderStatus } from '../api/types';

const money = new Intl.NumberFormat('es-CO', {
  style: 'currency',
  currency: 'COP',
  minimumFractionDigits: 0,
  maximumFractionDigits: 2,
});
const dateTime = new Intl.DateTimeFormat('es-CO', { dateStyle: 'medium', timeStyle: 'short' });
const dayShort = new Intl.DateTimeFormat('es-CO', { weekday: 'short', day: 'numeric' });

/** Solo para mostrar: los cálculos de dinero se hacen en el servidor con decimales exactos. */
export const formatMoney = (value: string | number) => money.format(Number(value));
export const formatDateTime = (iso: string) => dateTime.format(new Date(iso));
/** "2026-12-17" -> "mié 17" (sin cambiar de zona horaria) */
export const formatDay = (ymd: string) => dayShort.format(new Date(`${ymd}T12:00:00`));

export const STATUS_LABEL: Record<OrderStatus, string> = {
  PENDIENTE: 'Pendiente',
  CONFIRMADO: 'Confirmado',
  ENTREGADO: 'Entregado',
  CANCELADO: 'Cancelado',
};

export const MOVEMENT_LABEL: Record<MovementType, string> = {
  ENTRADA: 'Entrada',
  SALIDA: 'Salida',
  AJUSTE: 'Ajuste',
};
