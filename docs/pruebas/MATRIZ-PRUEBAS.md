# Matriz de pruebas — StockPyme

Relaciona cada requisito con las pruebas que lo comprueban y con su resultado real.
Los resultados salen de ejecuciones guardadas en [`evidencias/`](evidencias/); nada está escrito a mano.

## Resumen de la última ejecución local (17-dic-2026)

| Nivel | Herramienta | Qué prueba | Cantidad | Resultado | Evidencia |
|---|---|---|---|---|---|
| Unitarias | Jest + ts-jest | Reglas puras: máquina de estados, total, stock, roles, filtro de errores, conexión TLS | 28 pruebas en 5 suites | 28/28 ok | [`jest-backend.txt`](evidencias/jest-backend.txt) |
| Integración | Jest + Supertest + PostgreSQL real (`stockpyme_test`) | API completa: auth, roles, CRUD, pedidos, concurrencia, CHECK | 28 pruebas en 2 suites | 28/28 ok | [`jest-backend.txt`](evidencias/jest-backend.txt) |
| API (caja negra) | Postman + Newman | 30 peticiones GET/POST/PATCH/DELETE con errores 400/401/403/404/409 | 30 peticiones, 69 aserciones | 69/69 ok | [`newman-local.txt`](evidencias/newman-local.txt) |
| Extremo a extremo | Playwright (Edge) | Login, validación de formularios, flujo de pedido, permisos | 9 escenarios × 3 tamaños = 27 | 27/27 ok | [`playwright-local.txt`](evidencias/playwright-local.txt) |

Total: **56 pruebas de backend + 30 peticiones Postman + 27 pruebas de interfaz**, sin fallos.

Cómo repetirlas (requiere `docker compose up -d` y `backend/.env`):

```powershell
npm --prefix backend test
```

```powershell
npm --prefix frontend run test:e2e
```

Para Newman hay que tener una API arriba (por ejemplo `npm --prefix backend run start:prod`):

```powershell
npm --prefix backend run test:api
```

## Matriz requisito → prueba

Abreviaturas: **U** unitaria, **I** integración (Jest + Supertest), **P** Postman/Newman, **E** Playwright.

