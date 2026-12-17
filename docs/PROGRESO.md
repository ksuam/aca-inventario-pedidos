# Progreso del proyecto StockPyme

Última actualización: 2026-12-17

## Estado por fase

| Fase | Estado | Notas |
|---|---|---|
| 0. Entorno | Hecha con pendientes de Kevin | Faltan GitHub CLI y AWS CLI (ver abajo) |
| 1. Arquitectura | Hecha | `docs/arquitectura/ARQUITECTURA.md` |
| 2. Backend | Hecha | 52 pruebas en verde (25 unitarias, 27 de integración con PostgreSQL) |
| 3. Frontend | En curso | |
| 4. QA | Pendiente | |
| 5. AWS | Bloqueada | Requiere AWS CLI, inicio de sesión y aprobación de recursos |
| 6. Informe y sustentación | Pendiente | |

## Fase 0: entorno (2026-12-17)

| Herramienta | Versión | Estado |
|---|---|---|
| Git | 2.56.0.windows.2 | OK |
| Node.js | v26.15.0 | OK |
| npm | 11.21.3 | OK |
| Docker Desktop / Compose | 29.10.1 / v5.8.1 | OK, motor en ejecución |
| winget | v1.30.320 | OK |
| GitHub CLI (`gh`) | — | **Falta** |
| AWS CLI v2 | — | **Falta** |

- Repositorio Git local creado en la rama `main`. Autor configurado solo en este repositorio (`git config user.name/user.email`), sin tocar la configuración global.
- `core.autocrlf=false` y `.gitattributes` con finales de línea LF para evitar diferencias entre Windows y Linux (CI y EC2).

### Pendientes de Kevin (fase 0)

Las dos instalaciones pueden pedir permisos de administrador, por eso no las ejecuto yo:

```powershell
winget install --id GitHub.cli -e
```

```powershell
winget install --id Amazon.AWSCLI -e
```

Después, en una terminal nueva:

```powershell
gh auth login
```

```powershell
aws configure sso
```

(o `aws configure` con un usuario IAM; las claves nunca se escriben en el chat ni en el repositorio).

## Fase 2: backend (2026-12-17)

- NestJS 12.7 + Prisma 7.10 + PostgreSQL 17. API en `/api/v1`, Swagger en `/api/docs`.
- Comandos (desde `backend/`): `npm run lint`, `npm run build`, `npm test` (requiere `docker compose up -d`).
- Resultado de la última ejecución: lint sin errores, build correcto, **6 suites, 52 pruebas en verde**.
- Imagen Docker `backend/Dockerfile` probada contra la base local (`/health` 200, migraciones aplicadas).
- Usuarios semilla: `admin@stockpyme.test` y `vendedor@stockpyme.test`; sus contraseñas están solo en `backend/.env` (generadas al azar, fuera de Git).

## Decisiones

- **D-01** Monorepo con `frontend/`, `backend/`, `postman/`, `infra/` y `docs/`, según PROMPT.md.
- **D-02** `DATOS.md` está en `.gitignore` (ya venía así): contiene datos personales y no se publica.
- **D-04** TypeScript 6.0 (no 7.0): ts-jest y typescript-eslint aún no admiten la 7.
- **D-05** Prisma 7.10.1 (última estable; `latest` en npm apunta a 8.0.0-rc). Cliente generado en `src/generated/prisma` (fuera de Git) con `moduleFormat = "cjs"` e `importFileExtension = ""` para compilar con Nest.
- **D-06** bcryptjs en lugar de bcrypt: no requiere compilación nativa en Docker.
- **D-07** Stock negativo imposible por tres barreras: `UPDATE ... WHERE stock >= n` (atómico), transacción que revierte todo si un producto falla y `CHECK (stock >= 0)` en la base.
- **D-08** El estado del pedido también cambia con UPDATE condicional (`WHERE status = esperado`): dos confirmaciones simultáneas del mismo pedido descuentan una sola vez.
- **D-09** Dinero: `NUMERIC(12,2)` en la base, `Prisma.Decimal` en el servidor y texto en JSON (`"25900.5"`). El cliente nunca envía precios ni totales (400 si los envía).
- **D-10** El stock inicial de un producto se registra como movimiento ENTRADA; `PATCH /products/:id` con `stock` responde 400.
- **D-11** Eliminar un producto con historial lo desactiva (`action: "deactivated"`); sin historial lo borra.
- **D-12** NestJS 12 se publica solo como ESM: Jest se ejecuta con `node --experimental-vm-modules`, como en la plantilla oficial de Nest 12.
- **D-13** Prisma 7 bloquea `migrate reset` cuando lo ejecuta un agente de IA. Las pruebas usan `migrate deploy` y vacían sus tablas con `TRUNCATE`, solo si la base termina en `_test`.
- **D-14** Límite de login: 5 intentos por minuto e IP (429 después). Detrás de CloudFront se activa `TRUST_PROXY=true`.
- **D-15** Imagen Docker con Node 26 (LTS activa); aplica `prisma migrate deploy` al arrancar.
- **D-03** `docs/guia-aca.pdf` queda fuera de Git: es material institucional y el repositorio será público. Se conserva en local.

## Avisos conocidos

- Prisma 7.10 con `pg` 8.23 muestra en las pruebas un aviso de obsolescencia (`client.query() when the client is already executing a query`). Viene del intérprete interno de Prisma en transacciones, no del código del proyecto; no afecta los resultados.
- La imagen Docker pesa unos 840 MB, sobre todo por la CLI de Prisma que aplica las migraciones. Es una optimización pendiente y no afecta el funcionamiento.

## Avisos sobre la guía frente a PROMPT.md

- La guía pide que en el video aparezcan en cámara todos los integrantes. En modalidad individual, Kevin debe salir en cámara.
- No se encontraron contradicciones entre la guía y PROMPT.md.
