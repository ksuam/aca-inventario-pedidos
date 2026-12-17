/**
 * Se ejecuta una vez antes de las pruebas de integración:
 * aplica las migraciones pendientes a la base de pruebas (PostgreSQL real).
 * Cada archivo de pruebas vacía sus tablas con TRUNCATE (ver helpers.ts).
 */
import { execSync } from 'node:child_process';
import { resolve } from 'node:path';
import { config } from 'dotenv';

export default function globalSetup(): void {
  config({ path: resolve(__dirname, '..', '.env'), quiet: true });
  const url = process.env.DATABASE_URL_TEST;
  if (!url) throw new Error('Define DATABASE_URL_TEST para las pruebas de integración');
  // Protección: nunca vaciar una base que no sea de pruebas.
  if (!/_test(\?|$)/.test(url)) {
    throw new Error('DATABASE_URL_TEST debe apuntar a una base cuyo nombre termine en _test');
  }
  execSync('npx prisma migrate deploy', {
    cwd: resolve(__dirname, '..'),
    env: { ...process.env, DATABASE_URL: url, PRISMA_HIDE_UPDATE_MESSAGE: '1' },
    stdio: 'pipe',
  });
}
