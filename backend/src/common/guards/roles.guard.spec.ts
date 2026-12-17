import { ExecutionContext, ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Role } from '../../generated/prisma/client';
import { RolesGuard } from './roles.guard';

function contextWith(role?: Role): ExecutionContext {
  return {
    getHandler: () => undefined,
    getClass: () => undefined,
    switchToHttp: () => ({ getRequest: () => ({ user: role ? { id: 1, role } : undefined }) }),
  } as unknown as ExecutionContext;
}

describe('RolesGuard (unitarias)', () => {
  const reflector = new Reflector();
  const guard = new RolesGuard(reflector);

  it('deja pasar si la ruta no exige rol', () => {
    jest.spyOn(reflector, 'getAllAndOverride').mockReturnValue(undefined);
    expect(guard.canActivate(contextWith(Role.VENDEDOR))).toBe(true);
  });

  it('permite a ADMIN una ruta de ADMIN', () => {
    jest.spyOn(reflector, 'getAllAndOverride').mockReturnValue([Role.ADMIN]);
    expect(guard.canActivate(contextWith(Role.ADMIN))).toBe(true);
  });

  it('niega a VENDEDOR una ruta de ADMIN con 403', () => {
    jest.spyOn(reflector, 'getAllAndOverride').mockReturnValue([Role.ADMIN]);
    expect(() => guard.canActivate(contextWith(Role.VENDEDOR))).toThrow(ForbiddenException);
  });
});
