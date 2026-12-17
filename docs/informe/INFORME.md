<div class="portada">

<p class="institucion">Corporación Unificada Nacional de Educación Superior (CUN)</p>
<p class="actividad">Actividad de Conocimiento Aplicado (ACA)</p>

<h1 class="titulo">StockPyme</h1>
<p class="subtitulo">Sitio web full-stack de inventario y pedidos para una ferretería pequeña,<br/>desplegado en AWS (capa gratuita) y con suite de pruebas de validación</p>

| | |
|---|---|
| **Integrante** | Kevin Alexander Sua Martinez (modalidad individual) |
| **Número de ficha** | 55529 |
| **Programa académico** | Ingeniería de Sistemas |
| **Asignatura** | Ingeniería Web |
| **Docente** | Pedro Daniel Ospina Arias |
| **Fecha de entrega** | [PENDIENTE: fecha de entrega, falta en DATOS.md] |

</div>

## 1. Portada institucional

Ver la página anterior.

## 2. Introducción y alcance

### 2.1 Planteamiento del problema

"Ferretería El Tornillo" (negocio ficticio creado para esta actividad) lleva su inventario y sus pedidos en cuadernos y hojas de Excel. Esto produce tres problemas concretos:

- **Vende lo que no tiene.** El Excel no se actualiza al vender, y un pedido puede comprometer unidades que ya salieron.
- **No sabe cuándo reponer.** Nadie compara el stock de cada producto con un mínimo.
- **No hay trazabilidad.** Si el stock no cuadra, no se sabe quién lo movió ni por qué.

### 2.2 Solución y alcance

**StockPyme** es una aplicación web que centraliza productos, clientes y pedidos. Al confirmar un pedido descuenta el stock de forma atómica, y si falta alguna unidad rechaza la operación completa sin cambios parciales. Registra cada movimiento de inventario con su usuario y su motivo, y avisa de los productos que están por debajo del mínimo.

Dos roles: **ADMIN** gestiona el catálogo y el stock. **VENDEDOR** consulta el catálogo y gestiona clientes y pedidos.

Fuera de alcance: pagos, facturación electrónica, correos, varias sucursales.

### 2.3 Justificación tecnológica

- **Arquitectura desacoplada:** una SPA en React consume una API REST en NestJS. Cada capa se construye, prueba y despliega por separado.
- **PostgreSQL** porque el problema es transaccional: hacen falta transacciones, `CHECK (stock >= 0)` y dinero exacto con `NUMERIC(12,2)`.
- **TypeScript en ambas capas**: un solo lenguaje y errores de tipos detectados al compilar.
- **AWS** porque ofrece una base de datos administrada (RDS) y CDN con HTTPS (CloudFront) dentro del plan gratuito para cuentas nuevas.

### 2.4 Objetivos técnicos

1. Exponer una API RESTful con CRUD completo sobre entidades relacionadas (categorías, productos, clientes, pedidos), con validación, códigos HTTP correctos y un formato único de error.
2. Garantizar la integridad del inventario: el stock nunca es negativo, ni siquiera con confirmaciones simultáneas.
3. Construir una interfaz responsiva (375, 768 y 1440 px) con validación en el cliente y estados de carga, vacío y error.
4. Desplegar la solución en AWS con recursos de la capa gratuita y seguridad básica (red privada para la base, HTTPS, secretos fuera del código).
5. Verificar todo con pruebas automáticas: unitarias, de integración con PostgreSQL real, de API con Postman y de interfaz con Playwright.

## 3. Arquitectura web y organización del equipo

### 3.1 Arquitectura cliente-servidor

