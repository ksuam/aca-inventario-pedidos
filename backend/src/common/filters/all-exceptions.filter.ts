import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import type { Request, Response } from 'express';
import { Prisma } from '../../generated/prisma/client';

/** Formato único de error que devuelve toda la API. */
export interface ErrorBody {
  statusCode: number;
  error: string;
  message: string;
  details?: unknown;
  path: string;
  timestamp: string;
}

const ERROR_NAMES: Record<number, string> = {
  400: 'Bad Request',
  401: 'Unauthorized',
  403: 'Forbidden',
  404: 'Not Found',
  409: 'Conflict',
  429: 'Too Many Requests',
  500: 'Internal Server Error',
  503: 'Service Unavailable',
};

/**
 * Convierte cualquier excepción en el formato único y nunca expone trazas.
 * Equivale a un @RestControllerAdvice con @ExceptionHandler en Spring Boot.
 */
@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  private readonly logger = new Logger('Errors');

  catch(exception: unknown, host: ArgumentsHost): void {
    const ctx = host.switchToHttp();
    const res = ctx.getResponse<Response>();
    const req = ctx.getRequest<Request>();

    const { status, message, details } = this.resolve(exception);
    if (status >= 500) {
      // La traza queda en el registro del servidor, no en la respuesta.
      this.logger.error(`${req.method} ${req.url}`, (exception as Error)?.stack);
    }

    const body: ErrorBody = {
      statusCode: status,
      error: ERROR_NAMES[status] ?? 'Error',
      message,
      ...(details !== undefined ? { details } : {}),
      path: req.originalUrl ?? req.url,
      timestamp: new Date().toISOString(),
    };
    res.status(status).json(body);
  }

  private resolve(exception: unknown): { status: number; message: string; details?: unknown } {
    if (exception instanceof HttpException) {
      const status = exception.getStatus();
      const response = exception.getResponse();
      if (typeof response === 'string') return { status, message: response };
      const r = response as { message?: unknown; details?: unknown };
      if (Array.isArray(r.message)) {
        return { status, message: 'Datos inválidos', details: r.message };
      }
      return {
        status,
        message: typeof r.message === 'string' ? r.message : exception.message,
        details: r.details,
      };
    }

    // Errores conocidos de Prisma que llegan sin capturar en el servicio.
    if (exception instanceof Prisma.PrismaClientKnownRequestError) {
      switch (exception.code) {
        case 'P2002':
          return {
            status: HttpStatus.CONFLICT,
            message: 'Ya existe un registro con ese valor único',
          };
        case 'P2003':
          return {
            status: HttpStatus.CONFLICT,
            message: 'El registro está relacionado con otros datos',
          };
        case 'P2025':
          return { status: HttpStatus.NOT_FOUND, message: 'Recurso no encontrado' };
      }
    }

    // Violación de una restricción CHECK (por ejemplo stock >= 0): conflicto de datos.
    if (isCheckViolation(exception)) {
      return { status: HttpStatus.CONFLICT, message: 'La operación viola una regla de integridad' };
    }

    return { status: HttpStatus.INTERNAL_SERVER_ERROR, message: 'Error interno del servidor' };
  }
}

function isCheckViolation(exception: unknown): boolean {
  const text = String((exception as Error)?.message ?? '');
  return text.includes('violates check constraint') || text.includes('23514');
}
