import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { apiAs, createFixtures, expectNoHorizontalOverflow, loginUi } from './helpers';

/** Crea un pedido por la interfaz con un solo producto y devuelve su número. */
async function createOrderUi(page: Page, customerId: number, productId: number, quantity: number) {
  await page.goto('/pedidos/nuevo');
  await page.getByRole('combobox', { name: 'Cliente', exact: true }).selectOption(String(customerId));
  await page.getByRole('combobox', { name: 'Producto 1', exact: true }).selectOption(String(productId));
  await page.getByRole('spinbutton', { name: 'Cantidad', exact: true }).fill(String(quantity));
  await expectNoHorizontalOverflow(page);
  await page.getByRole('button', { name: 'Crear pedido' }).click();
  await expect(page).toHaveURL(/\/pedidos\/\d+$/);
  return Number(page.url().split('/').pop());
}

async function runAction(page: Page, button: string, confirm: string) {
  await page.getByRole('main').getByRole('button', { name: button, exact: true }).click();
  await page.getByRole('dialog').getByRole('button', { name: confirm, exact: true }).click();
}

test.describe('Flujo completo de pedido', () => {
  test('crear, confirmar (descuenta stock), entregar', async ({ page, request }) => {
    const { product, customer } = await createFixtures(request, 5);
    await loginUi(page, 'seller');

    const orderId = await createOrderUi(page, customer.id, product.id, 3);
    await expect(page.getByRole('heading', { level: 1 })).toContainText(`#${orderId}`);
    await expect(page.getByRole('main').getByText('Pendiente')).toBeVisible();

    await runAction(page, 'Confirmar', 'Confirmar');
    await expect(page.getByRole('status').filter({ hasText: 'stock descontado' })).toBeVisible();
    await expect(page.getByRole('main').getByText('Confirmado', { exact: true })).toBeVisible();

    const seller = await apiAs(request, 'seller');
    expect((await seller.get(`/products/${product.id}`)).body.stock).toBe(2);

    await runAction(page, 'Marcar entregado', 'Marcar entregado');
    await expect(page.getByRole('main').getByText('Entregado', { exact: true })).toBeVisible();
    // Un pedido entregado ya no ofrece acciones.
    await expect(page.getByRole('button', { name: 'Cancelar pedido' })).toHaveCount(0);
  });

  test('stock insuficiente: muestra el 409 y el pedido sigue pendiente sin cambios', async ({ page, request }) => {
    const { product, customer } = await createFixtures(request, 2);
    await loginUi(page, 'seller');
    await createOrderUi(page, customer.id, product.id, 3);

    await runAction(page, 'Confirmar', 'Confirmar');
    await expect(page.getByRole('alert').filter({ hasText: 'Stock insuficiente' })).toContainText(
      'disponible 2, solicitado 3',
    );
    await expect(page.getByRole('main').getByText('Pendiente', { exact: true })).toBeVisible();
    const seller = await apiAs(request, 'seller');
    expect((await seller.get(`/products/${product.id}`)).body.stock).toBe(2);
  });

  test('cancelar un pedido confirmado devuelve el stock', async ({ page, request }) => {
    const { product, customer } = await createFixtures(request, 4);
    await loginUi(page, 'seller');
    await createOrderUi(page, customer.id, product.id, 4);
    await runAction(page, 'Confirmar', 'Confirmar');
    await expect(page.getByRole('main').getByText('Confirmado', { exact: true })).toBeVisible();

    await runAction(page, 'Cancelar pedido', 'Cancelar pedido');
    await expect(page.getByRole('main').getByText('Cancelado', { exact: true })).toBeVisible();

    // El detalle del producto muestra el stock devuelto y los movimientos.
    await page.goto(`/productos/${product.id}`);
    await expect(page.getByText('Devolución por cancelación').filter({ visible: true }).first()).toBeVisible();
    const seller = await apiAs(request, 'seller');
    expect((await seller.get(`/products/${product.id}`)).body.stock).toBe(4);
  });
});
