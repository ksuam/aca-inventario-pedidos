import { Injectable, OnModuleDestroy } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../generated/prisma/client';
import { pgAdapterConfig } from './pg-config';

/**
 * Cliente de base de datos compartido (similar a un EntityManager/DataSource en Spring).
 * Prisma 7 se conecta mediante el adaptador del driver `pg`.
 */
@Injectable()
export class PrismaService extends PrismaClient implements OnModuleDestroy {
  constructor(config: ConfigService) {
    // En RDS la conexión va cifrada y se valida con el CA de AWS (ver pg-config.ts).
    const pg = pgAdapterConfig({
      DATABASE_URL: config.getOrThrow<string>('DATABASE_URL'),
      DATABASE_SSL: config.get<string>('DATABASE_SSL'),
      DATABASE_SSL_CA_FILE: config.get<string>('DATABASE_SSL_CA_FILE'),
    });
    super({ adapter: new PrismaPg(pg) });
  }

  async onModuleDestroy(): Promise<void> {
    await this.$disconnect();
  }
}
