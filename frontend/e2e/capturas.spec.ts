// Genera las capturas del informe (docs/informe/capturas) en los tres tamaños de pantalla.
// No es una prueba de regresión: corre solo con CAPTURAS=1, sobre una base con los datos de ejemplo.
import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { credentials } from './helpers';

const OUT = '../docs/informe/capturas';

async function shot(page: Page, project: string, name: string) {
  await page.waitForLoadState('networkidle');
  await expect(page.getByText(/^Cargando/)).toHaveCount(0);
  // En móvil se captura solo la pantalla (375 x 812), como la ve el teléfono; en el resto, la página entera.
  await page.screenshot({ path: `${OUT}/${project}-${name}.png`, fullPage: !project.startsWith('movil') });
}

test('capturas de la interfaz', async ({ page }, info) => {
  const project = info.project.name;

  await page.goto('/login');
  await shot(page, project, '01-login');

  const { email, password } = credentials('seller');
  await page.getByLabel('Correo').fill(email);
  await page.getByLabel('Contraseña').fill(password);
  await page.getByRole('button', { name: 'Ingresar' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Panel' })).toBeVisible();
  await shot(page, project, '02-panel');

  await page.goto('/productos');
  await expect(page.getByRole('heading', { level: 1, name: 'Productos' })).toBeVisible();
  await shot(page, project, '03-productos');

  await page.goto('/pedidos');
  await expect(page.getByRole('heading', { level: 1, name: 'Pedidos' })).toBeVisible();
  await shot(page, project, '04-pedidos');

  // Pedido nuevo que pide más de lo que hay (HE-002 tiene 2 unidades en la semilla).
  await page.goto('/pedidos/nuevo');
  const customer = page.getByRole('combobox', { name: 'Cliente', exact: true });
  await customer.selectOption({ index: 1 });
  const product = page.getByRole('combobox', { name: 'Producto 1', exact: true });
  const value = await product.locator('option', { hasText: 'HE-002' }).getAttribute('value');
  await product.selectOption(value!);
  await page.getByRole('spinbutton', { name: 'Cantidad', exact: true }).fill('3');
  await expect(page.getByText('Supera el stock actual')).toBeVisible();
  await shot(page, project, '05-pedido-nuevo');

  await page.getByRole('button', { name: 'Crear pedido' }).click();
  await expect(page).toHaveURL(/\/pedidos\/\d+$/);
  await page.getByRole('main').getByRole('button', { name: 'Confirmar', exact: true }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Confirmar', exact: true }).click();
  await expect(page.getByRole('alert').filter({ hasText: 'Stock insuficiente' })).toBeVisible();
  await shot(page, project, '06-pedido-409');

  await page.goto(`/productos/${value}`);
  await expect(page.getByRole('heading', { name: 'Movimientos de stock' })).toBeVisible();
  await shot(page, project, '07-detalle-producto');
});
