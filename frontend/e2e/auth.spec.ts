import { expect, test } from '@playwright/test';
import { credentials, expectNoHorizontalOverflow, loginUi } from './helpers';

test.describe('Inicio de sesión', () => {
  test('valida los campos en el cliente antes de llamar a la API', async ({ page }) => {
    let apiCalled = false;
    page.on('request', (req) => {
      if (req.url().includes('/api/v1/auth/login')) apiCalled = true;
    });
    await page.goto('/login');
    await page.getByRole('button', { name: 'Ingresar' }).click();
    await expect(page.getByText('Escribe tu correo')).toBeVisible();
    await expect(page.getByText('Escribe tu contraseña')).toBeVisible();

    await page.getByLabel('Correo').fill('no-es-un-correo');
    await page.getByRole('button', { name: 'Ingresar' }).click();
    await expect(page.getByText('El correo no es válido')).toBeVisible();
    await expect(page.getByLabel('Correo')).toHaveAttribute('aria-invalid', 'true');
    expect(apiCalled).toBe(false);
    await expectNoHorizontalOverflow(page);
  });

  test('credenciales incorrectas muestran el error de la API', async ({ page }) => {
    await page.goto('/login');
    await page.getByLabel('Correo').fill(credentials('seller').email);
    await page.getByLabel('Contraseña').fill('contraseña-equivocada');
    await page.getByRole('button', { name: 'Ingresar' }).click();
    await expect(page.getByRole('alert')).toContainText('Correo o contraseña incorrectos');
  });

  test('inicia sesión, muestra el panel y cierra sesión', async ({ page }) => {
    await loginUi(page, 'seller');
    await expect(page.getByText('Pedidos por estado')).toBeVisible();
    await expectNoHorizontalOverflow(page);
    await page.getByRole('button', { name: 'Cerrar sesión' }).click();
    await expect(page).toHaveURL(/\/login$/);
    // Sin sesión, una ruta protegida vuelve al login.
    await page.goto('/pedidos');
    await expect(page).toHaveURL(/\/login$/);
  });
});
