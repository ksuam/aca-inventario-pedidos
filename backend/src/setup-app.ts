import {
  INestApplication,
  ValidationError,
  ValidationPipe,
  BadRequestException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NestExpressApplication } from '@nestjs/platform-express';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import helmet from 'helmet';
import { AllExceptionsFilter } from './common/filters/all-exceptions.filter';

/**
 * Configuración HTTP compartida por main.ts y las pruebas de integración,
 * para que las pruebas ejerciten exactamente la misma API que producción.
 */
export function setupApp(app: INestApplication): void {
  const config = app.get(ConfigService);
  const express = app as NestExpressApplication;

  // Detrás de CloudFront: confiar en un salto de proxy para leer la IP real del cliente
  // (la usa el límite de intentos de login). Solo se activa en AWS.
  if (config.get('TRUST_PROXY') === 'true') express.set('trust proxy', 1);
  express.disable('x-powered-by');

  app.setGlobalPrefix('api/v1'); // Swagger queda en /api/docs (fuera del prefijo)
  app.use(helmet());
  app.enableCors({
    origin: (config.get<string>('CORS_ORIGINS') ?? '')
      .split(',')
      .map((o) => o.trim())
      .filter(Boolean),
    methods: ['GET', 'POST', 'PATCH', 'DELETE'],
    allowedHeaders: ['Content-Type', 'Authorization'],
  });

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true, // elimina propiedades sin decorador...
      forbidNonWhitelisted: true, // ...y responde 400 si llegan (p. ej. "stock" o "total")
      transform: true,
      exceptionFactory: (errors) => new BadRequestException({ message: flatten(errors) }),
    }),
  );
  app.useGlobalFilters(new AllExceptionsFilter());

  const doc = new DocumentBuilder()
    .setTitle('StockPyme API')
    .setDescription('Inventario y pedidos para una ferretería (caso ficticio, ACA Ingeniería Web)')
    .setVersion('1.0')
    .addBearerAuth()
    .build();
  SwaggerModule.setup('api/docs', app, SwaggerModule.createDocument(app, doc));
}

/** Convierte los errores de class-validator en [{ field, errors: [...] }]. */
function flatten(errors: ValidationError[], parent = ''): { field: string; errors: string[] }[] {
  return errors.flatMap((e) => {
    const field = parent ? `${parent}.${e.property}` : e.property;
    const own = e.constraints
      ? [
          {
            field,
            errors: Object.entries(e.constraints).map(([key, msg]) =>
              key === 'whitelistValidation' ? `La propiedad ${field} no está permitida` : msg,
            ),
          },
        ]
      : [];
    return [...own, ...flatten(e.children ?? [], field)];
  });
}