```mermaid
flowchart LR
    user["Usuario<br/>(navegador)"]
    subgraph aws["AWS us-east-2 (Ohio)"]
        cf["CloudFront<br/>HTTPS, enrutamiento"]
        s3["S3 privado<br/>SPA React (estáticos)"]
        ec2["EC2 + Docker<br/>API NestJS :3000"]
        rds[("RDS PostgreSQL 17<br/>privado")]
    end
    user -- "HTTPS" --> cf
    cf -- "/* (OAC)" --> s3
    cf -- "/api/* (sin caché)" --> ec2
    ec2 -- "TCP 5432 (TLS)" --> rds
```

El navegador solo habla con CloudFront, por HTTPS. CloudFront entrega la SPA desde un bucket S3 privado y envía `/api/*` a la API en EC2, que es la única que puede conectarse a la base. Como SPA y API comparten dominio, no hay contenido mixto y CORS casi no interviene.

**Componentes de la API (C4, nivel 3).** Cada petición pasa por Helmet, CORS y validación de DTO, y luego por las guardas de límite de intentos, JWT y rol. Después llega a un controlador, que delega en un servicio con la lógica de negocio. Los servicios usan Prisma para hablar con PostgreSQL, y un filtro global convierte cualquier error en el formato único `{statusCode, error, message, details?, path, timestamp}`.

```mermaid
flowchart TB
    req["Petición HTTP /api/v1"] --> mw["Helmet + CORS + ValidationPipe"]
    mw --> guards["Throttler + JwtAuthGuard + RolesGuard"]
    guards --> ctrl["Controladores: Auth, Categories, Products,<br/>Customers, Orders, StockMovements, Dashboard, Health"]
    ctrl --> svc["Servicios (lógica de negocio)<br/>OrdersService usa StockService"]
    svc --> prisma["PrismaService"] --> db[("PostgreSQL")]
    filter["AllExceptionsFilter<br/>formato único de error"] -.-> ctrl
```

**Máquina de estados del pedido.** Cualquier transición distinta de estas responde `409 Conflict`.

```mermaid
stateDiagram-v2
    [*] --> PENDIENTE
    PENDIENTE --> CONFIRMADO: confirmar (descuenta stock)
    CONFIRMADO --> ENTREGADO: entregar
    PENDIENTE --> CANCELADO: cancelar
    CONFIRMADO --> CANCELADO: cancelar (devuelve stock)
```

El documento completo de arquitectura (requisitos RF-01 a RF-12 y RNF-01 a RNF-10, C4 de contexto, contenedores y componentes, y decisiones) está en el repositorio: `docs/arquitectura/ARQUITECTURA.md`.

### 3.2 Modelo de base de datos (MER)

```mermaid
erDiagram
    USER ||--o{ ORDER : "registra"
    USER ||--o{ STOCK_MOVEMENT : "registra"
    CATEGORY ||--o{ PRODUCT : "agrupa"
    CUSTOMER ||--o{ ORDER : "solicita"
    ORDER ||--|{ ORDER_ITEM : "contiene"
    PRODUCT ||--o{ ORDER_ITEM : "aparece en"
    PRODUCT ||--o{ STOCK_MOVEMENT : "tiene"
    ORDER |o--o{ STOCK_MOVEMENT : "origina"
    PRODUCT {
        int id PK
        varchar sku UK
        numeric price "12,2"
        int stock "CHECK >= 0"
        int min_stock
        boolean active
        int category_id FK
    }
    ORDER {
        int id PK
        int customer_id FK
        int user_id FK
        enum status
        numeric total "12,2"
    }
    ORDER_ITEM {
        int order_id FK
        int product_id FK
        int quantity "CHECK > 0"
        numeric unit_price "12,2"
    }
    STOCK_MOVEMENT {
        int product_id FK
        enum type "ENTRADA SALIDA AJUSTE"
        int quantity
        varchar reason
        int order_id FK
    }
```

Siete tablas: `users`, `categories`, `products`, `customers`, `orders`, `order_items` y `stock_movements`. El script SQL completo está en `docs/schema.sql` y las migraciones versionadas en `backend/prisma/migrations/`. Reglas que impone la propia base de datos:

