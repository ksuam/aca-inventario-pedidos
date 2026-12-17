import { pgAdapterConfig } from './pg-config';

describe('pgAdapterConfig (unitarias)', () => {
  const url = 'postgresql://user:pass@db.example.com:5432/stockpyme';

  it('sin SSL deja la URL tal cual (desarrollo y pruebas)', () => {
    expect(pgAdapterConfig({ DATABASE_URL: url })).toEqual({ connectionString: url });
  });

  it('con SSL quita sslmode de la URL y valida con el CA del archivo', () => {
    const files: string[] = [];
    const config = pgAdapterConfig(
      { DATABASE_URL: `${url}?sslmode=require`, DATABASE_SSL: 'true', DATABASE_SSL_CA_FILE: '/certs/rds.pem' },
      (path) => {
        files.push(path);
        return 'PEM';
      },
    );
    expect(config.connectionString).toBe(url);
    expect(config.ssl).toEqual({ ca: 'PEM', rejectUnauthorized: true });
    expect(files).toEqual(['/certs/rds.pem']);
  });

  it('con SSL y sin archivo de CA no arranca', () => {
    expect(() => pgAdapterConfig({ DATABASE_URL: url, DATABASE_SSL: 'true' })).toThrow('DATABASE_SSL_CA_FILE');
  });
});
