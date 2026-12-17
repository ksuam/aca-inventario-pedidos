# Documento de arquitectura: StockPyme

Autor: Kevin Alexander Sua Martinez (modalidad individual)
Asignatura: Ingeniería Web · Actividad 1 de la ACA

> **Negocio ficticio.** "Ferretería El Tornillo" es un caso inventado para la actividad académica. Todos los datos (productos, clientes, usuarios) son de prueba.

## 1. Caso de negocio y alcance

Una ferretería pequeña registra inventario y pedidos en cuadernos y hojas de Excel. Consecuencias:

- Vende productos que ya no tiene (el Excel no se actualiza al vender).
- No sabe cuándo reponer: nadie compara el stock con un mínimo.
- No hay trazabilidad: si el stock no cuadra, no se sabe quién lo movió ni por qué.

**StockPyme** es una aplicación web que centraliza existencias y pedidos, descuenta el stock al confirmar un pedido y avisa de productos por debajo del mínimo.

**Fuera de alcance:** pagos, facturación electrónica, correos, chat, IA, microservicios y varias sucursales.

## 2. Requisitos funcionales

| ID | Requisito | Rol |
|---|---|---|
| RF-01 | Iniciar sesión con correo y contraseña; consultar el usuario actual. No hay registro público. | Todos |
| RF-02 | CRUD de categorías. Eliminar una categoría con productos responde 409. | ADMIN (VENDEDOR consulta) |
| RF-03 | CRUD de productos con SKU único, precio, stock mínimo y estado activo. El stock no se edita en el formulario. Un producto con historial se desactiva en vez de borrarse. | ADMIN (VENDEDOR consulta) |
| RF-04 | CRUD de clientes con documento único. | ADMIN, VENDEDOR |
| RF-05 | Crear, editar y eliminar pedidos en estado `PENDIENTE`. El servidor fija `unitPrice` y calcula el total. | ADMIN, VENDEDOR |
| RF-06 | Cambiar el estado de un pedido: confirmar, entregar y cancelar, según la máquina de estados. | ADMIN, VENDEDOR |
| RF-07 | Confirmar descuenta stock y registra movimientos `SALIDA` en una transacción; si falta stock, 409 sin cambios. | ADMIN, VENDEDOR |
| RF-08 | Cancelar un pedido `CONFIRMADO` devuelve el stock con movimientos `ENTRADA`. | ADMIN, VENDEDOR |
| RF-09 | Registrar movimientos manuales de stock (`ENTRADA`, `SALIDA`, `AJUSTE`) y consultarlos. | ADMIN registra; ambos consultan |
| RF-10 | Panel con ventas, pedidos por estado y productos con stock bajo. | Todos |
| RF-11 | Listados con paginación, búsqueda y filtros. | Todos |
| RF-12 | Endpoint de salud que comprueba la base de datos. | Público |

### Máquina de estados del pedido

```mermaid
stateDiagram-v2
    [*] --> PENDIENTE
    PENDIENTE --> CONFIRMADO: confirm (descuenta stock)
    CONFIRMADO --> ENTREGADO: deliver
    PENDIENTE --> CANCELADO: cancel
    CONFIRMADO --> CANCELADO: cancel (devuelve stock)
    ENTREGADO --> [*]
    CANCELADO --> [*]
```

Cualquier otra transición responde **409 Conflict**.

## 3. Requisitos no funcionales

| ID | Categoría | Requisito |
|---|---|---|
| RNF-01 | Seguridad | Contraseñas con hash bcrypt; JWT con expiración; límite de intentos en login; cabeceras de seguridad (Helmet); CORS con lista de orígenes; secretos en variables de entorno. |
| RNF-02 | Seguridad | Autorización por rol aplicada en la API (guardas), no solo ocultando botones. |
| RNF-03 | Integridad | Stock nunca negativo: actualización condicional `UPDATE ... WHERE stock >= n` y `CHECK (stock >= 0)` en la base. Dinero en `NUMERIC(12,2)`. |
| RNF-04 | Fiabilidad | Operaciones de stock y pedidos dentro de transacciones. |
| RNF-05 | Usabilidad | Interfaz en español, responsive en 375, 768 y 1440 px, estados de carga, vacío, error y éxito. |
| RNF-06 | Accesibilidad | HTML semántico, foco visible, etiquetas en formularios y contraste AA. |
| RNF-07 | Mantenibilidad | TypeScript en ambas capas, lint y pruebas en CI, migraciones versionadas. |
| RNF-08 | Interoperabilidad | API REST bajo `/api/v1`, documentada con OpenAPI (Swagger en `/api/docs`). Errores con formato único. |
| RNF-09 | Costo | Despliegue en AWS solo con recursos de la capa gratuita. |
| RNF-10 | Observabilidad | Registro de peticiones y errores en el servidor sin exponer trazas al cliente. |

## 4. Diagramas C4

### 4.1 Nivel 1: contexto

```mermaid
flowchart TB
    admin["Administrador<br/>(ADMIN)"]
    seller["Vendedor<br/>(VENDEDOR)"]
    sys["StockPyme<br/>Controla inventario y pedidos"]
    admin -- "Gestiona catálogo, stock y usuarios" --> sys
    seller -- "Registra clientes y pedidos" --> sys
```

