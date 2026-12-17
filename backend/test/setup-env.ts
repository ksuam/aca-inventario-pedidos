// Antes de cargar la aplicación: apuntar a la base de pruebas y fijar valores de prueba.
import { resolve } from 'node:path';
import { config } from 'dotenv';

config({ path: resolve(__dirname, '..', '.env'), quiet: true });

// Protección: las pruebas vacían tablas con TRUNCATE; solo se permite una base *_test.
if (!/_test(\?|$)/.test(process.env.DATABASE_URL_TEST ?? '')) {
  throw new Error('DATABASE_URL_TEST debe apuntar a una base cuyo nombre termine en _test');
}
process.env.DATABASE_URL = process.env.DATABASE_URL_TEST;
process.env.JWT_SECRET ??= 'secreto-solo-para-pruebas-de-integracion-0123456789';
process.env.CORS_ORIGINS = 'http://localhost:5173';
// Límite alto para que las pruebas que inician sesión muchas veces no reciban 429.
process.env.LOGIN_MAX_ATTEMPTS = '1000';
