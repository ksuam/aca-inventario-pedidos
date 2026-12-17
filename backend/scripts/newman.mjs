// Ejecuta la colección de Postman con Newman.
// Uso: npm run test:api [-- <baseUrl>]   (por defecto http://localhost:3000/api/v1)
// Las credenciales salen de variables de entorno o de backend/.env; nunca de la colección.
import 'dotenv/config';
import newman from 'newman';
import { mkdirSync } from 'node:fs';
import { resolve } from 'node:path';

const root = resolve(import.meta.dirname, '../..');
const baseUrl = process.argv[2] ?? process.env.API_BASE_URL ?? 'http://localhost:3000/api/v1';
const required = ['SEED_ADMIN_EMAIL', 'SEED_ADMIN_PASSWORD', 'SEED_SELLER_EMAIL', 'SEED_SELLER_PASSWORD'];
const missing = required.filter((k) => !process.env[k]);
if (missing.length) {
  console.error(`Faltan variables: ${missing.join(', ')}`);
  process.exit(1);
}

const reportDir = resolve(root, 'postman/reports');
mkdirSync(reportDir, { recursive: true });

newman.run(
  {
    collection: resolve(root, 'postman/StockPyme.postman_collection.json'),
    environment: resolve(root, 'postman/StockPyme-local.postman_environment.json'),
    envVar: [
      { key: 'baseUrl', value: baseUrl },
      { key: 'adminEmail', value: process.env.SEED_ADMIN_EMAIL },
      { key: 'adminPassword', value: process.env.SEED_ADMIN_PASSWORD },
      { key: 'sellerEmail', value: process.env.SEED_SELLER_EMAIL },
      { key: 'sellerPassword', value: process.env.SEED_SELLER_PASSWORD },
    ],
    reporters: ['cli', 'junit'],
    reporter: { junit: { export: resolve(reportDir, 'newman-junit.xml') } },
  },
  (err, summary) => {
    if (err) {
      console.error(err);
      process.exit(1);
    }
    const failures = summary.run.failures.length;
    console.log(`\nURL probada: ${baseUrl} — fallos: ${failures}`);
    process.exit(failures ? 1 : 0);
  },
);