### 4.2 Nivel 2: contenedores

```mermaid
flowchart LR
    user["Usuario<br/>(navegador)"]
    subgraph aws["AWS us-east-2 (Ohio)"]
        cf["CloudFront<br/>HTTPS, enrutamiento"]
        s3["S3 privado<br/>SPA React (estáticos)"]
        ec2["EC2 + Docker<br/>API NestJS :3000"]
        rds[("RDS PostgreSQL<br/>privado")]
    end
    user -- "HTTPS" --> cf
    cf -- "/* (OAC)" --> s3
    cf -- "/api/* (HTTP, sin caché)" --> ec2
    ec2 -- "TCP 5432 (TLS)" --> rds
```

| Contenedor | Tecnología | Responsabilidad |
|---|---|---|
| SPA | React 19, Vite, TypeScript, Tailwind | Interfaz, validación en cliente, consumo de la API |
| API | NestJS 12, Prisma 7, Node 26 en Docker | Reglas de negocio, autenticación, autorización, validación |
| Base de datos | PostgreSQL 17 (RDS) | Persistencia e integridad (`CHECK`, `UNIQUE`, claves foráneas) |
| CDN | CloudFront | HTTPS, un solo dominio para SPA y API |

### 4.3 Nivel 3: componentes de la API

```mermaid
flowchart TB
    req["Petición HTTP /api/v1"] --> mw["Helmet + CORS + ValidationPipe"]
    mw --> guards["JwtAuthGuard + RolesGuard + Throttler"]
    guards --> ctrl
    subgraph ctrl["Controladores"]
        authC[AuthController]
        catC[CategoriesController]
        prodC[ProductsController]
        custC[CustomersController]
        ordC[OrdersController]
        stkC[StockMovementsController]
        dashC[DashboardController]
        hC[HealthController]
    end
    subgraph svc["Servicios (lógica de negocio)"]
        authS[AuthService]
        catS[CategoriesService]
        prodS[ProductsService]
        custS[CustomersService]
        ordS[OrdersService]
        stkS[StockService]
        dashS[DashboardService]
    end
    authC --> authS
    catC --> catS
    prodC --> prodS
    custC --> custS
    ordC --> ordS
    stkC --> stkS
    dashC --> dashS
    ordS --> stkS
    svc --> prisma["PrismaService"]
    hC --> prisma
    prisma --> db[("PostgreSQL")]
    filter["AllExceptionsFilter<br/>formato único de error"] -.-> ctrl
```

### 4.4 Componentes del frontend

```mermaid
flowchart TB
    router["React Router"] --> layout["AppLayout (menú, sesión)"]
    layout --> pages["Páginas: Login, Dashboard, Productos, Producto (form/detalle),<br/>Categorías, Clientes, Pedidos, Nuevo pedido, Detalle de pedido"]
    pages --> hooks["Hooks de TanStack Query"]
    pages --> forms["React Hook Form + Zod"]
    hooks --> api["Cliente HTTP (fetch + JWT)"]
    auth["AuthContext (token, rol)"] --> api
    api --> backend["API /api/v1"]
```

## 5. Modelo entidad-relación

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

    USER {
        int id PK
        varchar email UK
        varchar password_hash
        varchar name
        enum role "ADMIN | VENDEDOR"
    }
    CATEGORY {
        int id PK
        varchar name UK
        text description
    }
    PRODUCT {
        int id PK
        varchar sku UK
        varchar name
        numeric price "12,2"
        int stock "CHECK >= 0"
        int min_stock "CHECK >= 0"
        boolean active
        int category_id FK
    }
    CUSTOMER {
        int id PK
        varchar name
        varchar document UK
        varchar phone
        varchar email
    }
    ORDER {
        int id PK
        int customer_id FK
        int user_id FK
        enum status
        numeric total "12,2"
        timestamptz created_at
    }
    ORDER_ITEM {
        int id PK
        int order_id FK
        int product_id FK
        int quantity "CHECK > 0"
        numeric unit_price "12,2"
    }
    STOCK_MOVEMENT {
        int id PK
        int product_id FK
        enum type "ENTRADA | SALIDA | AJUSTE"
        int quantity
        varchar reason
        int order_id FK "opcional"
        int user_id FK
        timestamptz created_at
    }