- `CHECK (stock >= 0)`, `CHECK (quantity > 0)`, `CHECK (price >= 0)`.
- `UNIQUE` en SKU, documento del cliente, correo del usuario y `(order_id, product_id)`.
- Claves foráneas con `RESTRICT`: no se borran datos que tienen historial.

### 3.3 Stack tecnológico

| Capa | Tecnología (versión) |
|---|---|
| Frontend | React 19.3, Vite 8.4, TypeScript 7.0, Tailwind CSS 4.3, React Router 8.5, TanStack Query 5.108, React Hook Form 7.93, Zod 4.6 |
| Backend | NestJS 12.7, Prisma ORM 7.10, TypeScript 6.0, class-validator 0.15, @nestjs/jwt 12.0, bcryptjs 3.0, Helmet 9.0, @nestjs/swagger 12.1 |
| Base de datos | PostgreSQL 17 |
| Pruebas | Jest 30.5 + Supertest 7.3, Postman + Newman 6.2, Playwright 1.66 |
| Entorno | Node.js 26, Docker 29 / Docker Compose 5.8, Git, GitHub Actions |
| Nube | AWS: CloudFront, S3, EC2, RDS, Systems Manager, Budgets, CloudFormation |

La justificación detallada y la equivalencia de cada pieza con Spring Boot y Angular están en `docs/arquitectura/ARQUITECTURA.md` (sección 7) y en `docs/SUSTENTACION.md`.

### 3.4 Matriz de roles y evidencia de commits

Modalidad individual: todos los roles los asume Kevin Alexander Sua Martinez.

| Rol | Responsabilidades | Responsable | Evidencia en el repositorio |
|---|---|---|---|
| Arquitectura / Nube | Requisitos, C4, MER, infraestructura AWS | Kevin Alexander Sua Martinez | `docs/arquitectura/`, `infra/`, `docs/aws/` |
| Backend | API NestJS, base de datos, seguridad | Kevin Alexander Sua Martinez | `backend/` |
| Frontend | Interfaz React, accesibilidad, diseño responsivo | Kevin Alexander Sua Martinez | `frontend/` |
| QA / Validación | Pruebas unitarias, de integración, Postman y Playwright | Kevin Alexander Sua Martinez | `backend/test/`, `postman/`, `frontend/e2e/`, `docs/pruebas/` |

{{GIT_RESUMEN}}

[REVISAR KEVIN: los commits llevan la línea "Co-Authored-By: Claude" porque se usó un asistente de IA en el desarrollo. Revisa si el curso pide declararlo y redacta aquí cómo lo usaste.]

## 4. Desarrollo frontend y backend

### 4.1 Backend: API REST

API en `/api/v1`, documentada con OpenAPI (Swagger UI en `/api/docs`). Todas las rutas exigen un token JWT, salvo `POST /auth/login` y `GET /health`.

| Método | Ruta | Descripción | Rol | Códigos |
|---|---|---|---|---|
| POST | `/auth/login` | Inicia sesión, devuelve JWT | Público | 200, 400, 401, 429 |
| GET | `/auth/me` | Usuario actual | Ambos | 200, 401 |
| GET | `/categories` · `/categories/:id` | Lista paginada / detalle | Ambos | 200, 400, 404 |
| POST · PATCH · DELETE | `/categories` · `/categories/:id` | Crear, editar, eliminar | ADMIN | 201/200, 400, 403, 404, 409 |
| GET | `/products` · `/products/:id` | Lista con búsqueda y filtros (categoría, activo, stock bajo) / detalle | Ambos | 200, 400, 404 |
| POST · PATCH · DELETE | `/products` · `/products/:id` | Crear (con stock inicial), editar, eliminar o desactivar | ADMIN | 201/200, 400, 403, 404, 409 |
| GET · POST · PATCH · DELETE | `/customers` · `/customers/:id` | CRUD de clientes | Ambos | 200/201, 400, 404, 409 |
| GET · POST | `/orders` · `/orders/:id` | Lista con filtros / detalle / crear | Ambos | 200/201, 400, 404 |
| PATCH · DELETE | `/orders/:id` | Editar o eliminar (solo `PENDIENTE`) | Ambos | 200, 400, 404, 409 |
| POST | `/orders/:id/confirm` · `/deliver` · `/cancel` | Cambios de estado | Ambos | 200, 404, 409 |
| GET · POST | `/stock-movements` | Consultar / registrar movimiento manual | Ambos / ADMIN | 200/201, 400, 403, 409 |
| GET | `/dashboard/summary` | Ventas, pedidos por estado, stock bajo, ventas de 7 días | Ambos | 200 |
| GET | `/health` | Estado de la API y de la base | Público | 200, 503 |

