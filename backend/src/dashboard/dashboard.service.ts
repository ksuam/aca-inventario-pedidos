import { Injectable } from '@nestjs/common';
import { OrderStatus, Prisma } from '../generated/prisma/client';
import { PrismaService } from '../prisma/prisma.service';

/** Ventas = pedidos confirmados o entregados (los pendientes y cancelados no cuentan). */
const SOLD: OrderStatus[] = [OrderStatus.CONFIRMADO, OrderStatus.ENTREGADO];

@Injectable()
export class DashboardService {
  constructor(private readonly prisma: PrismaService) {}

  async summary() {
    const lowStockWhere: Prisma.ProductWhereInput = {
      active: true,
      stock: { lte: this.prisma.product.fields.minStock },
    };

    const [sales, byStatus, lowStockCount, lowStock, products, customers, last7Days] =
      await Promise.all([
        this.prisma.order.aggregate({
          where: { status: { in: SOLD } },
          _sum: { total: true },
          _count: true,
        }),
        this.prisma.order.groupBy({ by: ['status'], _count: { _all: true } }),
        this.prisma.product.count({ where: lowStockWhere }),
        this.prisma.product.findMany({
          where: lowStockWhere,
          orderBy: [{ stock: 'asc' }, { name: 'asc' }],
          take: 10,
          select: { id: true, sku: true, name: true, stock: true, minStock: true },
        }),
        this.prisma.product.count({ where: { active: true } }),
        this.prisma.customer.count(),
        this.salesLast7Days(),
      ]);

    const ordersByStatus = Object.fromEntries(
      Object.values(OrderStatus).map((s) => [
        s,
        byStatus.find((row) => row.status === s)?._count._all ?? 0,
      ]),
    ) as Record<OrderStatus, number>;

    return {
      sales: {
        total: (sales._sum.total ?? new Prisma.Decimal(0)).toFixed(2),
        orders: sales._count,
      },
      ordersByStatus,
      lowStock: { count: lowStockCount, items: lowStock },
      totals: { activeProducts: products, customers },
      salesLast7Days: last7Days,
    };
  }

  /** Ventas por día de los últimos 7 días (zona horaria de Colombia), con ceros en días sin ventas. */
  private async salesLast7Days() {
    const rows = await this.prisma.$queryRaw<{ day: string; total: string }[]>`
      SELECT to_char(d.day, 'YYYY-MM-DD') AS day,
             COALESCE(SUM(o.total), 0)::text AS total
      FROM generate_series(
             (now() AT TIME ZONE 'America/Bogota')::date - 6,
             (now() AT TIME ZONE 'America/Bogota')::date,
             interval '1 day') AS d(day)
      LEFT JOIN orders o
        ON (o.created_at AT TIME ZONE 'America/Bogota')::date = d.day
       AND o.status IN ('CONFIRMADO', 'ENTREGADO')
      GROUP BY d.day
      ORDER BY d.day`;
    return rows.map((r) => ({ day: r.day, total: Number(r.total).toFixed(2) }));
  }
}
