import { ConflictException, Injectable } from '@nestjs/common';
import { Prisma } from '../generated/prisma/client';
import { pageArgs, paginate, PaginationQueryDto } from '../common/dto/pagination.dto';
import { orNotFound } from '../common/utils/find-or-fail';
import { PrismaService } from '../prisma/prisma.service';
import { CreateCustomerDto, UpdateCustomerDto } from './dto/customer.dto';

@Injectable()
export class CustomersService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll(q: PaginationQueryDto) {
    const where: Prisma.CustomerWhereInput = q.search
      ? {
          OR: [
            { name: { contains: q.search, mode: 'insensitive' } },
            { document: { contains: q.search } },
          ],
        }
      : {};
    const [data, total] = await Promise.all([
      this.prisma.customer.findMany({ where, orderBy: { name: 'asc' }, ...pageArgs(q) }),
      this.prisma.customer.count({ where }),
    ]);
    return paginate(data, total, q);
  }

  async findOne(id: number) {
    return orNotFound(
      await this.prisma.customer.findUnique({
        where: { id },
        include: { _count: { select: { orders: true } } },
      }),
      'Cliente no encontrado',
    );
  }

  async create(dto: CreateCustomerDto) {
    await this.ensureUniqueDocument(dto.document);
    return this.prisma.customer.create({ data: dto });
  }

  async update(id: number, dto: UpdateCustomerDto) {
    await this.findOne(id);
    if (dto.document) await this.ensureUniqueDocument(dto.document, id);
    return this.prisma.customer.update({ where: { id }, data: dto });
  }

  async remove(id: number) {
    const customer = await this.findOne(id);
    if (customer._count.orders > 0) {
      throw new ConflictException('No se puede eliminar: el cliente tiene pedidos registrados');
    }
    await this.prisma.customer.delete({ where: { id } });
    return { id, deleted: true };
  }

  private async ensureUniqueDocument(document: string, exceptId?: number) {
    const existing = await this.prisma.customer.findUnique({ where: { document } });
    if (existing && existing.id !== exceptId) {
      throw new ConflictException(`Ya existe un cliente con el documento ${document}`);
    }
  }
}
