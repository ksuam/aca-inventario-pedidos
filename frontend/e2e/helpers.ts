import { expect } from '@playwright/test';
import type { APIRequestContext, Page } from '@playwright/test';

export type TestRole = 'admin' | 'seller';

export function credentials(role: TestRole) {
  const email = role === 'admin' ? process.env.SEED_ADMIN_EMAIL : process.env.SEED_SELLER_EMAIL;
  const password = role === 'admin' ? process.env.SEED_ADMIN_PASSWORD : process.env.SEED_SELLER_PASSWORD;
  if (!email || !password) {
    throw new Error('Faltan SEED_ADMIN_* / SEED_SELLER_* (backend/.env o variables de entorno)');
  }
  return { email, password };
}

/** Inicia sesión por la interfaz, como lo haría una persona. */
export async function loginUi(page: Page, role: TestRole) {
  const { email, password } = credentials(role);
  await page.goto('/login');
  await page.getByLabel('Correo').fill(email);
  await page.getByLabel('Contraseña').fill(password);
  await page.getByRole('button', { name: 'Ingresar' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Panel' })).toBeVisible();
}

/** Cliente de la API autenticado, para preparar datos de prueba sin pasar por la interfaz. */
const tokens = new Map<TestRole, string>();

export async function apiAs(request: APIRequestContext, role: TestRole) {
  let accessToken = tokens.get(role);
  if (!accessToken) {
    const res = await request.post('/api/v1/auth/login', { data: credentials(role) });
    expect(res.status()).toBe(200);
    accessToken = (await res.json()).accessToken as string;
    tokens.set(role, accessToken);
  }
  const headers = { Authorization: `Bearer ${accessToken}` };
  return {
    post: async (path: string, data: unknown) => {
      const r = await request.post(`/api/v1${path}`, { data, headers });
      return { status: r.status(), body: await r.json() };
    },
    get: async (path: string) => {
      const r = await request.get(`/api/v1${path}`, { headers });
      return { status: r.status(), body: await r.json() };
    },
  };
}

/** Crea un producto y un cliente únicos para la prueba (nombres con sello de tiempo). */
export async function createFixtures(request: APIRequestContext, stock: number) {
  const admin = await apiAs(request, 'admin');
  const tag = `${Date.now().toString(36)}${Math.floor(Math.random() * 1000)}`.toUpperCase();
  const category = await admin.post('/categories', { name: `E2E ${tag}` });
  expect(category.status).toBe(201);
  const product = await admin.post('/products', {
    sku: `E2E-${tag}`,
    name: `Producto E2E ${tag}`,
    price: '1000.00',
    minStock: 1,
    categoryId: category.body.id,
    initialStock: stock,
  });
  expect(product.status).toBe(201);
  const customer = await admin.post('/customers', { name: `Cliente E2E ${tag}`, document: `E2E-${tag}` });
  expect(customer.status).toBe(201);
  return { product: product.body, customer: customer.body, tag };
}

/** Comprueba que la página no se desborda a lo ancho (diseño responsive). */
export async function expectNoHorizontalOverflow(page: Page) {
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow).toBeLessThanOrEqual(1);
}