Decisiones de implementación relevantes:

- **Stock seguro con concurrencia.** Al confirmar, cada producto se descuenta con `UPDATE products SET stock = stock - n WHERE id = ? AND stock >= n` dentro de una transacción. Si alguna fila no se actualiza, la transacción se revierte entera y la API responde 409. El cambio de estado también es condicional (`WHERE status = 'PENDIENTE'`), así que dos confirmaciones simultáneas del mismo pedido descuentan una sola vez.
- **El servidor fija precios y totales.** El cliente solo envía productos y cantidades. `unitPrice` se copia del producto en ese momento, y el total se calcula con aritmética decimal exacta. Si el cliente envía `total`, `unitPrice` o `stock`, recibe 400.
- **Seguridad:**
  - contraseñas con bcrypt;
  - JWT con expiración;
  - límite de 5 intentos de login por minuto (429);
  - cabeceras de Helmet;
  - autorización por rol en la API, no solo en la interfaz;
  - errores 500 sin traza hacia el cliente.

### 4.2 Frontend: módulos

SPA con 10 vistas integradas con la API:

- **Inicio de sesión**, con validación en cliente.
- **Panel**: ventas, pedidos por estado, gráfico de 7 días y stock bajo.
- **Productos**: lista con búsqueda, filtros y paginación; formulario de creación y edición; detalle con historial de movimientos.
- **Categorías** y **Clientes**, con diálogos de creación y edición.
- **Pedidos**: lista, formulario con varias líneas y aviso de stock, y detalle con las acciones permitidas según el estado.

Principios aplicados:

- **Componentes compartidos** (`src/components/ui`) para botones, campos, tablas, diálogos y estados de carga, vacío y error.
- **Validación en el cliente** con Zod, con el mismo mensaje junto a cada campo. Los errores de la API (400 con detalle, 409) se muestran en el campo o en una alerta.
- **HTML semántico y accesible**: enlace "saltar al contenido", etiquetas asociadas a cada campo, `aria-invalid`, foco visible y contraste de al menos 5,18:1 en todos los pares de colores.
- **Responsivo**: la tabla de escritorio pasa a tarjetas en móvil, y el menú lateral pasa a una barra desplazable.

### 4.3 Capturas de la interfaz responsiva

Generadas con Playwright sobre la aplicación en ejecución (`frontend/e2e/capturas.spec.ts`), en los tres tamaños.

<figure><img src="capturas/escritorio-1440-02-panel.png" alt="Panel en escritorio"/><figcaption>Panel en escritorio (1440 px): métricas, ventas de 7 días, pedidos por estado y stock bajo.</figcaption></figure>

<figure><img src="capturas/tableta-768-03-productos.png" alt="Productos en tableta" class="media"/><figcaption>Catálogo en tableta (768 px): búsqueda, filtros, insignias de stock bajo y paginación.</figcaption></figure>

<div class="fila">
<figure><img src="capturas/movil-375-03-productos.png" alt="Productos en móvil"/><figcaption>Catálogo en móvil (375 px): la tabla se convierte en tarjetas.</figcaption></figure>
<figure><img src="capturas/movil-375-06-pedido-409.png" alt="Stock insuficiente en móvil"/><figcaption>Confirmar un pedido sin stock suficiente: el 409 de la API se muestra y el pedido sigue pendiente.</figcaption></figure>
</div>

