import { BadRequestException, ConflictException, Injectable } from '@nestjs/common';
import { MovementType, Prisma } from '../generated/prisma/client';
import { pageArgs, paginate } from '../common/dto/pagination.dto';
import { orNotFound } from '../common/utils/find-or-fail';
import { PrismaService } from '../prisma/prisma.service';
import { CreateStockMovementDto, StockMovementQueryDto } from './dto/stock-movement.dto';

type Tx = Prisma.TransactionClient;

export interface StockChange {
  productId: number;
  type: MovementType;
  /** ENTRADA/SALIDA: positiva. AJUSTE: con signo. */
  quantity: number;
  reason: string;
  userId: number;
  orderId?: number;
}

/**
 * Único lugar donde cambia el stock. Todas las operaciones reciben una transacción (tx)
 * para que el cambio de stock y su movimiento se guarden juntos o no se guarde nada.
 */
@Injectable()
export class StockService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Aplica un cambio de stock y registra el movimiento dentro de la transacción `tx`.
   *
   * La resta usa una actualización condicional:
   *   UPDATE products SET stock = stock - n WHERE id = ? AND stock >= n
   * PostgreSQL bloquea la fila durante el UPDATE, así que dos transacciones simultáneas
   * no pueden dejar el stock negativo: la segunda ve el valor ya descontado y no actualiza
   * ninguna fila (count = 0). Además, la base tiene CHECK (stock >= 0) como segunda barrera.
   */
  async apply(tx: Tx, change: StockChange): Promise<void> {
    const delta = signedDelta(change.type, change.quantity);

    if (delta < 0) {
      const needed = -delta;
      const result = await tx.product.updateMany({
        where: { id: change.productId, stock: { gte: needed } },
        data: { stock: { decrement: needed } },
      });
      if (result.count === 0) {
        const product = orNotFound(
          await tx.product.findUnique({
            where: { id: change.productId },
            select: { sku: true, name: true, stock: true },
          }),
          `Producto ${change.productId} no encontrado`,
        );
        throw new ConflictException({
          message: `Stock insuficiente para ${product.name} (${product.sku}): disponible ${product.stock}, solicitado ${needed}`,
          details: { productId: change.productId, available: product.stock, requested: needed },
        });
      }
    } else {
      const result = await tx.product.updateMany({
        where: { id: change.productId },
        data: { stock: { increment: delta } },
      });
      if (result.count === 0) {
        orNotFound(null, `Producto ${change.productId} no encontrado`);
      }
    }

    await tx.stockMovement.create({
      data: {
        productId: change.productId,
        type: change.type,
        quantity: change.quantity,
        reason: change.reason,
        userId: change.userId,
        orderId: change.orderId,
      },
    });
  }

  /** Movimiento manual registrado por un ADMIN (ENTRADA, SALIDA o AJUSTE). */
  async createManual(dto: CreateStockMovementDto, userId: number) {
    return this.prisma.$transaction(async (tx) => {
      await this.apply(tx, { ...dto, userId });
      return tx.product.findUniqueOrThrow({
        where: { id: dto.productId },
        select: { id: true, sku: true, name: true, stock: true, minStock: true },
      });
    });
  }

  async findAll(q: StockMovementQueryDto) {
    const where: Prisma.StockMovementWhereInput = {
      productId: q.productId,
      type: q.type,
      orderId: q.orderId,
      ...(q.search ? { reason: { contains: q.search, mode: 'insensitive' } } : {}),
    };
    const [data, total] = await Promise.all([
      this.prisma.stockMovement.findMany({
        where,
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        include: {
          product: { select: { id: true, sku: true, name: true } },
          user: { select: { id: true, name: true } },
        },
        ...pageArgs(q),
      }),
      this.prisma.stockMovement.count({ where }),
    ]);
    return paginate(data, total, q);
  }
}

/** Convierte tipo + cantidad en la variación real del stock. */
export function signedDelta(type: MovementType, quantity: number): number {
  if (!Number.isInteger(quantity) || quantity === 0) {
    throw new BadRequestException('La cantidad debe ser un entero distinto de cero');
  }
  switch (type) {
    case MovementType.ENTRADA:
    case MovementType.SALIDA:
      if (quantity < 0) {
        throw new BadRequestException('En ENTRADA y SALIDA la cantidad debe ser positiva');
      }
      return type === MovementType.ENTRADA ? quantity : -quantity;
    case MovementType.AJUSTE:
      return quantity;
  }
}
