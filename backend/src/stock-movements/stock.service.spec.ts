import { BadRequestException, ConflictException } from '@nestjs/common';
import { MovementType } from '../generated/prisma/client';
import { signedDelta, StockService } from './stock.service';

describe('StockService (unitarias)', () => {
  describe('signedDelta', () => {
    it('ENTRADA suma y SALIDA resta', () => {
      expect(signedDelta(MovementType.ENTRADA, 5)).toBe(5);
      expect(signedDelta(MovementType.SALIDA, 5)).toBe(-5);
    });

    it('AJUSTE conserva el signo', () => {
      expect(signedDelta(MovementType.AJUSTE, -3)).toBe(-3);
      expect(signedDelta(MovementType.AJUSTE, 2)).toBe(2);
    });

    it('rechaza cero, decimales y cantidades negativas en ENTRADA/SALIDA', () => {
      expect(() => signedDelta(MovementType.AJUSTE, 0)).toThrow(BadRequestException);
      expect(() => signedDelta(MovementType.ENTRADA, 1.5)).toThrow(BadRequestException);
      expect(() => signedDelta(MovementType.SALIDA, -2)).toThrow(BadRequestException);
    });
  });

  describe('apply', () => {
    // Transacción simulada: solo se prueba la lógica, la concurrencia real se prueba con PostgreSQL.
    const makeTx = (updatedRows: number, stock = 1) => ({
      product: {
        updateMany: jest.fn().mockResolvedValue({ count: updatedRows }),
        findUnique: jest.fn().mockResolvedValue({ sku: 'HM-001', name: 'Martillo', stock }),
      },
      stockMovement: { create: jest.fn().mockResolvedValue({}) },
    });
    const service = new StockService({} as never);

    it('una SALIDA usa actualización condicional stock >= cantidad', async () => {
      const tx = makeTx(1);
      await service.apply(tx as never, {
        productId: 7,
        type: MovementType.SALIDA,
        quantity: 4,
        reason: 'Venta',
        userId: 1,
      });
      expect(tx.product.updateMany).toHaveBeenCalledWith({
        where: { id: 7, stock: { gte: 4 } },
        data: { stock: { decrement: 4 } },
      });
      expect(tx.stockMovement.create).toHaveBeenCalledTimes(1);
    });

    it('si no se actualizó ninguna fila responde 409 y no registra el movimiento', async () => {
      const tx = makeTx(0, 1);
      await expect(
        service.apply(tx as never, {
          productId: 7,
          type: MovementType.SALIDA,
          quantity: 4,
          reason: 'Venta',
          userId: 1,
        }),
      ).rejects.toBeInstanceOf(ConflictException);
      expect(tx.stockMovement.create).not.toHaveBeenCalled();
    });
  });
});
