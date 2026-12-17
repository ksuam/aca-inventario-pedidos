/**
 * Datos semilla de StockPyme (negocio ficticio "Ferretería El Tornillo").
 * - Usuarios: correos y contraseñas salen de variables de entorno (nunca del código).
 * - Catálogo, clientes y pedidos de ejemplo: solo si la base está vacía.
 * - El stock se crea con movimientos ENTRADA y los pedidos confirmados registran SALIDA,
 *   igual que lo haría la aplicación, para que el historial cuadre.
 */
import 'dotenv/config';
import { PrismaPg } from '@prisma/adapter-pg';
import * as bcrypt from 'bcryptjs';
import { MovementType, OrderStatus, PrismaClient, Role } from '../src/generated/prisma/client';
import { computeTotal } from '../src/orders/order-rules';

const prisma = new PrismaClient({
  adapter: new PrismaPg({
    connectionString: requireEnv('DATABASE_URL'),
    ssl:
      process.env.DATABASE_SSL === 'true'
        ? { ca: process.env.DATABASE_SSL_CA, rejectUnauthorized: true }
        : undefined,
  }),
});

function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`Falta la variable de entorno ${name}`);
  return value;
}

async function upsertUser(email: string, password: string, name: string, role: Role) {
  if (password.length < 10) throw new Error(`La contraseña semilla de ${email} es muy corta`);
  const passwordHash = await bcrypt.hash(password, 10);
  return prisma.user.upsert({
    where: { email },
    update: { passwordHash, name, role },
    create: { email, passwordHash, name, role },
  });
}

const CATEGORIES = [
  { name: 'Herramientas manuales', description: 'Martillos, destornilladores, alicates y llaves' },
  { name: 'Herramientas eléctricas', description: 'Taladros, pulidoras y sierras' },
  { name: 'Tornillería', description: 'Tornillos, chazos, tuercas y arandelas' },
  { name: 'Pinturas', description: 'Vinilos, esmaltes, brochas y rodillos' },
  { name: 'Eléctricos', description: 'Cables, interruptores, tomas y bombillos' },
  { name: 'Plomería', description: 'Tubería PVC, llaves de paso y accesorios' },
];

// [sku, nombre, precio, stockInicial, stockMínimo, índice de categoría]
const PRODUCTS: [string, string, string, number, number, number][] = [
  ['HM-001', 'Martillo de uña 16 oz', '28900.00', 25, 5, 0],
  ['HM-002', 'Destornillador de pala 1/4"', '8500.00', 40, 10, 0],
  ['HM-003', 'Alicate universal 8"', '21500.00', 4, 6, 0],
  ['HM-004', 'Juego de llaves mixtas x 8', '74900.00', 7, 3, 0],
  ['HE-001', 'Taladro percutor 1/2" 650 W', '189900.00', 6, 2, 1],
  ['HE-002', 'Pulidora 4 1/2" 850 W', '159000.00', 2, 2, 1],
  ['TO-001', 'Tornillo drywall 6x1" (caja x 100)', '9900.00', 60, 15, 2],
  ['TO-002', 'Chazo plástico 1/4" (bolsa x 50)', '4500.00', 80, 20, 2],
  ['TO-003', 'Tuerca hexagonal 3/8" (bolsa x 25)', '6200.00', 12, 15, 2],
  ['PI-001', 'Vinilo blanco tipo 1 (galón)', '62900.00', 18, 5, 3],
  ['PI-002', 'Brocha 3"', '7800.00', 30, 8, 3],
  ['PI-003', 'Rodillo felpa 9"', '15900.00', 3, 5, 3],
  ['EL-001', 'Cable THHN 12 AWG (metro)', '3200.00', 300, 100, 4],
  ['EL-002', 'Interruptor sencillo', '6900.00', 45, 10, 4],
  ['EL-003', 'Bombillo LED 9 W', '5500.00', 70, 20, 4],
  ['PL-001', 'Tubo PVC presión 1/2" (3 m)', '12800.00', 22, 6, 5],
  ['PL-002', 'Llave de paso 1/2"', '18900.00', 9, 4, 5],
  ['PL-003', 'Cinta teflón', '1900.00', 100, 25, 5],
];

