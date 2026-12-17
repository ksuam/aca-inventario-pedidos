import { ConflictException, Injectable } from '@nestjs/common';
import { Prisma } from '../generated/prisma/client';
import { pageArgs, paginate, PaginationQueryDto } from '../common/dto/pagination.dto';
import { orNotFound } from '../common/utils/find-or-fail';
import { PrismaService } from '../prisma/prisma.service';
import { CreateCategoryDto, UpdateCategoryDto } from './dto/category.dto';

@Injectable()
export class CategoriesService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll(q: PaginationQueryDto) {
    const where: Prisma.CategoryWhereInput = q.search
      ? { name: { contains: q.search, mode: 'insensitive' } }
      : {};
    const [data, total] = await Promise.all([
      this.prisma.category.findMany({
        where,
        orderBy: { name: 'asc' },
        include: { _count: { select: { products: true } } },
        ...pageArgs(q),
      }),
      this.prisma.category.count({ where }),
    ]);
    return paginate(data, total, q);
  }

  async findOne(id: number) {
    return orNotFound(
      await this.prisma.category.findUnique({
        where: { id },
        include: { _count: { select: { products: true } } },
      }),
      'Categoría no encontrada',
    );
  }

  async create(dto: CreateCategoryDto) {
    await this.ensureUniqueName(dto.name);
    return this.prisma.category.create({ data: dto });
  }

  async update(id: number, dto: UpdateCategoryDto) {
    await this.findOne(id);
    if (dto.name) await this.ensureUniqueName(dto.name, id);
    return this.prisma.category.update({ where: { id }, data: dto });
  }

  async remove(id: number) {
    const category = await this.findOne(id);
    if (category._count.products > 0) {
      throw new ConflictException(
        `No se puede eliminar: la categoría tiene ${category._count.products} producto(s)`,
      );
    }
    await this.prisma.category.delete({ where: { id } });
    return { id, deleted: true };
  }

  private async ensureUniqueName(name: string, exceptId?: number) {
    const existing = await this.prisma.category.findFirst({
      where: {
        name: { equals: name, mode: 'insensitive' },
        NOT: exceptId ? { id: exceptId } : undefined,
      },
    });
    if (existing) throw new ConflictException(`Ya existe la categoría "${name}"`);
  }
}
