import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import * as bcrypt from 'bcryptjs';
import { randomBytes } from 'node:crypto';
import request from 'supertest';
import type { App } from 'supertest/types';
import { AppModule } from '../src/app.module';
import { MovementType, Role } from '../src/generated/prisma/client';
import { PrismaService } from '../src/prisma/prisma.service';
import { setupApp } from '../src/setup-app';

export const API = '/api/v1';

export interface TestContext {
  app: INestApplication<App>;
  prisma: PrismaService;
  adminToken: string;
  sellerToken: string;
  adminId: number;
  sellerId: number;
  /** Contraseñas aleatorias generadas para esta ejecución. */
  passwords: { admin: string; seller: string };
}

/** Levanta la API completa (mismos guardas, pipes y filtros que producción). */
export async function createTestApp(): Promise<TestContext> {
  const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
  const app = moduleRef.createNestApplication<INestApplication<App>>({ logger: ['error'] });
  setupApp(app);
  await app.init();
  const prisma = app.get(PrismaService);

  await resetDb(prisma);
  const passwords = {
    admin: randomBytes(12).toString('base64url'),
    seller: randomBytes(12).toString('base64url'),
  };
  const admin = await prisma.user.create({
    data: {
      email: 'admin@test.local',
      name: 'Admin Prueba',
      role: Role.ADMIN,
      passwordHash: await bcrypt.hash(passwords.admin, 4),
    },
  });
  const seller = await prisma.user.create({
    data: {
      email: 'vendedor@test.local',
      name: 'Vendedor Prueba',
      role: Role.VENDEDOR,
      passwordHash: await bcrypt.hash(passwords.seller, 4),
    },
  });

  const login = async (email: string, password: string) =>
    (
      await request(app.getHttpServer())
        .post(`${API}/auth/login`)
        .send({ email, password })
        .expect(200)
    ).body.accessToken as string;

  return {
    app,
    prisma,
    adminId: admin.id,
    sellerId: seller.id,
    adminToken: await login(admin.email, passwords.admin),
    sellerToken: await login(seller.email, passwords.seller),
    passwords,
  };
}

/** Vacía todas las tablas y reinicia los identificadores. */
export async function resetDb(prisma: PrismaService): Promise<void> {
  await prisma.$executeRawUnsafe(
    'TRUNCATE stock_movements, order_items, orders, products, customers, categories, users RESTART IDENTITY CASCADE',
  );
}

/** Vacía solo los datos de negocio (conserva los usuarios y sus tokens). */
export async function resetBusinessData(prisma: PrismaService): Promise<void> {
  await prisma.$executeRawUnsafe(
    'TRUNCATE stock_movements, order_items, orders, products, customers, categories RESTART IDENTITY CASCADE',
  );
}

let seq = 0;

/** Crea categoría, cliente y productos con stock (registrando la ENTRADA, como la app). */
export async function seedCatalog(
  ctx: TestContext,
  products: { price: string; stock: number; minStock?: number }[],
) {
  seq += 1;
  const category = await ctx.prisma.category.create({ data: { name: `Categoría ${seq}` } });
  const customer = await ctx.prisma.customer.create({
    data: { name: `Cliente ${seq}`, document: `DOC-${seq}-${Date.now()}` },
  });
  const created = [];
  for (const [i, p] of products.entries()) {
    const product = await ctx.prisma.product.create({
      data: {
        sku: `T${seq}-${i}`,
        name: `Producto ${seq}-${i}`,
        price: p.price,
        stock: p.stock,
        minStock: p.minStock ?? 0,
        categoryId: category.id,
      },
    });
    if (p.stock > 0) {
      await ctx.prisma.stockMovement.create({
        data: {
          productId: product.id,
          type: MovementType.ENTRADA,
          quantity: p.stock,
          reason: 'Stock inicial (prueba)',
          userId: ctx.adminId,
        },
      });
    }
    created.push(product);
  }
  return { category, customer, products: created };
}

export const auth = (token: string) => ({ Authorization: `Bearer ${token}` });