<figure><img src="capturas/escritorio-1440-05-pedido-nuevo.png" alt="Nuevo pedido"/><figcaption>Nuevo pedido (1440 px): el formulario avisa que la cantidad supera el stock antes de enviarlo.</figcaption></figure>

Todas las capturas (7 vistas × 3 tamaños) están en `docs/informe/capturas/`.

## 5. Propuesta e implementación en la nube (Plus Free Tier)

### 5.1 Proveedor seleccionado: AWS

- **Plan gratuito para cuentas nuevas** (desde julio de 2025): hasta 200 USD en créditos durante un máximo de 6 meses, sin cobros mientras la cuenta siga en el *Free plan*.
- **Servicios necesarios y elegibles:** EC2 (`t3.micro`), RDS PostgreSQL (`db.t4g.micro`), S3, CloudFront y Systems Manager.
- **HTTPS sin dominio propio**, gracias al certificado del dominio `*.cloudfront.net`.
- **PostgreSQL administrado**, el mismo motor y la misma versión (17) que se usan en local.

### 5.2 Arquitectura del ítem gratuito

| Recurso | Configuración | Seguridad |
|---|---|---|
| CloudFront | Un dominio para SPA y API; `/api/*` sin caché, reenvía `Authorization` | HTTPS obligatorio (HTTP redirige) |
| S3 | Bucket privado con los archivos de React | Acceso público bloqueado; solo CloudFront lee (Origin Access Control); cifrado SSE-S3 |
| EC2 `t3.micro` | API NestJS en Docker, Amazon Linux 2023 | Puerto 3000 abierto solo a la lista de prefijos de CloudFront; sin SSH (administración por SSM); disco cifrado; IMDSv2; rol IAM con permisos mínimos |
| RDS `db.t4g.micro` | PostgreSQL 17, 20 GB, Single-AZ | Sin acceso público; 5432 solo desde el grupo de seguridad de EC2; almacenamiento cifrado; conexión TLS validada con el CA de AWS |
| SSM Parameter Store | Secretos (`SecureString`) | Contraseñas y JWT fuera de Git, generados al azar |
| AWS Budgets | Alerta mensual de 10 USD sobre el consumo bruto | Aviso por correo al 50 %, 80 % y 100 % pronosticado |

Toda la infraestructura está en una plantilla de CloudFormation (`infra/cloudformation/stockpyme.yaml`, validada con `cfn-lint`), con la etiqueta `Project=aca-stockpyme`. Los pasos de despliegue están en scripts de PowerShell (`infra/aws/`).

**Variables de entorno de la API en la nube:**

- `DATABASE_URL` (con `sslmode=require`), `DATABASE_SSL=true` y `DATABASE_SSL_CA_FILE`.
- `JWT_SECRET`, `TRUST_PROXY=true`, `LOGIN_MAX_ATTEMPTS=5` y `CORS_ORIGINS` con el dominio de CloudFront.

**Análisis de costo cero.** Con precios de lista aproximados, el consumo es de unos 27 USD al mes en créditos (EC2, IP pública, RDS y discos). S3, CloudFront y SSM quedan dentro de los niveles siempre gratuitos para este volumen. El detalle, los límites del plan y los enlaces a la documentación oficial están en `docs/aws/AWS.md`. No se usan NAT Gateway, balanceador ni Multi-AZ.

**Limitación conocida.** El tramo CloudFront → EC2 va por HTTP porque no hay dominio propio para emitir un certificado en el origen. Solo acepta tráfico de las IP de CloudFront, pero no va cifrado.

### 5.3 Evidencias de despliegue

