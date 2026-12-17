import { ArgumentsHost, Logger, NotFoundException } from '@nestjs/common';
import { Prisma } from '../../generated/prisma/client';
import { AllExceptionsFilter } from './all-exceptions.filter';

function hostMock() {
  const json = jest.fn();
  const status = jest.fn().mockReturnValue({ json });
  const host = {
    switchToHttp: () => ({
      getResponse: () => ({ status }),
      getRequest: () => ({ method: 'GET', url: '/api/v1/x', originalUrl: '/api/v1/x' }),
    }),
  } as unknown as ArgumentsHost;
  return { host, status, json };
}

describe('AllExceptionsFilter (unitarias)', () => {
  const filter = new AllExceptionsFilter();
  beforeAll(() => jest.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined));

  it('mantiene el código y mensaje de una HttpException', () => {
    const { host, status, json } = hostMock();
    filter.catch(new NotFoundException('Producto no encontrado'), host);
    expect(status).toHaveBeenCalledWith(404);
    expect(json.mock.calls[0][0]).toMatchObject({
      statusCode: 404,
      error: 'Not Found',
      message: 'Producto no encontrado',
      path: '/api/v1/x',
    });
  });

  it('convierte un valor único duplicado de Prisma (P2002) en 409', () => {
    const { host, status } = hostMock();
    const err = new Prisma.PrismaClientKnownRequestError('dup', {
      code: 'P2002',
      clientVersion: '7',
    });
    filter.catch(err, host);
    expect(status).toHaveBeenCalledWith(409);
  });

  it('un error inesperado responde 500 sin exponer la traza', () => {
    const { host, status, json } = hostMock();
    filter.catch(new Error('detalle interno secreto'), host);
    expect(status).toHaveBeenCalledWith(500);
    const body = json.mock.calls[0][0];
    expect(body.message).toBe('Error interno del servidor');
    expect(JSON.stringify(body)).not.toContain('secreto');
    expect(body).not.toHaveProperty('stack');
  });
});
