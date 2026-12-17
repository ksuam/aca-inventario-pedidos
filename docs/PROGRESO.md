# Progreso del proyecto StockPyme

Última actualización: 2026-12-17

## Estado por fase

| Fase | Estado | Notas |
|---|---|---|
| 0. Entorno | Hecha con pendientes de Kevin | Faltan GitHub CLI y AWS CLI (ver abajo) |
| 1. Arquitectura | Hecha | `docs/arquitectura/ARQUITECTURA.md` |
| 2. Backend | Hecha | 56 pruebas en verde (28 unitarias, 28 de integración con PostgreSQL) |
| 3. Frontend | Hecha | 10 vistas; build y lint sin errores |
| 4. QA | Hecha | Postman 30 peticiones / 69 aserciones; Playwright 27/27; matriz en `docs/pruebas/`. CI en verde en GitHub Actions (https://github.com/ksuam/aca-inventario-pedidos/actions/runs/50123802381) |
| 5. AWS | Hecha | https://d2c0o8xkpoysel.cloudfront.net (us-east-2). Humo 6/6, Newman 69/69 y Playwright 3/3 contra la nube |
| 6. Informe y sustentación | Hecha con pendientes | Informe PDF, guion, sustentación, checklist y README. Faltan las partes que dependen de AWS, el repositorio remoto, el video y la fecha (ver `docs/CHECKLIST.md`) |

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
- Al cerrar la fase 2: lint sin errores, build correcto, **6 suites, 52 pruebas en verde** (hoy son 56; ver fase 4).
- Imagen Docker `backend/Dockerfile` probada contra la base local (`/health` 200, migraciones aplicadas).
- Usuarios semilla: `admin@stockpyme.test` y `vendedor@stockpyme.test`; sus contraseñas están solo en `backend/.env` (generadas al azar, fuera de Git).

## Fase 3: frontend (2026-12-17)

- React 19 + Vite + TypeScript estricto + Tailwind 4, React Router, TanStack Query, React Hook Form + Zod.
- Vistas: login, panel, productos (lista, formulario, detalle con movimientos), categorías, clientes, pedidos (lista, formulario, detalle con acciones por estado).
- Comprobado en el navegador: validación del login, panel con datos, pedido nuevo con aviso de stock, 409 de stock insuficiente mostrado al usuario y vista móvil de 375 px.
- Comandos (desde `frontend/`): `npm run dev`, `npm run build`, `npm run lint`, `npm run typecheck`.

## Fase 4: QA (2026-12-17)

- Matriz requisito → prueba y evidencias reales: [`docs/pruebas/MATRIZ-PRUEBAS.md`](pruebas/MATRIZ-PRUEBAS.md).
- Backend (Jest): **56/56** (28 unitarias + 28 de integración con PostgreSQL real).
- Postman/Newman: **30 peticiones, 69 aserciones, 0 fallos** (`npm --prefix backend run test:api`).
- Playwright: **27/27** (9 escenarios × 375, 768 y 1440 px) con Edge local (`npm --prefix frontend run test:e2e`).
- CI (`.github/workflows/ci.yml`): job del backend (lint, build, Jest, Newman) y job del frontend (lint, tipos, build, Playwright con Chromium). Validado como YAML y con los mismos comandos en local; **no se ha ejecutado en GitHub** porque el repositorio remoto aún no existe.
- Errores que encontraron las pruebas y se corrigieron:
  - El formulario de pedido solo ofrecía los primeros 100 clientes y productos (máximo por página de la API). Ahora carga todas las páginas.
  - Vaciar el teléfono o el correo de un cliente no los borraba. Ahora se guarda `null`.

### Pendiente de Kevin (fase 4)

La primera corrida de Playwright, antes de aislarla en la base de pruebas, dejó datos de prueba en la base de **desarrollo** (48 categorías "E2E …", 48 productos "E2E-…" y 61 clientes). No los borro porque es borrar datos. Si quieres la base limpia para el video, esto la recrea desde cero con la semilla (borra todo lo que haya en la base local de desarrollo):

```powershell
docker compose down -v; docker compose up -d; npm --prefix backend run db:migrate; npm --prefix backend run seed
```

## Fase 5: AWS (preparación, 2026-12-17)

- Nada creado en AWS. Detalle de recursos, costo estimado (≈ 27 USD/mes de créditos, ≈ 0,90 USD/día), riesgos y enlaces: [`docs/aws/AWS.md`](aws/AWS.md).
- Plantilla `infra/cloudformation/stockpyme.yaml` validada con `cfn-lint` 1.63; scripts `infra/aws/*.ps1` revisados con el analizador de PowerShell (no ejecutados).
- Se corrigió antes de desplegar: la conexión TLS a RDS (el CA venía como archivo, no como texto) y la imagen ganó una etapa `seed` para crear los usuarios en la nube. Ambas imágenes se construyeron y probaron en local.
- Orden para Kevin: instalar AWS CLI e iniciar sesión → crear el repositorio remoto → aprobar la lista de recursos → scripts `00` a `06`.

## Fase 5: despliegue en AWS (2026-12-17)

- Kevin aprobó los recursos e inició sesión con `aws login` (sin claves de acceso). Cuenta en plan FREE, 100 USD de créditos, vence el 17/06/2027.
- La SCP de la organización de la cuenta solo permite us-east-2: se adaptaron la plantilla y los scripts (D-29).
- Pasos ejecutados: presupuesto → secretos en SSM → pila (`CREATE_COMPLETE`) → frontend en S3 → redespliegue de la API con el dominio en CORS → verificación.
- Resultados contra https://d2c0o8xkpoysel.cloudfront.net: prueba de humo 6/6, Newman 30 peticiones / 69 aserciones sin fallos, Playwright (login, 1440 px) 3/3. Un primer intento de Playwright recibió 429 por el límite real de login, por correr en el mismo minuto que Newman; repetido un minuto después, pasó.
- Arreglos encontrados al desplegar: la AWS CLI fallaba al mostrar la salida de SSM con un emoji en la consola de Windows (`PYTHONUTF8=1` en `_config.ps1`), y la comprobación HTTP → HTTPS de `06-verificar.ps1` ahora usa `curl.exe`.
- Las pruebas contra la nube dejaron algunos datos de prueba de Newman en la base de RDS (por ejemplo, un cliente más).

## Fase 6: informe y sustentación (2026-12-17)

- Informe: fuente en `docs/informe/INFORME.md`, PDF generado con `cd docs/informe/herramientas; npm ci; npm run build` (marked + Mermaid + Edge headless). Las tablas de pruebas salen de `MATRIZ-PRUEBAS.md` y el resumen de commits de `git log` en el momento de generar, así no se desactualizan. Lo pendiente queda resaltado en amarillo en el PDF.
- `docs/GUION-VIDEO.md` (4:30, con plan B), `docs/SUSTENTACION.md` (recorrido de una petición, equivalencias con Spring Boot y Angular, 15 preguntas), `docs/CHECKLIST.md` y `README.md`.
- Verificación del README con un clon limpio: falló el paso de migraciones (`npm --prefix backend exec prisma ...` no encuentra `prisma.config.ts` desde la raíz). Se corrigió con el script `db:migrate`, y la segunda vez funcionaron migraciones, semilla, `/health`, login de ADMIN y build del frontend. El clon y su base temporal se borraron.
- Revisión de secretos en el historial: los valores de `backend/.env` no aparecen en ningún commit, y no hay claves de AWS, llaves privadas ni tokens de GitHub.
- Capturas de móvil: se toman del tamaño de la pantalla (375 × 812) y no de la página entera, para que se lean en el PDF.

## Repositorio remoto (2026-12-17)

- Kevin creó el repositorio público <https://github.com/ksuam/aca-inventario-pedidos>. Se conectó como `origin` y se subió `main` (29 commits).
- Primera ejecución de CI: backend (lint, build, Jest, Newman) y frontend (lint, tipos, build, Playwright) en verde: https://github.com/ksuam/aca-inventario-pedidos/actions/runs/50123802381.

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
- **D-16** Interfaz: no había páginas previas que seguir, así que el tema (colores, tipografía IBM Plex, radios) y las piezas compartidas (`src/components/ui`) se definieron desde cero, por la delegación de Kevin ("decide tú lo demás"). Todos los valores salen de `src/index.css`; el contraste de cada par de colores es de al menos 5,18:1 (calculado). La revisión de las vistas la hizo el mismo agente que las escribió, no un revisor aparte.
- **D-17** El token JWT se guarda en `localStorage` (simple de explicar; la expiración es de 8 h y un 401 cierra la sesión). Alternativa más segura, si se pidiera: cookie `HttpOnly`.
- **D-18** El estado de los listados (búsqueda, página, filtros) vive en la URL: se puede recargar o compartir la vista.
- **D-19** Las pruebas nunca tocan la base de desarrollo: Jest y Playwright usan `stockpyme_test` y se niegan a correr si el nombre no termina en `_test`.
- **D-20** Playwright usa el Edge instalado en Windows (sin descargar navegadores) y Chromium en CI. Prueba el build de producción servido con `vite preview`, con su propia API en el puerto 3100.
- **D-21** En las pruebas automáticas el límite de login sube a 1000 intentos por minuto; el límite real (5) se probó a mano y Newman corre con él.
- **D-23** Infraestructura en una sola plantilla de CloudFormation (gratis, se borra con un comando) en lugar de Terraform: no requiere instalar nada más ni guardar estado.
- **D-24** La API se construye en la propia EC2 desde el repositorio público (sin ECR): una pieza menos que configurar y pagar.
- **D-25** Secretos en SSM Parameter Store estándar (sin costo) en lugar de Secrets Manager (cobra por secreto).
- **D-26** IP elástica para que el origen de CloudFront no cambie si la instancia se reinicia; cuesta lo mismo que la IPv4 pública que tendría igual.
- **D-27** El presupuesto mide el consumo bruto (sin créditos): con créditos incluidos marcaría 0 y nunca avisaría.
- **D-28** El informe se escribe en Markdown y el mismo script genera el PDF y un Word editable (`INFORME.docx`, a pedido de Kevin): queda versionado, se regenera con las evidencias nuevas y las tablas no se copian a mano. Si Kevin edita el Word a mano, ese archivo pasa a ser su versión final y no debe regenerarse encima.
- **D-29** Región us-east-2 en lugar de us-east-1 (DATOS.md y PROMPT.md): la SCP de la organización de la cuenta solo permite us-east-2. La plantilla arma el DNS del origen EC2 según la región.
- **D-22** Newman queda como dependencia de desarrollo del backend, con un script que lee las credenciales de `.env`. La colección no guarda contraseñas.

## Avisos conocidos

- Prisma 7.10 con `pg` 8.23 muestra en las pruebas un aviso de obsolescencia (`client.query() when the client is already executing a query`). Viene del intérprete interno de Prisma en transacciones, no del código del proyecto; no afecta los resultados.
- `npm audit` del backend: 3 avisos "high" por `effect` (ReDoS en `Schema.TemplateLiteral`), que llega a través de `@prisma/config`, la configuración de la CLI de Prisma (necesaria para `migrate deploy`). No procesa datos de los usuarios. La única corrección que ofrece npm es bajar a Prisma 6.12 (cambio mayor), así que no se aplicó; se revisará cuando salga una versión 7.x corregida. Newman 6.2.3 (la última) añade unos 20 avisos más en sus propias dependencias. Es solo de desarrollo: corre en local y en CI contra nuestra API y no va en la imagen de producción.
- El build del frontend avisa que el paquete JS pesa 539 kB (164 kB comprimido). Funciona; dividirlo por rutas es una mejora posible.
- La imagen Docker pesa unos 840 MB, sobre todo por la CLI de Prisma que aplica las migraciones. Es una optimización pendiente y no afecta el funcionamiento.

## Avisos sobre la guía frente a PROMPT.md

- La guía pide que en el video aparezcan en cámara todos los integrantes. En modalidad individual, Kevin debe salir en cámara.
- No se encontraron contradicciones entre la guía y PROMPT.md.
