/**
 * Pruebas de integración de autenticación, permisos, validación y CRUD.
 */
import request from 'supertest';
import { API, auth, createTestApp, resetBusinessData, seedCatalog, TestContext } from './helpers';

describe('API: autenticación, permisos y CRUD (integración con PostgreSQL)', () => {
  let ctx: TestContext;
  const http = () => request(ctx.app.getHttpServer());

  beforeAll(async () => {
    ctx = await createTestApp();
  });
  beforeEach(async () => {
    await resetBusinessData(ctx.prisma);
  });
  afterAll(async () => {
    await ctx.app.close();
  });

  describe('autenticación', () => {
    it('login correcto devuelve token y /auth/me el usuario', async () => {
      const res = await http()
        .post(`${API}/auth/login`)
        .send({ email: 'ADMIN@test.local', password: ctx.passwords.admin })
        .expect(200);
      expect(res.body.user).toMatchObject({ email: 'admin@test.local', role: 'ADMIN' });
      expect(res.body.user).not.toHaveProperty('passwordHash');

      const me = await http().get(`${API}/auth/me`).set(auth(res.body.accessToken)).expect(200);
      expect(me.body.role).toBe('ADMIN');
    });

    it('contraseña incorrecta responde 401 con mensaje genérico', async () => {
      const res = await http()
        .post(`${API}/auth/login`)
        .send({ email: 'admin@test.local', password: 'incorrecta' })
        .expect(401);
      expect(res.body.message).toBe('Correo o contraseña incorrectos');
    });

    it('sin token o con token alterado responde 401', async () => {
      await http().get(`${API}/products`).expect(401);
      await http()
        .get(`${API}/products`)
        .set(auth(`${ctx.adminToken}x`))
        .expect(401);
    });

    it('/health es público y comprueba la base', async () => {
      const res = await http().get(`${API}/health`).expect(200);
      expect(res.body).toMatchObject({ status: 'ok', database: 'up' });
    });
  });

  describe('permisos por rol', () => {
    it('VENDEDOR no puede crear productos, categorías ni movimientos (403)', async () => {
      const { category, products } = await seedCatalog(ctx, [{ price: '10.00', stock: 1 }]);
      await http()
        .post(`${API}/products`)
        .set(auth(ctx.sellerToken))
        .send({ sku: 'NEW-1', name: 'Nuevo', price: '10.00', minStock: 1, categoryId: category.id })
        .expect(403);
      await http()
        .post(`${API}/categories`)
        .set(auth(ctx.sellerToken))
        .send({ name: 'Otra' })
        .expect(403);
      await http()
        .post(`${API}/stock-movements`)
        .set(auth(ctx.sellerToken))
        .send({ productId: products[0].id, type: 'ENTRADA', quantity: 5, reason: 'x' })
        .expect(403);
      await http()
        .delete(`${API}/products/${products[0].id}`)
        .set(auth(ctx.sellerToken))
        .expect(403);
      // El 403 no debe haber cambiado nada.
      expect(await ctx.prisma.product.count()).toBe(1);
    });

    it('VENDEDOR sí puede consultar productos y gestionar clientes', async () => {
      await seedCatalog(ctx, [{ price: '10.00', stock: 1 }]);
      await http().get(`${API}/products`).set(auth(ctx.sellerToken)).expect(200);
      const created = await http()
        .post(`${API}/customers`)
        .set(auth(ctx.sellerToken))
        .send({ name: 'Cliente Nuevo', document: '123456789' })
        .expect(201);
      await http()
        .patch(`${API}/customers/${created.body.id}`)
        .set(auth(ctx.sellerToken))
        .send({ phone: '3001234567' })
        .expect(200);
    });

    it('un campo opcional enviado vacío se borra (queda en null)', async () => {
      const created = await http()
        .post(`${API}/customers`)
        .set(auth(ctx.sellerToken))
        .send({ name: 'Con teléfono', document: '987654321', phone: '3001234567', email: 'a@b.co' })
        .expect(201);
      const res = await http()
        .patch(`${API}/customers/${created.body.id}`)
        .set(auth(ctx.sellerToken))
        .send({ phone: '', email: '   ' })
        .expect(200);
      expect(res.body.phone).toBeNull();
      expect(res.body.email).toBeNull();
    });
  });

  describe('categorías', () => {
    it('CRUD completo y 409 al eliminar una categoría con productos', async () => {
      const created = await http()
        .post(`${API}/categories`)
        .set(auth(ctx.adminToken))
        .send({ name: '  Jardinería ', description: 'Palas y mangueras' })
        .expect(201);
      expect(created.body.name).toBe('Jardinería');

      await http()
        .post(`${API}/categories`)
        .set(auth(ctx.adminToken))
        .send({ name: 'jardinería' })
        .expect(409);

      await http()
        .patch(`${API}/categories/${created.body.id}`)
        .set(auth(ctx.adminToken))
        .send({ description: 'Herramientas de jardín' })
        .expect(200);

      const { category } = await seedCatalog(ctx, [{ price: '10.00', stock: 0 }]);
      const res = await http()
        .delete(`${API}/categories/${category.id}`)
        .set(auth(ctx.adminToken))
        .expect(409);
      expect(res.body.message).toMatch(/tiene 1 producto/);

      await http()
        .delete(`${API}/categories/${created.body.id}`)
        .set(auth(ctx.adminToken))
        .expect(200);
      await http()
        .get(`${API}/categories/${created.body.id}`)
        .set(auth(ctx.adminToken))
        .expect(404);
    });
  });

  describe('productos', () => {
    it('crear con stock inicial registra un movimiento ENTRADA', async () => {
      const { category } = await seedCatalog(ctx, []);
      const res = await http()
        .post(`${API}/products`)
        .set(auth(ctx.adminToken))
        .send({
          sku: 'hm-900',
          name: 'Serrucho',
          price: '35900.50',
          minStock: 2,
          categoryId: category.id,
          initialStock: 12,
        })
        .expect(201);
      expect(res.body).toMatchObject({ sku: 'HM-900', stock: 12, price: '35900.5' });
      const movement = await ctx.prisma.stockMovement.findFirstOrThrow({
        where: { productId: res.body.id },
      });
      expect(movement).toMatchObject({ type: 'ENTRADA', quantity: 12 });
    });

    it('editar el stock directamente responde 400', async () => {
      const { products } = await seedCatalog(ctx, [{ price: '10.00', stock: 3 }]);
      const res = await http()
        .patch(`${API}/products/${products[0].id}`)
        .set(auth(ctx.adminToken))
        .send({ stock: 999 })
        .expect(400);
      expect(res.body.details[0]).toEqual({
        field: 'stock',
        errors: ['La propiedad stock no está permitida'],
      });
    });

    it('validación: precio con 3 decimales y SKU inválido responden 400 con detalle', async () => {
      const { category } = await seedCatalog(ctx, []);
      const res = await http()
        .post(`${API}/products`)
        .set(auth(ctx.adminToken))
        .send({ sku: 'x', name: '', price: '10.999', minStock: -1, categoryId: category.id })
        .expect(400);
      const fields = res.body.details.map((d: { field: string }) => d.field).sort();
      expect(fields).toEqual(['minStock', 'name', 'price', 'sku']);
    });

    it('eliminar un producto con historial lo desactiva; sin historial lo borra', async () => {
      const { products } = await seedCatalog(ctx, [
        { price: '10.00', stock: 3 }, // tiene movimiento ENTRADA
        { price: '10.00', stock: 0 }, // sin historial
      ]);
      const withHistory = await http()
        .delete(`${API}/products/${products[0].id}`)
        .set(auth(ctx.adminToken))
        .expect(200);
      expect(withHistory.body.action).toBe('deactivated');
      expect(
        (await ctx.prisma.product.findUniqueOrThrow({ where: { id: products[0].id } })).active,
      ).toBe(false);

      const clean = await http()
        .delete(`${API}/products/${products[1].id}`)
        .set(auth(ctx.adminToken))
        .expect(200);
      expect(clean.body.action).toBe('deleted');
      await http().get(`${API}/products/${products[1].id}`).set(auth(ctx.adminToken)).expect(404);
    });

    it('listado con paginación, búsqueda y filtro de stock bajo', async () => {
      await seedCatalog(ctx, [
        { price: '10.00', stock: 1, minStock: 5 },
        { price: '10.00', stock: 9, minStock: 5 },
        { price: '10.00', stock: 5, minStock: 5 },
      ]);
      const low = await http()
        .get(`${API}/products?lowStock=true`)
        .set(auth(ctx.sellerToken))
        .expect(200);
      expect(low.body.meta.total).toBe(2);

      const page = await http()
        .get(`${API}/products?page=2&pageSize=2`)
        .set(auth(ctx.sellerToken))
        .expect(200);
      expect(page.body.data).toHaveLength(1);
      expect(page.body.meta).toMatchObject({ page: 2, pageSize: 2, total: 3, totalPages: 2 });

      await http().get(`${API}/products?pageSize=500`).set(auth(ctx.sellerToken)).expect(400);
    });
  });

  describe('clientes y errores', () => {
    it('documento duplicado 409, id inexistente 404, id no numérico 400', async () => {
      await http()
        .post(`${API}/customers`)
        .set(auth(ctx.sellerToken))
        .send({ name: 'Uno', document: '55555' })
        .expect(201);
      await http()
        .post(`${API}/customers`)
        .set(auth(ctx.sellerToken))
        .send({ name: 'Dos', document: '55555' })
        .expect(409);
      const notFound = await http()
        .get(`${API}/customers/99999`)
        .set(auth(ctx.sellerToken))
        .expect(404);
      expect(notFound.body).toMatchObject({
        statusCode: 404,
        error: 'Not Found',
        message: 'Cliente no encontrado',
        path: `${API}/customers/99999`,
      });
      await http().get(`${API}/customers/abc`).set(auth(ctx.sellerToken)).expect(400);
    });

    it('el panel resume ventas, pedidos por estado y stock bajo', async () => {
      const { customer, products } = await seedCatalog(ctx, [
        { price: '100.00', stock: 5, minStock: 4 },
      ]);
      const order = await http()
        .post(`${API}/orders`)
        .set(auth(ctx.sellerToken))
        .send({ customerId: customer.id, items: [{ productId: products[0].id, quantity: 2 }] })
        .expect(201);
      await http()
        .post(`${API}/orders/${order.body.id}/confirm`)
        .set(auth(ctx.sellerToken))
        .expect(200);

      const res = await http()
        .get(`${API}/dashboard/summary`)
        .set(auth(ctx.sellerToken))
        .expect(200);
      expect(res.body.sales).toEqual({ total: '200.00', orders: 1 });
      expect(res.body.ordersByStatus.CONFIRMADO).toBe(1);
      expect(res.body.lowStock.count).toBe(1);
      expect(res.body.salesLast7Days).toHaveLength(7);
    });
  });
});