```

Notas del modelo:

- `AJUSTE` guarda una cantidad con signo (positiva o negativa); `ENTRADA` y `SALIDA` guardan cantidades positivas y el tipo indica el sentido.
- `ORDER_ITEM` tiene `UNIQUE (order_id, product_id)`: un producto aparece una sola vez por pedido.
- Las claves foráneas de `PRODUCT` usan `RESTRICT` para que la base también impida borrar datos con historial.

## 6. Decisiones técnicas clave

| Decisión | Alternativa descartada | Motivo |
|---|---|---|
| Actualización condicional `UPDATE product SET stock = stock - n WHERE id = ? AND stock >= n` dentro de una transacción | Leer, comprobar y escribir (`SELECT` + `UPDATE`) | La lectura previa tiene condición de carrera; la actualización condicional es atómica en PostgreSQL y no necesita bloqueos explícitos. |
| `CHECK (stock >= 0)` en la base | Confiar solo en el código | Segunda barrera si algún código futuro olvida la condición. |
| Transición de estado condicional `UPDATE order SET status='CONFIRMADO' WHERE id=? AND status='PENDIENTE'` | Comprobar el estado en memoria | Evita que dos confirmaciones del mismo pedido descuenten dos veces. |
| JWT en cabecera `Authorization` | Cookies de sesión | API sin estado; CloudFront reenvía la cabecera; más simple de probar con Postman. |
| Un solo dominio de CloudFront para SPA y API | API en otro dominio | HTTPS sin dominio propio, sin contenido mixto y CORS mínimo. |

## 7. Justificación del stack

Kevin trabaja habitualmente con Angular y Spring Boot. El stack pedido es React y NestJS; la tabla indica la equivalencia para sustentarlo.

| Capa | Elección | Versión | Por qué | Equivalente que Kevin conoce |
|---|---|---|---|---|
| Frontend | React + Vite + TypeScript | 19.3 / 8.4 / 7.0 | Librería de componentes más usada; Vite compila rápido | Angular + Angular CLI |
| Estilos | Tailwind CSS | 4.3 | Utilidades, diseño responsive sin CSS suelto | Angular Material / Bootstrap |
| Rutas | React Router | 8.5 | Enrutamiento declarativo y rutas protegidas | Angular Router + guards |
| Estado servidor | TanStack Query | 5.108 | Caché, reintentos y estados de carga/error | Servicios + RxJS |
| Formularios | React Hook Form + Zod | 7.93 / 4.6 | Validación declarativa con tipos | Reactive Forms + Validators |
| Backend | NestJS | 12.7 | Módulos, controladores, servicios e inyección de dependencias | Spring Boot (casi 1:1) |
| ORM | Prisma | 7.10 | Esquema declarativo, migraciones versionadas, tipos generados | Spring Data JPA + Flyway |
| Validación | class-validator | 0.15 | DTO con decoradores | Bean Validation (`@NotNull`, `@Size`) |
| Autenticación | JWT (`@nestjs/jwt`) + bcryptjs | 12.0 / 3.0 | Sin estado; bcryptjs no necesita compilación nativa | Spring Security + JWT |
| Documentación | Swagger (`@nestjs/swagger`) | 12.1 | OpenAPI generado desde el código | springdoc-openapi |
| Base de datos | PostgreSQL | 17 | Transacciones, `CHECK`, `NUMERIC`; disponible en RDS gratuito | — |
| Pruebas | Jest + Supertest, Newman, Playwright | 30.5 / 7.3 / 6.2 / 1.66 | Estándar del ecosistema Node | JUnit + MockMvc, Selenium |
| Contenedores | Docker Compose | 5.8 | PostgreSQL local igual al de la nube | — |
| CI | GitHub Actions | — | Integrado con el repositorio | — |
| Nube | AWS (CloudFront, S3, EC2, RDS) | — | Capa gratuita con créditos para cuentas nuevas | — |

Versiones consultadas en el registro de npm el 2026-12-17. En el backend se usa TypeScript 6.0 y no 7.0 porque ts-jest (`<7`) y typescript-eslint (`<6.1`) aún no admiten la 7. Prisma 7.10.1 es la última estable (la etiqueta `latest` de npm apunta a 8.0.0-rc, que es candidata).

## 8. Matriz de roles del equipo

Modalidad individual: todos los roles los asume Kevin Alexander Sua Martinez. La evidencia es el historial de commits del repositorio.

| Rol | Responsabilidades | Responsable | Evidencia |
|---|---|---|---|
| Arquitectura / Nube | Requisitos, C4, MER, infraestructura AWS | Kevin Alexander Sua Martinez | `docs/arquitectura/`, `infra/` |
| Backend | API NestJS, base de datos, seguridad | Kevin Alexander Sua Martinez | `backend/` |
| Frontend | Interfaz React, accesibilidad, responsive | Kevin Alexander Sua Martinez | `frontend/` |
| QA / Validación | Pruebas unitarias, integración, Postman, Playwright | Kevin Alexander Sua Martinez | `backend/test/`, `postman/`, `frontend/e2e/` |

## 9. Matriz de permisos por rol de la aplicación

| Recurso / acción | ADMIN | VENDEDOR |
|---|---|---|
| Iniciar sesión, ver perfil, panel | Sí | Sí |
| Categorías: consultar | Sí | Sí |
| Categorías: crear, editar, eliminar | Sí | No (403) |
| Productos: consultar | Sí | Sí |
| Productos: crear, editar, desactivar, eliminar | Sí | No (403) |
| Clientes: CRUD | Sí | Sí |
| Pedidos: CRUD y cambios de estado | Sí | Sí |
| Movimientos de stock: consultar | Sí | Sí |
| Movimientos de stock: registrar | Sí | No (403) |
