import { defineConfig, devices } from '@playwright/test';
import { readFileSync, existsSync } from 'node:fs';
import { resolve } from 'node:path';

/**
 * Pruebas de interfaz (Playwright) en tres tamaños de pantalla.
 * Local: usan la API y la base de desarrollo, y las credenciales semilla de backend/.env.
 * Nube: E2E_BASE_URL apunta a la URL pública y las credenciales llegan por variables de entorno.
 */
function loadBackendEnv() {
  const file = resolve(import.meta.dirname, '../backend/.env');
  if (!existsSync(file)) return;
  for (const line of readFileSync(file, 'utf8').split(/\r?\n/)) {
    const match = /^([A-Z_]+)=(.*)$/.exec(line);
    if (match && process.env[match[1]] === undefined) process.env[match[1]] = match[2];
  }
}
loadBackendEnv();

const remote = Boolean(process.env.E2E_BASE_URL);

// Las pruebas crean datos: localmente usan la base de pruebas, nunca la de desarrollo.
const e2eDatabase = process.env.DATABASE_URL_TEST ?? '';
if (!remote && !/_test(\?|$)/.test(e2eDatabase)) {
  throw new Error('DATABASE_URL_TEST debe apuntar a una base cuyo nombre termine en _test');
}
// Local: Playwright levanta su propia API (puerto 3100) y su propio Vite (5180), para no chocar
// con los servidores de desarrollo. La API de pruebas sube el límite de intentos de login,
// igual que las pruebas de integración del backend (el límite real sigue probado allí).
const API_PORT = 3100;
const WEB_PORT = 5180;
const baseURL = process.env.E2E_BASE_URL ?? `http://localhost:${WEB_PORT}`;
// En Windows se usa el Edge instalado (sin descargar navegadores); en CI, el Chromium de Playwright.
const channel = process.env.CI ? undefined : 'msedge';

export default defineConfig({
  testDir: './e2e',
  // capturas.spec.ts solo genera imágenes para el informe: corre aparte con CAPTURAS=1.
  ...(process.env.CAPTURAS ? { testMatch: 'capturas.spec.ts' } : { testIgnore: 'capturas.spec.ts' }),
  fullyParallel: false,
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  reporter: [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL,
    locale: 'es-CO',
    timezoneId: 'America/Bogota',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [
    { name: 'escritorio-1440', use: { ...devices['Desktop Chrome'], channel, viewport: { width: 1440, height: 900 } } },
    { name: 'tableta-768', use: { ...devices['Desktop Chrome'], channel, viewport: { width: 768, height: 1024 } } },
    { name: 'movil-375', use: { ...devices['Desktop Chrome'], channel, viewport: { width: 375, height: 812 }, hasTouch: true } },
  ],
  webServer: remote
    ? undefined
    : [
        {
          // Migra y siembra la base de pruebas, y arranca la API compilada.
          command: 'npm --prefix ../backend run start:e2e',
          url: `http://localhost:${API_PORT}/api/v1/health`,
          env: { PORT: String(API_PORT), LOGIN_MAX_ATTEMPTS: '1000', DATABASE_URL: e2eDatabase },
          reuseExistingServer: false,
          timeout: 90_000,
        },
        {
          // Se prueba el build de producción (el mismo que iría a S3), servido con vite preview.
          command: `npm run build && npx vite preview --port ${WEB_PORT} --strictPort`,
          url: `http://localhost:${WEB_PORT}`,
          env: { API_PROXY_TARGET: `http://localhost:${API_PORT}` },
          reuseExistingServer: false,
          timeout: 120_000,
        },
      ],
});
