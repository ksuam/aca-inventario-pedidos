import { Injectable, OnModuleDestroy } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../generated/prisma/client';

/**
 * Cliente de base de datos compartido (similar a un EntityManager/DataSource en Spring).
 * Prisma 7 se conecta mediante el adaptador del driver `pg`.
 */
@Injectable()
export class PrismaService extends PrismaClient implements OnModuleDestroy {
  constructor(config: ConfigService) {
    const connectionString = config.getOrThrow<string>('DATABASE_URL');
    const useSsl = config.get<string>('DATABASE_SSL') === 'true';
    super({
      adapter: new PrismaPg({
        connectionString,
        // En RDS la conexión va cifrada; el certificado se valida con el CA de AWS.
        ssl: useSsl
          ? { ca: config.get<string>('DATABASE_SSL_CA'), rejectUnauthorized: true }
          : undefined,
      }),
    });
  }

  async onModuleDestroy(): Promise<void> {
    await this.$disconnect();
  }
}