Desplegado el 17/12/2026 en la región **us-east-2 (Ohio)**. La cuenta pertenece a una organización de AWS cuya política (SCP) solo permite usar servicios regionales en us-east-2, así que se cambió la región prevista (us-east-1) sin cambiar los recursos ni el costo.

**URL pública:** <https://d2c0o8xkpoysel.cloudfront.net>

Estado de los recursos, consultado con la AWS CLI (`docs/pruebas/evidencias/aws-recursos.txt`):

| Recurso | Estado comprobado |
|---|---|
| Pila de CloudFormation `aca-stockpyme` | `CREATE_COMPLETE`, 13 recursos creados |
| RDS PostgreSQL 17.9 `db.t4g.micro` | Acceso público: **No**; almacenamiento cifrado; Single-AZ |
| EC2 `t3.micro` | En ejecución; IMDSv2 obligatorio |
| Grupo de seguridad de la API | Solo puerto 3000 desde la lista de prefijos de CloudFront; sin SSH |
| Grupo de seguridad de la base | Solo puerto 5432 desde el grupo de la API |
| Presupuesto `aca-stockpyme-mensual` | 10 USD, mide el consumo sin descontar créditos |

Prueba de humo contra la URL pública (`docs/pruebas/evidencias/aws-humo.txt`):

| Petición | Resultado |
|---|---|
| `/` y `/productos` (ruta de React) | 200 HTML |
| `/api/v1/health` | 200 JSON, base de datos `up` (conexión TLS a RDS) |
| `/api/v1/products` sin token | 401 JSON (el error de la API no se convierte en la página de React) |
| `/api/v1/no-existe` | 404 JSON |
| `http://` | 301 a `https://` |

<div class="fila">
<figure><img src="capturas/nube-01-login.png" alt="Inicio de sesión en la URL de CloudFront"><figcaption>Inicio de sesión servido por CloudFront.</figcaption></figure>
<figure><img src="capturas/nube-02-panel.png" alt="Panel con datos de RDS"><figcaption>Panel con datos leídos de RDS a través de la API en EC2.</figcaption></figure>
</div>

[PENDIENTE (opcional): capturas de la consola de AWS tomadas por Kevin (pila de CloudFormation, RDS con "Acceso público: No", distribución de CloudFront). La evidencia de la CLI de arriba ya muestra los mismos datos.]

## 6. Serie de pruebas de validación (QA)

### 6.1 Resumen de resultados (ejecución local)

{{RESUMEN_PRUEBAS}}

### 6.2 Matriz de casos de prueba

Niveles: **U** unitaria, **I** integración (Jest + Supertest + PostgreSQL real), **P** Postman/Newman, **E** Playwright.

{{MATRIZ}}

### 6.3 Evidencias

