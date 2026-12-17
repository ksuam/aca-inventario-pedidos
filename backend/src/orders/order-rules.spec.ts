import { OrderStatus, Prisma } from '../generated/prisma/client';
import { canTransition, computeTotal, isEditable } from './order-rules';

describe('Reglas del pedido (unitarias)', () => {
  describe('máquina de estados', () => {
    it.each([
      [OrderStatus.PENDIENTE, 'confirm', true],
      [OrderStatus.CONFIRMADO, 'deliver', true],
      [OrderStatus.PENDIENTE, 'cancel', true],
      [OrderStatus.CONFIRMADO, 'cancel', true],
    ] as const)('permite %s -> %s', (from, action, expected) => {
      expect(canTransition(from, action)).toBe(expected);
    });

    it.each([
      [OrderStatus.PENDIENTE, 'deliver'],
      [OrderStatus.CONFIRMADO, 'confirm'],
      [OrderStatus.ENTREGADO, 'cancel'],
      [OrderStatus.ENTREGADO, 'confirm'],
      [OrderStatus.CANCELADO, 'confirm'],
      [OrderStatus.CANCELADO, 'cancel'],
    ] as const)('rechaza %s -> %s', (from, action) => {
      expect(canTransition(from, action)).toBe(false);
    });

    it('solo un pedido PENDIENTE es editable', () => {
      expect(isEditable(OrderStatus.PENDIENTE)).toBe(true);
      expect(isEditable(OrderStatus.CONFIRMADO)).toBe(false);
      expect(isEditable(OrderStatus.ENTREGADO)).toBe(false);
      expect(isEditable(OrderStatus.CANCELADO)).toBe(false);
    });
  });

  describe('cálculo del total', () => {
    it('suma cantidad x precio unitario', () => {
      const total = computeTotal([
        { quantity: 3, unitPrice: '28900.00' },
        { quantity: 5, unitPrice: '9900.00' },
      ]);
      expect(total.toFixed(2)).toBe('136200.00');
    });

    it('usa aritmética decimal exacta (sin errores de punto flotante)', () => {
      // En punto flotante: 0.1 * 3 + 0.2 = 0.5000000000000001
      const total = computeTotal([
        { quantity: 3, unitPrice: '0.10' },
        { quantity: 1, unitPrice: new Prisma.Decimal('0.20') },
      ]);
      expect(total.toString()).toBe('0.5');
    });

    it('un pedido sin ítems suma cero', () => {
      expect(computeTotal([]).toFixed(2)).toBe('0.00');
    });
  });
});
