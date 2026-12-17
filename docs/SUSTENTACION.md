# Guía de sustentación — StockPyme

Para explicar cada parte con tus palabras. Las equivalencias con Spring Boot y Angular te ayudan a traducir lo que ya sabes.

## 1. Cómo funciona cada parte

### Recorrido de una petición (de clic a base de datos)

1. En React, el usuario pulsa "Confirmar". `OrderDetailPage` llama a `ordersApi.confirm(id)` (`frontend/src/api/endpoints.ts`).
2. `api()` (`frontend/src/api/client.ts`) hace `fetch('/api/v1/orders/5/confirm')` con la cabecera `Authorization: Bearer <token>`.
3. En la nube, CloudFront ve que la ruta empieza por `/api/` y la envía a la EC2 sin caché. En local hace lo mismo el proxy de Vite.
4. En NestJS la petición pasa por Helmet (cabeceras de seguridad) y CORS. Después, por las guardas globales: `ThrottlerGuard` (límite de intentos), `JwtAuthGuard` (token válido) y `RolesGuard` (rol permitido).
5. `OrdersController.confirm()` recibe el id ya validado (`IdPipe`) y llama a `OrdersService.confirm()`.
6. El servicio abre una **transacción**. Primero cambia el estado con `UPDATE ... WHERE status = 'PENDIENTE'`. Luego, por cada producto (ordenados por id para evitar bloqueos cruzados), `StockService.apply()` ejecuta `UPDATE products SET stock = stock - n WHERE id = ? AND stock >= n` y registra un movimiento `SALIDA`.
7. Si algún `UPDATE` no afecta filas, falta stock: se lanza `ConflictException` (409) y PostgreSQL deshace **todo**.
8. `AllExceptionsFilter` convierte cualquier error al formato único `{statusCode, error, message, details?, path, timestamp}`. React lo muestra en una alerta.

### Piezas del backend (`backend/src`)

| Pieza | Qué hace |
|---|---|
| `main.ts` + `setup-app.ts` | Arranque: prefijo `/api/v1`, Helmet, CORS, `ValidationPipe`, Swagger |
| `*.controller.ts` | Rutas HTTP; solo reciben, validan y delegan |
| `*.service.ts` | Lógica de negocio |
| `dto/*.ts` | Forma y validación de los datos de entrada (class-validator) |
| `common/guards` | Autenticación JWT y autorización por rol |
| `common/filters/all-exceptions.filter.ts` | Formato único de error; traduce errores de Prisma (P2002 → 409, P2025 → 404) |
| `orders/order-rules.ts` | Reglas puras: máquina de estados y cálculo del total (fáciles de probar) |
| `stock-movements/stock.service.ts` | Único lugar que cambia el stock |
| `prisma/schema.prisma` + `migrations/` | Modelo de datos y migraciones versionadas |

### Piezas del frontend (`frontend/src`)

| Pieza | Qué hace |
|---|---|
| `router.tsx` | Rutas, rutas protegidas (`RequireAuth`) y solo-ADMIN |
| `auth/AuthContext.tsx` | Sesión: token en `localStorage`; un 401 cierra la sesión |
| `api/` | Cliente HTTP y una función por endpoint |
| `pages/` | Una vista por ruta |
| `components/ui/` | Piezas reutilizables (botón, campo, tabla, diálogo, estados) |
| `lib/hooks.ts` | Estado de los listados en la URL (búsqueda, página) |
| `index.css` | Tema: todos los colores y tipografías en un solo lugar |

## 2. Por qué se eligió cada cosa

| Decisión | Por qué | Alternativa descartada |
|---|---|---|
| PostgreSQL | Transacciones, `CHECK`, `NUMERIC` exacto para dinero | MongoDB: el problema es relacional y transaccional |
| Actualización condicional del stock | Atómica, sin condición de carrera | Leer el stock y luego escribirlo: dos usuarios pueden leer lo mismo |
| El servidor calcula el total | El cliente no es confiable | Aceptar el total del navegador |
| JWT en cabecera | API sin estado, fácil de probar en Postman | Sesiones con cookie |
| Un solo dominio (CloudFront) | HTTPS sin dominio propio, sin CORS complejo | API en otro dominio |
| CloudFormation | Toda la nube en un archivo; se borra con un comando | Crear todo a mano en la consola |
| Pruebas con PostgreSQL real | La concurrencia y los `CHECK` solo se prueban de verdad en la base real | Simular la base (mocks) |

## 3. Equivalencias NestJS ↔ Spring Boot

