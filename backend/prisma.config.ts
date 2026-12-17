// Configuración de la CLI de Prisma 7 (migraciones, semilla y URL de la base).
import 'dotenv/config';
import { defineConfig } from 'prisma/config';

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: {
    path: 'prisma/migrations',
    seed: 'ts-node --transpile-only prisma/seed.ts',
  },
  datasource: {
    // En la CLI se permite vacía para `prisma generate` (en CI no hay base).
    url: process.env.DATABASE_URL ?? '',
  },
});
