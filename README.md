# StockPyme

Inventario y pedidos para una ferretería pequeña (negocio ficticio). Proyecto de la Actividad de Conocimiento Aplicado (ACA) de **Ingeniería Web** (CUN), modalidad individual: Kevin Alexander Sua Martinez.

- **Frontend:** React 19 + Vite + TypeScript + Tailwind CSS (`frontend/`)
- **Backend:** NestJS 12 + Prisma 7 + PostgreSQL 17, API REST en `/api/v1` con Swagger en `/api/docs` (`backend/`)
- **Pruebas:** Jest + Supertest, Postman + Newman (`postman/`), Playwright (`frontend/e2e/`)
- **Nube:** AWS con CloudFront, S3, EC2 y RDS, definida en CloudFormation (`infra/`)

| Enlace | |
|---|---|
| Sitio en AWS | <https://d2c0o8xkpoysel.cloudfront.net> (API: `/api/v1`, Swagger: `/api/docs`) |
| Video de sustentación | [PENDIENTE: enlace de YouTube] |
| Informe | [PDF](docs/informe/INFORME.pdf) · [Word editable](docs/informe/INFORME.docx) |

## Arrancar en local

Requisitos: **Node.js 26**, **Docker Desktop** y Git. Comandos para PowerShell, desde la raíz del repositorio.

1. Clonar y entrar:

   ```powershell
   git clone https://github.com/ksuam/aca-inventario-pedidos.git; cd aca-inventario-pedidos
   ```

2. Levantar PostgreSQL (crea las bases `stockpyme` y `stockpyme_test`):

   ```powershell
   docker compose up -d
   ```

3. Crear `backend/.env` a partir del ejemplo y poner secretos propios. Este comando genera un `JWT_SECRET` y dos contraseñas al azar; el archivo `.env` nunca se sube a Git:

   ```powershell
   $r = { -join ((48..57 + 97..122) | Get-Random -Count 24 | ForEach-Object { [char]$_ }) }; (Get-Content backend/.env.example) -replace '^JWT_SECRET=.*', "JWT_SECRET=$(& $r)$(& $r)" -replace '^SEED_ADMIN_PASSWORD=.*', "SEED_ADMIN_PASSWORD=$(& $r)" -replace '^SEED_SELLER_PASSWORD=.*', "SEED_SELLER_PASSWORD=$(& $r)" | Set-Content backend/.env
   ```

4. Instalar el backend, aplicar las migraciones y cargar los datos de ejemplo:

   ```powershell
   npm --prefix backend ci; npm --prefix backend run db:migrate; npm --prefix backend run seed
   ```

5. Arrancar la API (http://localhost:3000/api/docs):

   ```powershell
   npm --prefix backend run start:dev
   ```

6. En otra terminal, arrancar el frontend (http://localhost:5173):

   ```powershell
   npm --prefix frontend ci; npm --prefix frontend run dev
   ```

7. Entrar con `admin@stockpyme.test` o `vendedor@stockpyme.test` y la contraseña que quedó en `backend/.env` (`SEED_ADMIN_PASSWORD` o `SEED_SELLER_PASSWORD`).

## Pruebas

| Qué | Comando | Requiere |
|---|---|---|
| Backend: unitarias e integración (56) | `npm --prefix backend test` | `docker compose up -d` |
| API con Postman/Newman (30 peticiones) | `npm --prefix backend run test:api` | API corriendo en el puerto 3000 |
| Interfaz con Playwright (27, en 375/768/1440 px) | `npm --prefix frontend run test:e2e` | Docker; en Windows usa Microsoft Edge |
| Lint y build | `npm --prefix backend run lint`, `npm --prefix frontend run lint`, `npm --prefix <carpeta> run build` | — |

Matriz de casos y evidencias: [`docs/pruebas/MATRIZ-PRUEBAS.md`](docs/pruebas/MATRIZ-PRUEBAS.md). La integración continua está en `.github/workflows/ci.yml`.

## Estructura

| Carpeta | Contenido |
|---|---|
| `backend/` | API NestJS, esquema y migraciones de Prisma, semilla, pruebas (`test/`), Dockerfile |
| `frontend/` | SPA React y pruebas de Playwright (`e2e/`) |
| `postman/` | Colección y entorno de Postman |
| `infra/` | Plantilla de CloudFormation y scripts de despliegue en AWS |
| `docs/` | Arquitectura, esquema SQL, pruebas, AWS, informe, guion del video, guía de sustentación, checklist y progreso |

## Documentación

- Arquitectura (requisitos, C4, MER, stack, roles): [`docs/arquitectura/ARQUITECTURA.md`](docs/arquitectura/ARQUITECTURA.md)
- Esquema SQL: [`docs/schema.sql`](docs/schema.sql)
- Despliegue en AWS (recursos, costos, riesgos): [`docs/aws/AWS.md`](docs/aws/AWS.md)
- Guion del video: [`docs/GUION-VIDEO.md`](docs/GUION-VIDEO.md) · Sustentación: [`docs/SUSTENTACION.md`](docs/SUSTENTACION.md)
- Checklist de la guía: [`docs/CHECKLIST.md`](docs/CHECKLIST.md) · Estado del proyecto: [`docs/PROGRESO.md`](docs/PROGRESO.md)
