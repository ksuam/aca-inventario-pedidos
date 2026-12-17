import { createParamDecorator, ExecutionContext, SetMetadata } from '@nestjs/common';
import { Role } from '../../generated/prisma/client';

/** Usuario autenticado que viaja en el JWT. */
export interface AuthUser {
  id: number;
  email: string;
  name: string;
  role: Role;
}

export const IS_PUBLIC_KEY = 'isPublic';
/** Marca una ruta como pública (sin JWT). Equivale a `permitAll()` en Spring Security. */
export const Public = () => SetMetadata(IS_PUBLIC_KEY, true);

export const ROLES_KEY = 'roles';
/** Restringe una ruta a ciertos roles. Equivale a `@PreAuthorize("hasRole(...)")`. */
export const Roles = (...roles: Role[]) => SetMetadata(ROLES_KEY, roles);

/** Inyecta el usuario autenticado en un parámetro del controlador. */
export const CurrentUser = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): AuthUser =>
    ctx.switchToHttp().getRequest<{ user: AuthUser }>().user,
);
