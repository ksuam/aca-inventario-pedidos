import { readFileSync } from 'node:fs';

export interface PgEnv {
  DATABASE_URL?: string;
  DATABASE_SSL?: string;
  DATABASE_SSL_CA_FILE?: string;
}

/**
 * Configuración del driver `pg` para Prisma, compartida por la API y la semilla.
 *
 * En RDS la conexión va cifrada y el certificado se valida con el CA de AWS
 * (archivo `DATABASE_SSL_CA_FILE`, incluido en la imagen Docker).
 * La URL puede traer `sslmode=require` porque la CLI de Prisma (`migrate deploy`) lo
 * necesita; aquí se quita, porque `pg` le daría prioridad sobre la validación con el CA.
 */
export function pgAdapterConfig(
  env: PgEnv,
  readFile: (path: string) => string = (path) => readFileSync(path, 'utf8'),
): { connectionString: string; ssl?: { ca: string; rejectUnauthorized: true } } {
  if (!env.DATABASE_URL) throw new Error('Falta DATABASE_URL');
  if (env.DATABASE_SSL !== 'true') return { connectionString: env.DATABASE_URL };
  if (!env.DATABASE_SSL_CA_FILE) throw new Error('DATABASE_SSL=true requiere DATABASE_SSL_CA_FILE');

  const url = new URL(env.DATABASE_URL);
  for (const key of ['sslmode', 'sslcert', 'sslkey', 'sslrootcert', 'sslaccept']) {
    url.searchParams.delete(key);
  }
  return {
    connectionString: url.toString(),
    ssl: { ca: readFile(env.DATABASE_SSL_CA_FILE), rejectUnauthorized: true },
  };
}
