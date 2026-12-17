import { BadRequestException, ConflictException, Injectable } from '@nestjs/common';
import { MovementType, OrderStatus, Prisma } from '../generated/prisma/client';
import { pageArgs, paginate } from '../common/dto/pagination.dto';
import { orNotFound } from '../common/utils/find-or-fail';
import { PrismaService } from '../prisma/prisma.service';
import { StockService } from '../stock-movements/stock.service';
import { CreateOrderDto, OrderItemInputDto, OrderQueryDto, UpdateOrderDto } from './dto/order.dto';
import { canTransition, computeTotal, isEditable, OrderAction, TRANSITIONS } from './order-rules';

type Tx = Prisma.TransactionClient;

const ORDER_DETAIL = {
  customer: { select: { id: true, name: true, document: true } },
  user: { select: { id: true, name: true } },
  items: {
    orderBy: { id: 'asc' },
    include: { product: { select: { id: true, sku: true, name: true, stock: true } } },
  },
} satisfies Prisma.OrderInclude;

const STATUS_LABEL: Record<OrderStatus, string> = {
  PENDIENTE: 'pendiente',
  CONFIRMADO: 'confirmado',
  ENTREGADO: 'entregado',
  CANCELADO: 'cancelado',
};

@Injectable()
export class OrdersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly stock: StockService,
  ) {}

  async findAll(q: OrderQueryDto) {
    const searchId = q.search && /^\d+$/.test(q.search) ? Number(q.search) : undefined;
    const where: Prisma.OrderWhereInput = {
      status: q.status,
      customerId: q.customerId,
      ...(q.search
        ? {
            OR: [
              ...(searchId ? [{ id: searchId }] : []),
              { customer: { name: { contains: q.search, mode: 'insensitive' } } },
              { customer: { document: { contains: q.search } } },
            ],
          }
        : {}),
    };
    const [data, total] = await Promise.all([
      this.prisma.order.findMany({
        where,
        orderBy: { id: 'desc' },
        include: {
          customer: { select: { id: true, name: true } },
          user: { select: { id: true, name: true } },
          _count: { select: { items: true } },
        },
        ...pageArgs(q),
      }),
      this.prisma.order.count({ where }),
    ]);
    return paginate(data, total, q);
  }

  async findOne(id: number) {
    return orNotFound(
      await this.prisma.order.findUnique({ where: { id }, include: ORDER_DETAIL }),
      'Pedido no encontrado',
    );
  }

  async create(dto: CreateOrderDto, userId: number) {
    return this.prisma.$transaction(async (tx) => {
      await this.ensureCustomer(tx, dto.customerId);
      const items = await this.priceItems(tx, dto.items);
      const order = await tx.order.create({
        data: {
          customerId: dto.customerId,
          userId,
          status: OrderStatus.PENDIENTE,
          total: computeTotal(items),
          items: { create: items },
        },
      });
      return tx.order.findUniqueOrThrow({ where: { id: order.id }, include: ORDER_DETAIL });
    });
  }

  async update(id: number, dto: UpdateOrderDto) {
    return this.prisma.$transaction(async (tx) => {
      // El UPDATE condicionado al estado bloquea la fila: si alguien confirma a la vez,
      // una de las dos operaciones espera y luego ve el estado nuevo.
      const locked = await tx.order.updateMany({
        where: { id, status: OrderStatus.PENDIENTE },
        data: { updatedAt: new Date() },
      });
      if (locked.count === 0) await this.failEditable(tx, id);

      if (dto.customerId !== undefined) await this.ensureCustomer(tx, dto.customerId);

      let total: Prisma.Decimal | undefined;
      if (dto.items) {
        const items = await this.priceItems(tx, dto.items);
        await tx.orderItem.deleteMany({ where: { orderId: id } });
        await tx.orderItem.createMany({ data: items.map((i) => ({ ...i, orderId: id })) });
        total = computeTotal(items);
      }
      return tx.order.update({
        where: { id },
        data: { customerId: dto.customerId, total },
        include: ORDER_DETAIL,
      });
    });
  }

  async remove(id: number) {
    return this.prisma.$transaction(async (tx) => {
      const deleted = await tx.order.deleteMany({ where: { id, status: OrderStatus.PENDIENTE } });
      if (deleted.count === 0) await this.failEditable(tx, id);
      return { id, deleted: true };
    });
  }

  /**
   * Confirma el pedido: cambia el estado y descuenta el stock de cada producto
   * en UNA transacción. Si falta stock de cualquier producto, se lanza 409 y
   * PostgreSQL deshace todo (estado y descuentos anteriores): no hay cambios parciales.
   */
  async confirm(id: number, userId: number) {
    return this.prisma.$transaction(async (tx) => {
      await this.changeStatus(tx, id, 'confirm', OrderStatus.PENDIENTE);
      const items = await tx.orderItem.findMany({
        where: { orderId: id },
        orderBy: { productId: 'asc' }, // mismo orden siempre: evita interbloqueos
      });
      for (const item of items) {
        await this.stock.apply(tx, {
          productId: item.productId,
          type: MovementType.SALIDA,
          quantity: item.quantity,
          reason: `Venta - pedido #${id}`,
          orderId: id,
          userId,
        });
      }
      return tx.order.findUniqueOrThrow({ where: { id }, include: ORDER_DETAIL });
    });
  }

  async deliver(id: number) {
    return this.prisma.$transaction(async (tx) => {
      await this.changeStatus(tx, id, 'deliver', OrderStatus.CONFIRMADO);
      return tx.order.findUniqueOrThrow({ where: { id }, include: ORDER_DETAIL });
    });
  }

  /** Cancela; si el pedido estaba CONFIRMADO, devuelve el stock con movimientos ENTRADA. */
  async cancel(id: number, userId: number) {
    return this.prisma.$transaction(async (tx) => {
      const order = orNotFound(
        await tx.order.findUnique({ where: { id }, select: { status: true } }),
        'Pedido no encontrado',
      );
      if (!canTransition(order.status, 'cancel')) this.failTransition(order.status, 'cancel');

      // Condicionado al estado leído: si otro proceso lo cambió entretanto, count = 0 y 409.
      await this.changeStatus(tx, id, 'cancel', order.status);

      if (order.status === OrderStatus.CONFIRMADO) {
        const items = await tx.orderItem.findMany({
          where: { orderId: id },
          orderBy: { productId: 'asc' },
        });
        for (const item of items) {
          await this.stock.apply(tx, {
            productId: item.productId,
            type: MovementType.ENTRADA,
            quantity: item.quantity,
            reason: `Devolución por cancelación - pedido #${id}`,
            orderId: id,
            userId,
          });
        }
      }
      return tx.order.findUniqueOrThrow({ where: { id }, include: ORDER_DETAIL });
    });
  }

  // ---------- Auxiliares ----------

  /** UPDATE orders SET status = destino WHERE id = ? AND status = esperado */
  private async changeStatus(tx: Tx, id: number, action: OrderAction, expected: OrderStatus) {
    const result = await tx.order.updateMany({
      where: { id, status: expected },
      data: { status: TRANSITIONS[action].to },
    });
    if (result.count === 0) {
      const current = orNotFound(
        await tx.order.findUnique({ where: { id }, select: { status: true } }),
        'Pedido no encontrado',
      );
      this.failTransition(current.status, action);
    }
  }

  private failTransition(current: OrderStatus, action: OrderAction): never {
    const target = STATUS_LABEL[TRANSITIONS[action].to];
    throw new ConflictException(`No se puede pasar a ${target} un pedido ${STATUS_LABEL[current]}`);
  }

  private async failEditable(tx: Tx, id: number): Promise<never> {
    const order = orNotFound(
      await tx.order.findUnique({ where: { id }, select: { status: true } }),
      'Pedido no encontrado',
    );
    if (!isEditable(order.status)) {
      throw new ConflictException(
        `Solo se puede editar o eliminar un pedido pendiente (estado actual: ${STATUS_LABEL[order.status]})`,
      );
    }
    throw new ConflictException('El pedido cambió mientras se editaba; inténtalo de nuevo');
  }

  private async ensureCustomer(tx: Tx, customerId: number) {
    orNotFound(
      await tx.customer.findUnique({ where: { id: customerId } }),
      'Cliente no encontrado',
    );
  }

  /** Toma el precio actual de cada producto (unitPrice guarda el precio del momento). */
  private async priceItems(tx: Tx, items: OrderItemInputDto[]) {
    const ids = items.map((i) => i.productId);
    if (new Set(ids).size !== ids.length) {
      throw new BadRequestException('Un producto no puede repetirse en el mismo pedido');
    }
    const products = await tx.product.findMany({ where: { id: { in: ids } } });
    const byId = new Map(products.map((p) => [p.id, p]));
    return items.map((item) => {
      const product = orNotFound(
        byId.get(item.productId),
        `Producto ${item.productId} no encontrado`,
      );
      if (!product.active) {
        throw new ConflictException(`El producto ${product.name} está inactivo`);
      }
      return { productId: item.productId, quantity: item.quantity, unitPrice: product.price };
    });
  }
}