| Req. | Caso de prueba | Nivel | Entrada | Resultado esperado | Estado |
|---|---|---|---|---|---|
| RF-01 | Login correcto devuelve token y `/auth/me` el usuario | I, P, E | Credenciales semilla | 200 + JWT; panel visible | ok |
| RF-01 | Contraseña incorrecta | I, P, E | Contraseña errada | 401 "Correo o contraseña incorrectos" (no revela si el correo existe) | ok |
| RF-01 | Login sin datos o con correo mal escrito | P, E | `{}` / `no-es-un-correo` | 400 con detalle por campo; en la interfaz, error junto al campo sin llamar a la API | ok |
| RF-01 | Sin token o token alterado | I, P | Sin `Authorization` | 401 con cuerpo de error uniforme | ok |
| RF-01 | Cerrar sesión protege las rutas | E | Clic en "Cerrar sesión" y abrir `/pedidos` | Vuelve a `/login` | ok |
| RF-02 | CRUD de categorías | I, P | Crear, editar, listar, borrar | 201/200 | ok |
| RF-02 | Categoría repetida | P | Mismo nombre | 409 | ok |
| RF-02 | Borrar categoría con productos | I, P | `DELETE /categories/:id` | 409 | ok |
| RF-03 | Crear producto con stock inicial | I, P | `initialStock: 2` | 201, stock 2 y movimiento `ENTRADA` | ok |
| RF-03 | El stock no se edita a mano | I, P | Campo `stock` en el cuerpo | 400 (campo no permitido) | ok |
| RF-03 | Validación de producto | I, E | Precio con 3 decimales, SKU corto, stock mínimo −1 | 400 con detalle; en la interfaz, un mensaje por campo | ok |
| RF-03 | Producto con historial se desactiva | I, P | `DELETE /products/:id` | 200 `action: deactivated` | ok |
| RF-03 | Producto inexistente / id no numérico | I, P | `/products/999999`, `/customers/abc` | 404 / 400 | ok |
| RF-04 | Documento de cliente duplicado | I, E | Documento existente | 409; la interfaz lo muestra junto al campo | ok |
| RF-04 | Vaciar un campo opcional del cliente lo borra | I | `PATCH` con `phone: ""` | `phone: null` | ok |
| RF-05 | El servidor fija precio y total | I, P, E | 3 × $13.000 | `unitPrice` 13000, total 39000 | ok |
| RF-05 | Total o precio enviado por el cliente | I, P | Campo `total` | 400 | ok |
| RF-05 | Solo se edita o borra un pedido PENDIENTE | U, I, P | `PATCH`/`DELETE` sobre CONFIRMADO | 409 | ok |
| RF-05 | Producto repetido en un pedido | I | Mismo `productId` dos veces | 400 | ok |
| RF-06 | Transiciones válidas | U, I, P, E | PENDIENTE→CONFIRMADO→ENTREGADO; cancelar desde PENDIENTE o CONFIRMADO | 200 | ok |
| RF-06 | Transiciones no válidas | U, I, P | Entregar un PENDIENTE, cancelar un ENTREGADO, etc. | 409 | ok |
| RF-07 | Confirmar descuenta stock y registra `SALIDA` | I, P, E | Pedido de 3 con stock 5 | Stock 2 y movimiento `SALIDA` | ok |
| RF-07 | Stock insuficiente | I, P, E | Pedido de 3 con stock 2 | 409 "disponible 2, solicitado 3"; stock y estado sin cambios | ok |
| RF-07 | Confirmaciones simultáneas | I | 5 pedidos de 3 unidades con stock 10, en paralelo | 3 × 200 y 2 × 409; stock final 1, nunca negativo | ok |
| RF-07 | Confirmar dos veces a la vez el mismo pedido | I | 2 peticiones paralelas | 1 × 200 y 1 × 409; se descuenta una vez | ok |
| RF-08 | Cancelar un CONFIRMADO devuelve el stock | I, E | Cancelar tras confirmar | Stock restaurado y movimiento "Devolución por cancelación" | ok |
| RF-08 | Cancelar un PENDIENTE no toca el stock | I | Cancelar sin confirmar | Stock igual | ok |
| RF-09 | Movimientos manuales | U, I | `SALIDA` mayor al stock; `AJUSTE` negativo | 409; el ajuste descuenta | ok |
| RF-09 | Consultar movimientos de un producto | P, E | `GET /stock-movements?productId=` | `ENTRADA` y `SALIDA` listadas | ok |
| RF-10 | Panel | I, P, E | `GET /dashboard/summary` | Ventas, pedidos por estado y stock bajo | ok |
| RF-11 | Paginación, búsqueda y filtro de stock bajo | I, P | `?search=&page=&pageSize=&lowStock=true` | Formato `{data, meta}` correcto | ok |
| RF-12 | Salud | I, P | `GET /health` | 200, `database: up`, < 1 s | ok |
| RNF-01 | Límite de intentos de login | Manual + P | 6 logins seguidos en un minuto | 429 desde el sexto (visto también al repetir Newman dentro del mismo minuto) | ok |
| RNF-02 | Autorización en la API, no solo en la interfaz | U, I, P, E | VENDEDOR crea categoría/producto o abre `/productos/nuevo` | 403 en la API; la interfaz oculta el botón y redirige | ok |
| RNF-03 | `CHECK (stock >= 0)` en la base | I | `UPDATE` directo a −1 | La base lo rechaza | ok |
| RNF-03 | Dinero exacto | U, P | 3 × 0,10 + 0,20 (en coma flotante daría 0,5000000000000001); precio `12500.50` | Aritmética decimal; JSON `"12500.5"` | ok |
| RNF-01 | Conexión TLS a la base en la nube | U | `DATABASE_SSL=true` con `sslmode` en la URL | Se valida con el CA de AWS; sin archivo de CA la API no arranca | ok |
| RNF-04 | Sin cambios parciales | I | Pedido con un ítem sin stock | Ningún ítem descontado | ok |
| RNF-05 | Responsive 375 / 768 / 1440 | E | 9 escenarios en cada tamaño | Sin desbordamiento horizontal; tabla en escritorio, tarjetas en móvil | ok |
| RNF-06 | Accesibilidad básica | E | Pruebas que buscan por rol y etiqueta (`getByRole`, `getByLabel`) | Los controles tienen nombre accesible y `aria-invalid` en errores | ok |
| RNF-08 | Error uniforme | U, P | Toda respuesta 4xx | `{statusCode, error, message, path, timestamp}` | ok |
| RNF-10 | 500 sin traza | U | Error inesperado | 500 genérico, la traza solo en el log | ok |

## Decisiones del entorno de pruebas

- **Base de datos aparte.** Jest y Playwright usan `stockpyme_test`; su configuración se niega a correr si el nombre no termina en `_test`. Así las pruebas no ensucian los datos de la demostración.
- **Playwright levanta su propia API (puerto 3100) y el build de producción del frontend (puerto 5180)**, para no chocar con los servidores de desarrollo y probar el mismo paquete que se publicaría en S3.
- **Límite de login en pruebas.** La API de Playwright sube `LOGIN_MAX_ATTEMPTS` a 1000, igual que las pruebas de integración, porque 27 escenarios inician sesión muchas veces por minuto. El límite real (5 por minuto) se comprobó a mano, y Newman corre con el valor real.
- **Navegador.** En Windows se usa el Microsoft Edge instalado (`channel: 'msedge'`), sin descargar navegadores. En CI, Playwright instala Chromium.

## Ejecución en la nube (17-dic-2026)

URL: <https://d2c0o8xkpoysel.cloudfront.net> (AWS us-east-2).

| Prueba | Resultado | Evidencia |
|---|---|---|
| Prueba de humo: SPA, ruta de React, salud de la API, 401 y 404 en JSON, HTTP → HTTPS | 6/6 ok | [`aws-humo.txt`](evidencias/aws-humo.txt) |
| Postman + Newman | 30 peticiones, 69/69 aserciones ok | [`newman-aws.txt`](evidencias/newman-aws.txt) |
| Playwright, suite de inicio de sesión (1440 px) | 3/3 ok | [`playwright-aws.txt`](evidencias/playwright-aws.txt) |
| Estado de los recursos (CLI de AWS) | Pila completa, RDS sin acceso público, sin SSH | [`aws-recursos.txt`](evidencias/aws-recursos.txt) |

Contra la nube solo se corre la suite de login de Playwright: las demás crean pedidos y alterarían los datos de la demostración. Un primer intento, lanzado en el mismo minuto que Newman, recibió 429 por el límite real de inicios de sesión (comportamiento esperado); repetido un minuto después pasó 3/3.