const CUSTOMERS = [
  {
    name: 'Construcciones Andinas S.A.S.',
    document: '900123456-1',
    phone: '6011234567',
    email: 'compras@andinas.test',
  },
  {
    name: 'María Fernanda Rojas',
    document: '1012345678',
    phone: '3001112233',
    email: 'mfrojas@correo.test',
  },
  { name: 'Remodelaciones El Roble', document: '901987654-3', phone: '3109876543', email: null },
  {
    name: 'Carlos Andrés Peña',
    document: '79876543',
    phone: '3155550101',
    email: 'carlos.pena@correo.test',
  },
  {
    name: 'Taller Eléctrico Volta',
    document: '900555222-7',
    phone: null,
    email: 'volta@taller.test',
  },
];

// [índice cliente, estado, [[sku, cantidad], ...], hace cuántos días]
const ORDERS: [number, OrderStatus, [string, number][], number][] = [
  [
    0,
    OrderStatus.ENTREGADO,
    [
      ['HM-001', 3],
      ['TO-001', 5],
    ],
    6,
  ],
  [
    1,
    OrderStatus.ENTREGADO,
    [
      ['PI-001', 2],
      ['PI-002', 2],
    ],
    5,
  ],
  [
    3,
    OrderStatus.CONFIRMADO,
    [
      ['EL-001', 50],
      ['EL-002', 6],
    ],
    3,
  ],
  [
    2,
    OrderStatus.CONFIRMADO,
    [
      ['HE-001', 1],
      ['TO-002', 4],
    ],
    2,
  ],
  [4, OrderStatus.CANCELADO, [['EL-003', 10]], 2],
  [
    0,
    OrderStatus.PENDIENTE,
    [
      ['PL-001', 4],
      ['PL-002', 2],
      ['PL-003', 6],
    ],
    1,
  ],
  [1, OrderStatus.PENDIENTE, [['HM-004', 1]], 0],
];

async function main() {
  const admin = await upsertUser(
    requireEnv('SEED_ADMIN_EMAIL'),
    requireEnv('SEED_ADMIN_PASSWORD'),
    'Administrador Demo',
    Role.ADMIN,
  );
  const seller = await upsertUser(
    requireEnv('SEED_SELLER_EMAIL'),
    requireEnv('SEED_SELLER_PASSWORD'),
    'Vendedor Demo',
    Role.VENDEDOR,
  );
  console.log(`Usuarios listos: ${admin.email} (ADMIN), ${seller.email} (VENDEDOR)`);

  if ((await prisma.category.count()) > 0) {
    console.log('La base ya tiene datos de catálogo: no se insertan datos de ejemplo.');
    return;
  }

  await prisma.$transaction(async (tx) => {
    const categories = [];
    for (const c of CATEGORIES) categories.push(await tx.category.create({ data: c }));

    const products = new Map<string, { id: number; price: string }>();
    for (const [sku, name, price, initial, minStock, cat] of PRODUCTS) {
      const p = await tx.product.create({
        data: { sku, name, price, stock: initial, minStock, categoryId: categories[cat].id },
      });
      await tx.stockMovement.create({
        data: {
          productId: p.id,
          type: MovementType.ENTRADA,
          quantity: initial,
          reason: 'Stock inicial',
          userId: admin.id,
        },
      });
      products.set(sku, { id: p.id, price });
    }

    const customers = [];
    for (const c of CUSTOMERS) customers.push(await tx.customer.create({ data: c }));

    for (const [ci, status, lines, daysAgo] of ORDERS) {
      const createdAt = new Date(Date.now() - daysAgo * 86_400_000);
      const items = lines.map(([sku, quantity]) => {
        const p = products.get(sku)!;
        return { productId: p.id, quantity, unitPrice: p.price };
      });
      const total = computeTotal(items); // aritmética decimal exacta, como en la API
      const order = await tx.order.create({
        data: {
          customerId: customers[ci].id,
          userId: seller.id,
          status,
          total,
          createdAt,
          items: { create: items },
        },
      });
      // Pedidos que pasaron por CONFIRMADO descuentan stock con su movimiento SALIDA.
      if (status === OrderStatus.CONFIRMADO || status === OrderStatus.ENTREGADO) {
        for (const i of items) {
          await tx.product.update({
            where: { id: i.productId },
            data: { stock: { decrement: i.quantity } },
          });
          await tx.stockMovement.create({
            data: {
              productId: i.productId,
              type: MovementType.SALIDA,
              quantity: i.quantity,
              reason: `Venta - pedido #${order.id}`,
              orderId: order.id,
              userId: seller.id,
              createdAt,
            },
          });
        }
      }
    }
  });
  console.log(
    `Datos de ejemplo: ${CATEGORIES.length} categorías, ${PRODUCTS.length} productos, ${CUSTOMERS.length} clientes, ${ORDERS.length} pedidos.`,
  );
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
