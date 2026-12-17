import { OrderStatus, Prisma } from '../generated/prisma/client';

export type OrderAction = 'confirm' | 'deliver' | 'cancel';

/**
 * Máquina de estados del pedido. Para cada acción: desde qué estados se permite y a cuál lleva.
 *   PENDIENTE -> CONFIRMADO -> ENTREGADO
 *   PENDIENTE | CONFIRMADO -> CANCELADO
 */
export const TRANSITIONS: Record<OrderAction, { from: OrderStatus[]; to: OrderStatus }> = {
  confirm: { from: [OrderStatus.PENDIENTE], to: OrderStatus.CONFIRMADO },
  deliver: { from: [OrderStatus.CONFIRMADO], to: OrderStatus.ENTREGADO },
  cancel: { from: [OrderStatus.PENDIENTE, OrderStatus.CONFIRMADO], to: OrderStatus.CANCELADO },
};

export function canTransition(current: OrderStatus, action: OrderAction): boolean {
  return TRANSITIONS[action].from.includes(current);
}

/** Solo un pedido PENDIENTE se puede editar o eliminar. */
export function isEditable(status: OrderStatus): boolean {
  return status === OrderStatus.PENDIENTE;
}

/**
 * Total = suma de cantidad x precio unitario, con aritmética decimal exacta.
 * Se calcula siempre en el servidor; el cliente nunca envía precios ni totales.
 */
export function computeTotal(
  items: { quantity: number; unitPrice: Prisma.Decimal | string }[],
): Prisma.Decimal {
  return items.reduce(
    (sum, item) => sum.plus(new Prisma.Decimal(item.unitPrice).times(item.quantity)),
    new Prisma.Decimal(0),
  );
}