- Pruebas del backend: `docs/pruebas/evidencias/jest-backend.txt`.
- Postman/Newman (30 peticiones, 69 aserciones): `docs/pruebas/evidencias/newman-local.txt`. La colección está en `postman/StockPyme.postman_collection.json`.
- Playwright (27 pruebas en 3 tamaños): `docs/pruebas/evidencias/playwright-local.txt`.
- **En la nube** (https://d2c0o8xkpoysel.cloudfront.net): Newman 30 peticiones y 69 aserciones sin fallos (`newman-aws.txt`); Playwright, suite de inicio de sesión en 1440 px, 3/3 (`playwright-aws.txt`). Contra la nube no se corren las pruebas que crean pedidos, para no alterar los datos de la demostración, y allí rige el límite real de 5 inicios de sesión por minuto.
- Integración continua: `.github/workflows/ci.yml` ejecuta lint, build, Jest, Newman y Playwright en cada cambio. Primera ejecución en GitHub Actions (17/12/2026): backend y frontend en verde, <https://github.com/ksuam/aca-inventario-pedidos/actions/runs/50123802381>.

**Manejo de errores comprobado.** Las pruebas verifican, entre otros casos:

| Caso | Respuesta esperada |
|---|---|
| Datos inválidos | 400, con detalle por campo |
| Sin token | 401 |
| VENDEDOR en una ruta de ADMIN | 403 |
| Recurso inexistente | 404 |
| Duplicado, transición no permitida o stock insuficiente | 409 |
| Demasiados intentos de login | 429 |
| Error inesperado | 500, sin traza hacia el cliente |

Todas las respuestas de error comparten el mismo formato JSON.

## 7. Enlaces del proyecto

| Recurso | Enlace |
|---|---|
| Repositorio Git (frontend y backend, monorepo) | <https://github.com/ksuam/aca-inventario-pedidos> |
| Sitio desplegado en AWS (CloudFront) | <https://d2c0o8xkpoysel.cloudfront.net> |
| Documentación de la API (Swagger) | <https://d2c0o8xkpoysel.cloudfront.net/api/docs> |
| Video de sustentación (YouTube, público o no listado) | [PENDIENTE: enlace del video, falta en DATOS.md] |

## 8. Conclusiones y lecciones aprendidas

[REVISAR KEVIN: estas conclusiones salen de problemas reales del desarrollo. Ajústalas con tu propia experiencia y tu voz.]

**Integración full-stack.**

- La regla de negocio más delicada, no vender lo que no hay, no se resuelve en la interfaz sino en la base de datos. Comprobar el stock en el formulario sirve como aviso, pero solo la actualización condicional dentro de una transacción, más el `CHECK` de la base, garantiza la regla cuando dos vendedores confirman a la vez. La prueba de concurrencia (5 confirmaciones simultáneas sobre 10 unidades: 3 aceptadas, 2 rechazadas con 409) lo demuestra.
- Definir un formato único de error en la API simplificó el frontend: un solo componente muestra los 400 junto a cada campo y los 409 en una alerta.

**Calidad: las pruebas encontraron errores reales.**

- **Selector de pedidos.** Las pruebas de Playwright revelaron que el formulario de pedido solo ofrecía los primeros 100 productos y clientes, el máximo por página de la API. Con pocos datos de demostración nunca se habría notado.
- **Datos de clientes.** Una prueba de integración mostró que vaciar el teléfono o el correo de un cliente no los borraba.
- **El límite de intentos de login** hizo fallar las pruebas automáticas con 429: la protección funcionaba. Se resolvió con un límite alto solo en el entorno de pruebas, y el límite real se verificó aparte.
- **Ejecutar las pruebas de interfaz contra la base de desarrollo la llenó de datos de prueba.** Desde entonces cada nivel de pruebas usa su propia base (`*_test`).

**Nube bajo capa gratuita.**

- "Gratis" en AWS significa créditos que se consumen aunque nadie use la aplicación (≈ 0,90 USD al día). Por eso el presupuesto se creó antes que cualquier recurso y mide el consumo **sin** descontar créditos: con los créditos incluidos marcaría 0 y nunca avisaría.
- Preparar el despliegue sacó a la luz un error que en local no aparecía: la conexión TLS a RDS esperaba el certificado como texto, pero la imagen lo traía como archivo.
- Describir la infraestructura como código (CloudFormation) permite crearla y borrarla completa con un comando, y evita cobros por recursos olvidados.

- **El despliegue real trajo sorpresas que ningún documento anunciaba.** La cuenta del Free plan solo permitía usar la región us-east-2; se detectó con consultas de solo lectura antes de crear nada, y como la plantilla calculaba la región en un solo punto, el cambio fue pequeño.
- **Verificar en la nube encontró lo que en local no aparece:** el límite real de 5 inicios de sesión por minuto bloqueó una prueba lanzada justo después de Newman (la protección funcionaba), y un emoji en la salida de la semilla rompía la AWS CLI en la consola de Windows.

---

<p class="pie">Documento generado el {{FECHA_GENERACION}} a partir de <code>docs/informe/INFORME.md</code> (fuente editable).</p>
