import { ConflictException, Injectable } from '@nestjs/common';
import { MovementType, Prisma } from '../generated/prisma/client';
import { pageArgs, paginate } from '../common/dto/pagination.dto';
import { orNotFound } from '../common/utils/find-or-fail';
import { PrismaService } from '../prisma/prisma.service';
import { StockService } from '../stock-movements/stock.service';
import { CreateProductDto, ProductQueryDto, UpdateProductDto } from './dto/product.dto';

@Injectable()
export class ProductsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly stock: StockService,
  ) {}

  async findAll(q: ProductQueryDto) {
    const where: Prisma.ProductWhereInput = {
      categoryId: q.categoryId,
      ...(q.active && q.active !== 'all' ? { active: q.active === 'true' } : {}),
      // Compara dos columnas: stock <= min_stock
      ...(q.lowStock === 'true' ? { stock: { lte: this.prisma.product.fields.minStock } } : {}),
      ...(q.search
        ? {
            OR: [
              { name: { contains: q.search, mode: 'insensitive' } },
              { sku: { contains: q.search, mode: 'insensitive' } },
            ],
          }
        : {}),
    };
    const [data, total] = await Promise.all([
      this.prisma.product.findMany({
        where,
        orderBy: { name: 'asc' },
        include: { category: { select: { id: true, name: true } } },
        ...pageArgs(q),
      }),
      this.prisma.product.count({ where }),
    ]);
    return paginate(data, total, q);
  }

  async findOne(id: number) {
    return orNotFound(
      await this.prisma.product.findUnique({
        where: { id },
        include: { category: { select: { id: true, name: true } } },
      }),
      'Producto no encontrado',
    );
  }

  async create(dto: CreateProductDto, userId: number) {
    const { initialStock, ...data } = dto;
    await this.ensureCategory(data.categoryId);
    await this.ensureUniqueSku(data.sku);

    return this.prisma.$transaction(async (tx) => {
      const product = await tx.product.create({ data: { ...data, stock: 0 } });
      if (initialStock && initialStock > 0) {
        await this.stock.apply(tx, {
          productId: product.id,
          type: MovementType.ENTRADA,
          quantity: initialStock,
          reason: 'Stock inicial',
          userId,
        });
      }
      return tx.product.findUniqueOrThrow({
        where: { id: product.id },
        include: { category: { select: { id: true, name: true } } },
      });
    });
  }

  async update(id: number, dto: UpdateProductDto) {
    await this.findOne(id);
    if (dto.categoryId) await this.ensureCategory(dto.categoryId);
    if (dto.sku) await this.ensureUniqueSku(dto.sku, id);
    return this.prisma.product.update({
      where: { id },
      data: dto,
      include: { category: { select: { id: true, name: true } } },
    });
  }

  /** Sin historial se borra; con pedidos o movimientos se desactiva para conservar la trazabilidad. */
  async remove(id: number) {
    await this.findOne(id);
    const [items, movements] = await Promise.all([
      this.prisma.orderItem.count({ where: { productId: id } }),
      this.prisma.stockMovement.count({ where: { productId: id } }),
    ]);
    if (items > 0 || movements > 0) {
      await this.prisma.product.update({ where: { id }, data: { active: false } });
      return {
        id,
        action: 'deactivated' as const,
        message: 'El producto tiene historial: se desactivó en lugar de eliminarse',
      };
    }
    await this.prisma.product.delete({ where: { id } });
    return { id, action: 'deleted' as const, message: 'Producto eliminado' };
  }

  private async ensureCategory(categoryId: number) {
    orNotFound(
      await this.prisma.category.findUnique({ where: { id: categoryId } }),
      'Categoría no encontrada',
    );
  }

  private async ensureUniqueSku(sku: string, exceptId?: number) {
    const existing = await this.prisma.product.findUnique({ where: { sku } });
    if (existing && existing.id !== exceptId) {
      throw new ConflictException(`Ya existe un producto con el SKU ${sku}`);
    }
  }
}