| NestJS (este proyecto) | Spring Boot | Ejemplo en el código |
|---|---|---|
| `@Module({ controllers, providers })` | `@Configuration` / escaneo de paquetes | `orders/orders.module.ts` |
| `@Controller('orders')` | `@RestController @RequestMapping("/orders")` | `orders.controller.ts` |
| `@Get(':id')`, `@Post()`, `@Patch()` | `@GetMapping("/{id}")`, `@PostMapping`, `@PatchMapping` | |
| `@Param('id', IdPipe)` | `@PathVariable Long id` | |
| `@Body() dto: CreateOrderDto` | `@RequestBody @Valid CreateOrderDto dto` | |
| `@Injectable()` + inyección por constructor | `@Service` + inyección por constructor | `OrdersService` |
| class-validator (`@IsInt`, `@Min`) | Bean Validation (`@NotNull`, `@Min`) | `dto/*.ts` |
| `ValidationPipe` global | `@Valid` + `MethodArgumentNotValidException` | `setup-app.ts` |
| Guard (`CanActivate`) | Filtro de Spring Security / `@PreAuthorize` | `jwt-auth.guard.ts`, `roles.guard.ts` |
| `@Roles(Role.ADMIN)` | `@PreAuthorize("hasRole('ADMIN')")` | `products.controller.ts` |
| Exception filter global | `@ControllerAdvice` + `@ExceptionHandler` | `all-exceptions.filter.ts` |
| `ConflictException` | `ResponseStatusException(HttpStatus.CONFLICT)` | |
| Prisma (`prisma.order.findMany`) | Spring Data JPA (`orderRepository.findAll`) | |
| `prisma.$transaction(async tx => …)` | `@Transactional` | `orders.service.ts` |
| Migraciones de Prisma | Flyway / Liquibase | `prisma/migrations/` |
| `ConfigModule` + validación de env | `application.yml` + `@ConfigurationProperties` | `config/env.validation.ts` |
| `@nestjs/swagger` | springdoc-openapi | `/api/docs` |
| Jest + Supertest | JUnit + MockMvc / RestAssured | `backend/test/` |

## 4. Equivalencias React ↔ Angular

| React (este proyecto) | Angular | Ejemplo |
|---|---|---|
| Componente función (`function ProductsPage()`) | `@Component` con plantilla | `pages/ProductsPage.tsx` |
| JSX | Plantilla HTML con `*ngIf`, `*ngFor` (o `@if`, `@for`) | `{items.map(...)}` ≈ `@for` |
| Props | `@Input()` | `<Badge tone="ok">` |
| Callback en props (`onClose`) | `@Output()` + `EventEmitter` | `Dialog` |
| `useState` | Propiedad del componente / signal | |
| `useEffect` | `ngOnInit` / `ngOnChanges` / `effect()` | |
| Context (`AuthContext`) | Servicio `@Injectable({ providedIn: 'root' })` | `auth/AuthContext.tsx` |
| React Router + `RequireAuth` | Angular Router + `canActivate` guard | `router.tsx` |
| TanStack Query (`useQuery`) | Servicio con `HttpClient` + RxJS (caché a mano) | `useQuery({ queryKey: ['products'] })` |
| React Hook Form + Zod | Reactive Forms + `Validators` | `ProductFormPage.tsx` |
| `fetch` en `api/client.ts` | `HttpClient` + interceptor (token, 401) | |
| Vite | Angular CLI (esbuild) | |
| Tailwind CSS | Angular Material / Bootstrap / SCSS | |

## 5. Preguntas probables y respuestas

1. **¿Qué pasa si dos vendedores confirman pedidos del último producto al mismo tiempo?**
   Cada confirmación hace `UPDATE ... SET stock = stock - n WHERE stock >= n`, que PostgreSQL ejecuta de forma atómica por fila. El segundo `UPDATE` ya no encuentra stock suficiente, no afecta filas y su transacción se revierte con 409. Hay una prueba de integración con cinco confirmaciones simultáneas sobre 10 unidades: pasan tres y dos reciben 409.

2. **¿Por qué no comprobar el stock con un `SELECT` antes de descontar?**
   Porque entre el `SELECT` y el `UPDATE` otro usuario puede descontar (condición de carrera). La actualización condicional junta comprobación y escritura en una sola operación.

3. **¿Y si un pedido tiene tres productos y solo falta uno?**
   Todo ocurre en una transacción: si un producto falla, PostgreSQL deshace los descuentos ya hechos y el pedido sigue `PENDIENTE`. Lo verifican una prueba de integración, Postman ("Stock intacto tras el 409") y Playwright.

