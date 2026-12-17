/**
 * Pruebas de integración de las reglas de negocio de pedidos y stock,
 * contra PostgreSQL real (base stockpyme_test).
 */
import request from 'supertest';
import { API, auth, createTestApp, resetBusinessData, seedCatalog, TestContext } from './helpers';

describe('Pedidos y stock (integración con PostgreSQL)', () => {
  let ctx: TestContext;
  const http = () => request(ctx.app.getHttpServer());
  const stockOf = async (id: number) =>
    (await ctx.prisma.product.findUniqueOrThrow({ where: { id } })).stock;
  const createOrder = async (
    customerId: number,
    items: { productId: number; quantity: number }[],
  ) =>
    (
      await http()
        .post(`${API}/orders`)
        .set(auth(ctx.sellerToken))
        .send({ customerId, items })
        .expect(201)
    ).body;

  beforeAll(async () => {
    ctx = await createTestApp();
  });
  beforeEach(async () => {
    await resetBusinessData(ctx.prisma);
  });
  afterAll(async () => {
    await ctx.app.close();
  });

  it('crea un pedido PENDIENTE con precios y total calculados por el servidor', async () => {
    const { customer, products } = await seedCatalog(ctx, [
      { price: '1000.10', stock: 10 },
      { price: '250.25', stock: 10 },
    ]);
    const order = await createOrder(customer.id, [
      { productId: products[0].id, quantity: 3 },
      { productId: products[1].id, quantity: 2 },
    ]);
    expect(order.status).toBe('PENDIENTE');
    expect(order.total).toBe('3500.8'); // 3 x 1000.10 + 2 x 250.25
    expect(order.items[0].unitPrice).toBe('1000.1');
    // Crear no toca el stock: solo confirmar lo descuenta.
    expect(await stockOf(products[0].id)).toBe(10);
  });

  it('rechaza con 400 un total o precio enviado por el cliente', async () => {
    const { customer, products } = await seedCatalog(ctx, [{ price: '100.00', stock: 5 }]);
    const res = await http()
      .post(`${API}/orders`)
      .set(auth(ctx.sellerToken))
      .send({
        customerId: customer.id,
        total: '1.00',
        items: [{ productId: products[0].id, quantity: 1, unitPrice: '0.01' }],
      })
      .expect(400);
    const fields = res.body.details.map((d: { field: string }) => d.field);
    expect(fields).toEqual(expect.arrayContaining(['total', 'items.0.unitPrice']));
  });

  it('confirmar descuenta el stock y registra movimientos SALIDA en la misma transacción', async () => {
    const { customer, products } = await seedCatalog(ctx, [
      { price: '100.00', stock: 10 },
      { price: '50.00', stock: 4 },
    ]);
    const order = await createOrder(customer.id, [
      { productId: products[0].id, quantity: 3 },
      { productId: products[1].id, quantity: 4 },
    ]);

    const res = await http()
      .post(`${API}/orders/${order.id}/confirm`)
      .set(auth(ctx.sellerToken))
      .expect(200);
    expect(res.body.status).toBe('CONFIRMADO');
    expect(await stockOf(products[0].id)).toBe(7);
    expect(await stockOf(products[1].id)).toBe(0);

    const movements = await ctx.prisma.stockMovement.findMany({ where: { orderId: order.id } });
    expect(movements).toHaveLength(2);
    expect(movements.every((m) => m.type === 'SALIDA')).toBe(true);
  });

  it('stock insuficiente: responde 409 y no deja cambios parciales', async () => {
    const { customer, products } = await seedCatalog(ctx, [
      { price: '100.00', stock: 10 }, // alcanza
      { price: '50.00', stock: 1 }, // no alcanza
    ]);
    const order = await createOrder(customer.id, [
      { productId: products[0].id, quantity: 5 },
      { productId: products[1].id, quantity: 2 },
    ]);

    const res = await http()
      .post(`${API}/orders/${order.id}/confirm`)
      .set(auth(ctx.sellerToken))
      .expect(409);
    expect(res.body.message).toMatch(/Stock insuficiente/);
    expect(res.body.details).toMatchObject({ available: 1, requested: 2 });

    // El primer producto se descontó dentro de la transacción, pero se deshizo.
    expect(await stockOf(products[0].id)).toBe(10);
    expect(await stockOf(products[1].id)).toBe(1);
    const after = await ctx.prisma.order.findUniqueOrThrow({ where: { id: order.id } });
    expect(after.status).toBe('PENDIENTE');
    expect(await ctx.prisma.stockMovement.count({ where: { orderId: order.id } })).toBe(0);
  });

  it('confirmaciones simultáneas de pedidos distintos nunca dejan stock negativo', async () => {
    const { customer, products } = await seedCatalog(ctx, [{ price: '10.00', stock: 10 }]);
    // 5 pedidos de 3 unidades = 15 > 10: solo 3 pueden confirmarse.
    const orders = [];
    for (let i = 0; i < 5; i++) {
      orders.push(await createOrder(customer.id, [{ productId: products[0].id, quantity: 3 }]));
    }

    const results = await Promise.all(
      orders.map((o) => http().post(`${API}/orders/${o.id}/confirm`).set(auth(ctx.sellerToken))),
    );
    const statuses = results.map((r) => r.status).sort();
    expect(statuses).toEqual([200, 200, 200, 409, 409]);
    expect(await stockOf(products[0].id)).toBe(1);

    const salidas = await ctx.prisma.stockMovement.aggregate({
      where: { productId: products[0].id, type: 'SALIDA' },
      _sum: { quantity: true },
    });
    expect(salidas._sum.quantity).toBe(9);
  });

  it('confirmar dos veces el mismo pedido a la vez descuenta una sola vez', async () => {
    const { customer, products } = await seedCatalog(ctx, [{ price: '10.00', stock: 10 }]);
    const order = await createOrder(customer.id, [{ productId: products[0].id, quantity: 4 }]);

    const results = await Promise.all(
      [1, 2].map(() => http().post(`${API}/orders/${order.id}/confirm`).set(auth(ctx.sellerToken))),
    );
    expect(results.map((r) => r.status).sort()).toEqual([200, 409]);
    expect(await stockOf(products[0].id)).toBe(6);
  });

  it('cancelar un pedido CONFIRMADO devuelve las existencias con movimientos ENTRADA', async () => {
    const { customer, products } = await seedCatalog(ctx, [{ price: '10.00', stock: 8 }]);
    const order = await createOrder(customer.id, [{ productId: products[0].id, quantity: 5 }]);
    await http().post(`${API}/orders/${order.id}/confirm`).set(auth(ctx.sellerToken)).expect(200);
    expect(await stockOf(products[0].id)).toBe(3);

    const res = await http()
      .post(`${API}/orders/${order.id}/cancel`)
      .set(auth(ctx.sellerToken))
      .expect(200);
    expect(res.body.status).toBe('CANCELADO');
    expect(await stockOf(products[0].id)).toBe(8);
    const entradas = await ctx.prisma.stockMovement.findMany({
      where: { orderId: order.id, type: 'ENTRADA' },
    });
    expect(entradas).toHaveLength(1);
    expect(entradas[0].quantity).toBe(5);
  });

  it('cancelar un pedido PENDIENTE no toca el stock', async () => {
    const { customer, products } = await seedCatalog(ctx, [{ price: '10.00', stock: 8 }]);
    const order = await createOrder(customer.id, [{ productId: products[0].id, quantity: 5 }]);
    await http().post(`${API}/orders/${order.id}/cancel`).set(auth(ctx.sellerToken)).expect(200);
    expect(await stockOf(products[0].id)).toBe(8);
    expect(await ctx.prisma.stockMovement.count({ where: { orderId: order.id } })).toBe(0);
  });

  it('transiciones no permitidas responden 409', async () => {
    const { customer, products } = await seedCatalog(ctx, [{ price: '10.00', stock: 8 }]);
    const order = await createOrder(customer.id, [{ productId: products[0].id, quantity: 1 }]);
    const post = (action: string) =>
      http().post(`${API}/orders/${order.id}/${action}`).set(auth(ctx.sellerToken));

    await post('deliver').expect(409); // PENDIENTE -> ENTREGADO
    await post('confirm').expect(200);
    await post('confirm').expect(409); // CONFIRMADO -> CONFIRMADO
    await post('deliver').expect(200);
    const res = await post('cancel').expect(409); // ENTREGADO -> CANCELADO
    expect(res.body.message).toBe('No se puede pasar a cancelado un pedido entregado');
  });

  it('solo se edita o elimina un pedido PENDIENTE', async () => {
    const { customer, products } = await seedCatalog(ctx, [
      { price: '10.00', stock: 8 },
      { price: '20.00', stock: 8 },
    ]);
    const order = await createOrder(customer.id, [{ productId: products[0].id, quantity: 1 }]);

    // Editar un pendiente reemplaza los ítems y recalcula el total.
    const edited = await http()
      .patch(`${API}/orders/${order.id}`)
      .set(auth(ctx.sellerToken))
      .send({ items: [{ productId: products[1].id, quantity: 3 }] })
      .expect(200);
    expect(edited.body.total).toBe('60');
    expect(edited.body.items).toHaveLength(1);

    await http().post(`${API}/orders/${order.id}/confirm`).set(auth(ctx.sellerToken)).expect(200);
    await http()
      .patch(`${API}/orders/${order.id}`)
      .set(auth(ctx.sellerToken))
      .send({ items: [{ productId: products[0].id, quantity: 1 }] })
      .expect(409);
    await http().delete(`${API}/orders/${order.id}`).set(auth(ctx.sellerToken)).expect(409);

    const pending = await createOrder(customer.id, [{ productId: products[0].id, quantity: 1 }]);
    await http().delete(`${API}/orders/${pending.id}`).set(auth(ctx.sellerToken)).expect(200);
    await http().get(`${API}/orders/${pending.id}`).set(auth(ctx.sellerToken)).expect(404);
  });

  it('un producto repetido en el pedido responde 400', async () => {
    const { customer, products } = await seedCatalog(ctx, [{ price: '10.00', stock: 8 }]);
    await http()
      .post(`${API}/orders`)
      .set(auth(ctx.sellerToken))
      .send({
        customerId: customer.id,
        items: [
          { productId: products[0].id, quantity: 1 },
          { productId: products[0].id, quantity: 2 },
        ],
      })
      .expect(400);
  });

  it('movimiento manual: SALIDA mayor al stock responde 409; AJUSTE negativo descuenta', async () => {
    const { products } = await seedCatalog(ctx, [{ price: '10.00', stock: 5 }]);
    const id = products[0].id;
    await http()
      .post(`${API}/stock-movements`)
      .set(auth(ctx.adminToken))
      .send({ productId: id, type: 'SALIDA', quantity: 6, reason: 'Prueba' })
      .expect(409);
    expect(await stockOf(id)).toBe(5);

    const res = await http()
      .post(`${API}/stock-movements`)
      .set(auth(ctx.adminToken))
      .send({ productId: id, type: 'AJUSTE', quantity: -2, reason: 'Conteo físico' })
      .expect(201);
    expect(res.body.stock).toBe(3);
  });

  it('la base rechaza stock negativo aunque el código lo intente (CHECK stock >= 0)', async () => {
    const { products } = await seedCatalog(ctx, [{ price: '10.00', stock: 1 }]);
    await expect(
      ctx.prisma.$executeRawUnsafe('UPDATE products SET stock = -1 WHERE id = $1', products[0].id),
    ).rejects.toThrow(/products_stock_check/);
  });
});
