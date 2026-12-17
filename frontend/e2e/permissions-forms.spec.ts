import { expect, test } from '@playwright/test';
import { apiAs, expectNoHorizontalOverflow, loginUi } from './helpers';

test.describe('Permisos por rol', () => {
  test('VENDEDOR no ve acciones de administrador y la API le responde 403', async ({ page, request }) => {
    await loginUi(page, 'seller');
    await page.getByRole('navigation', { name: 'Principal' }).first().getByRole('link', { name: 'Productos' }).click();
    await expect(page.getByRole('heading', { level: 1, name: 'Productos' })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Nuevo producto' })).toHaveCount(0);

    // Escribir la URL a mano tampoco sirve: la ruta lo devuelve al panel.
    await page.goto('/productos/nuevo');
    await expect(page.getByRole('heading', { level: 1, name: 'Panel' })).toBeVisible();

    // Y aunque se salte la interfaz, la API niega la operación.
    const seller = await apiAs(request, 'seller');
    const res = await seller.post('/categories', { name: 'Intento de vendedor' });
    expect(res.status).toBe(403);
  });
});

test.describe('Validación de formularios', () => {
  test('formulario de producto: mensajes claros antes de enviar', async ({ page }) => {
    await loginUi(page, 'admin');
    await page.goto('/productos/nuevo');
    await page.getByLabel('SKU').fill('x');
    await page.getByLabel('Precio de venta (COP)').fill('10,999');
    await page.getByLabel('Stock mínimo').fill('-1');
    await page.getByRole('button', { name: 'Crear producto' }).click();

    await expect(page.getByText('De 3 a 40 caracteres: letras, números o guion')).toBeVisible();
    await expect(page.getByText('El nombre es obligatorio')).toBeVisible();
    await expect(page.getByText('Número positivo con máximo 2 decimales (usa punto)')).toBeVisible();
    await expect(page.getByText('No puede ser negativo')).toBeVisible();
    await expect(page.getByText('Selecciona una categoría', { exact: true }).last()).toBeVisible();
    await expect(page).toHaveURL(/\/productos\/nuevo$/);
    await expectNoHorizontalOverflow(page);
  });

  test('cliente con documento repetido: el 409 de la API aparece junto al campo', async ({ page, request }) => {
    const admin = await apiAs(request, 'admin');
    const document = `DUP-${Date.now()}`;
    expect((await admin.post('/customers', { name: 'Cliente original', document })).status).toBe(201);

    await loginUi(page, 'seller');
    await page.goto('/clientes');
    await page.getByRole('button', { name: 'Nuevo cliente' }).click();
    const dialog = page.getByRole('dialog');
    await dialog.getByLabel('Nombre o razón social').fill('Cliente repetido');
    await dialog.getByLabel('Documento (cédula o NIT)').fill(document);
    await dialog.getByRole('button', { name: 'Guardar' }).click();
    await expect(dialog.getByText(`Ya existe un cliente con el documento ${document}`)).toBeVisible();
  });
});