4. **¿Por qué el navegador no envía el precio ni el total?**
   Porque cualquiera puede modificar una petición. El servidor toma el precio del producto en ese momento (lo guarda como `unitPrice` para que no cambie si después sube el precio) y calcula el total con decimales exactos. Si el cliente envía `total`, recibe 400.

5. **¿Cómo se protege la API si alguien oculta un botón en la interfaz?**
   La autorización está en la API: `RolesGuard` lee `@Roles(Role.ADMIN)` y responde 403. Ocultar botones es solo comodidad para el usuario. Hay pruebas en Postman y Playwright que llaman a la API directamente como VENDEDOR.

6. **¿Qué códigos HTTP usa y cuándo?**
   200 (consulta o acción correcta), 201 (creado), 400 (datos inválidos, con detalle por campo), 401 (sin token o token inválido), 403 (rol sin permiso), 404 (no existe), 409 (conflicto: duplicado, transición no permitida, stock insuficiente, borrar con historial), 429 (demasiados intentos de login), 500 (error inesperado, sin traza) y 503 (`/health` cuando la base no responde).

7. **¿Cómo se guardan las contraseñas?**
   Con bcrypt (hash con sal), nunca en texto plano. El login responde el mismo mensaje si el correo no existe o si la contraseña es incorrecta, y compara contra un hash falso para tardar lo mismo, así no revela qué correos existen.

8. **¿Por qué JWT y dónde se guarda?**
   La API no guarda sesiones, y el token viaja en la cabecera `Authorization`, fácil de reenviar por CloudFront y de usar en Postman. Se guarda en `localStorage` y expira en 8 horas. Un 401 cierra la sesión. Más seguro sería una cookie `HttpOnly`, a cambio de manejar CSRF.

9. **¿Qué es CORS y por qué casi no lo necesitan?**
   Es la regla del navegador que bloquea peticiones a otro origen salvo que el servidor lo permita. Como CloudFront sirve la SPA y la API desde el mismo dominio, el navegador no hace peticiones de origen cruzado. Aun así, la API tiene una lista de orígenes permitidos.

10. **¿Por qué la base de datos no es pública?**
    RDS tiene `PubliclyAccessible: false` y su grupo de seguridad solo acepta el puerto 5432 desde el grupo de seguridad de la EC2. Desde internet no se puede llegar a la base.

11. **¿Cómo administran la EC2 sin SSH?**
    Con AWS Systems Manager: Session Manager para una consola y Run Command para desplegar (`05-actualizar-api.ps1`). No hay puerto 22 abierto ni llaves que proteger.

12. **¿Cuánto cuesta y cómo evitan cobros?**
    Usa el Free plan de AWS: créditos para cuentas nuevas, sin cobro a la tarjeta mientras la cuenta siga en ese plan. El consumo estimado es de unos 0,90 USD de créditos por día. Antes de crear nada se configuró una alerta de presupuesto por correo, que mide el consumo sin descontar créditos. Todo se borra con `99-eliminar.ps1`.

13. **¿Qué limitaciones tiene el despliegue?**
    El tramo CloudFront → EC2 va por HTTP porque no hay dominio propio para el certificado del origen. La instancia es una sola (sin alta disponibilidad). La lista de prefijos admite cualquier distribución de CloudFront, y una cabecera secreta lo cerraría del todo.

14. **¿Qué pruebas hicieron y qué encontraron?**
    - 28 pruebas unitarias.
    - 28 de integración con PostgreSQL real.
    - 30 peticiones de Postman con 69 aserciones.
    - 27 pruebas de Playwright en 3 tamaños.

    Encontraron errores reales: el formulario de pedido solo ofrecía los primeros 100 productos, vaciar el teléfono de un cliente no lo borraba y la conexión TLS a RDS esperaba el certificado como texto.

15. **¿Por qué React y NestJS si usted trabaja con Angular y Spring Boot?**
    Los conceptos son los mismos (ver las tablas de equivalencias): módulos, controladores, servicios, inyección de dependencias, DTO validados, guardas y filtros de excepciones. NestJS se inspira en Angular y se parece mucho a Spring. Usar TypeScript en las dos capas permitió compartir el lenguaje y detectar errores de tipos al compilar.

[REVISAR KEVIN: practica cada respuesta en voz alta con tus palabras. Si el docente pregunta por algo que no aparece aquí, busca el archivo en la tabla de la sección 1.]
