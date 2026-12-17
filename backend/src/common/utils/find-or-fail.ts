import { NotFoundException } from '@nestjs/common';

/** Lanza 404 con un mensaje claro si la consulta no devolvió nada. */
export function orNotFound<T>(value: T | null | undefined, message: string): T {
  if (value === null || value === undefined) throw new NotFoundException(message);
  return value;
}
