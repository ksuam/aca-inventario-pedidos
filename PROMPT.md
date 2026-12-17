# Prompt maestro: ACA Ingeniería Web, inventario y pedidos

Eres el desarrollador de este proyecto y trabajas en esta carpeta. Construye, prueba, despliega y documenta la aplicación completa descrita aquí. Soy Kevin, un único estudiante (modalidad individual), y trabajo con Angular y Spring Boot; React y NestJS son menos habituales para mí, así que el código debe ser claro y fácil de sustentar.

Lee primero `docs/guia-aca.pdf` (guía y rúbrica), `DATOS.md` (mis datos) y `CLAUDE.md` (reglas). Si este prompt contradice la guía, gana la guía y me avisas.

## 1. Resultado esperado

1. Aplicación web funcionando en local y en AWS con URL pública HTTPS.
2. Repositorio GitHub con frontend, backend, esquema de base de datos y pruebas.
3. Colección Postman y pruebas automatizadas en verde.
4. Informe PDF con las 8 secciones exactas de la guía.
5. Guion del video de máximo 5 minutos y guía de estudio para sustentar.

## 2. Caso de negocio

Una ferretería pequeña lleva inventario y pedidos en cuadernos y Excel: vende productos agotados y no sabe cuándo reponer. La aplicación (nombre provisional: **StockPyme**) controla existencias y pedidos. El negocio es ficticio y el informe debe decirlo; usa solo datos de prueba inventados.

**Roles:** `ADMIN` (todo) y `VENDEDOR` (consulta productos y categorías; gestiona clientes y pedidos).

**Entidades**

| Entidad | Campos principales |
|---|---|
| User | email único, passwordHash, name, role |
| Category | name único, description |
| Product | sku único, name, price, stock, minStock, active, categoryId |
| Customer | name, document único, phone, email |
| Order | customerId, userId, status, total, createdAt |
| OrderItem | orderId, productId, quantity, unitPrice |
| StockMovement | productId, type (ENTRADA, SALIDA, AJUSTE), quantity, reason, orderId opcional, userId, createdAt |

**Reglas de negocio**

- Estados: `PENDIENTE` → `CONFIRMADO` → `ENTREGADO`. Se cancela desde `PENDIENTE` o `CONFIRMADO`. Otra transición responde 409.
- Confirmar descuenta existencias y registra movimientos en una sola transacción. Si falta stock de un producto, responde 409 y no cambia nada.
- Dos confirmaciones simultáneas nunca dejan stock negativo: usa actualización condicional o bloqueo, más `CHECK (stock >= 0)` en la base.
- Cancelar un pedido confirmado devuelve las existencias.
- `unitPrice` guarda el precio del momento; el servidor calcula el total, nunca el cliente.
- El stock solo cambia mediante movimientos o pedidos, no editando el producto.
- Solo se edita o elimina un pedido `PENDIENTE`.
- Eliminar una categoría con productos responde 409. Un producto con historial se desactiva en lugar de borrarse.
- Dinero en `NUMERIC`, nunca en punto flotante.

**Fuera de alcance:** pagos, facturación electrónica, correos, chat, IA, microservicios, varias sucursales.

## 3. Stack

- **Frontend:** React, Vite, TypeScript, Tailwind, React Router, TanStack Query, React Hook Form y Zod.
- **Backend:** NestJS, TypeScript, Prisma, PostgreSQL, class-validator, JWT, Swagger.
- **Pruebas:** Jest y Supertest (backend), Postman con Newman (API), Playwright (interfaz).
- **Local:** Docker Compose para PostgreSQL.
- **CI:** GitHub Actions con lint, build y pruebas.

Usa versiones estables compatibles entre sí, comprobadas en su documentación actual. Monorepo con `frontend/`, `backend/`, `postman/`, `infra/` y `docs/`.

## 4. Backend

- API bajo `/api/v1`; Swagger en `/api/docs`.
- `POST /auth/login`, `GET /auth/me`; CRUD completo de categorías, productos, clientes y pedidos.
- `POST /orders/:id/confirm`, `/deliver` y `/cancel`.
- `GET` y `POST /stock-movements`; `GET /dashboard/summary`; `GET /health` con comprobación de la base.
- Listados con paginación, búsqueda y filtros.
- Errores con formato único y códigos 200, 201, 400, 401, 403, 404, 409 y 500, sin exponer trazas.
- Contraseñas con hash, límite de intentos en login, cabeceras de seguridad, CORS con lista de orígenes, secretos en variables de entorno. Sin registro público.
- Migraciones versionadas, `docs/schema.sql` y datos semilla. Las contraseñas semilla salen de variables de entorno.

## 5. Frontend

Vistas: login, dashboard (ventas, pedidos por estado, stock bajo), productos, formulario de producto, detalle de producto con movimientos, categorías, clientes, pedidos, nuevo pedido y detalle de pedido con acciones.

- Interfaz en español, minimalista pero no plana, agradable de usar. Evita el aspecto de plantilla.
- Responsive en 375, 768 y 1440 px.
- HTML semántico, foco visible, etiquetas en formularios y contraste AA.
- Estados de carga, vacío, error y éxito en cada vista; validación en cliente con mensajes claros.
- Los permisos se aplican siempre en la API; ocultar un botón no basta.

## 6. AWS

Región por defecto: `us-east-1`.

```
Navegador --HTTPS--> CloudFront --/*-----> S3 privado (React)
                               --/api/*--> EC2 (NestJS en Docker) --> RDS PostgreSQL privado
```

Servir todo desde un dominio de CloudFront da HTTPS y evita contenido mixto. Desactiva la caché en `/api/*` y reenvía la cabecera `Authorization`. El fallback de rutas de React no debe convertir los errores 403/404 de la API en `index.html`.

1. Comprueba en la documentación vigente y en la cuenta qué permite el plan gratuito. Usa los tamaños elegibles más pequeños.
2. Confirma que la cuenta está en el **Free plan** y cuántos créditos quedan. Si no lo está, detente y propón una alternativa sin costo.
3. Crea primero una alerta de presupuesto baja con aviso a mi correo.
4. RDS sin acceso público: puerto 5432 solo desde el grupo de seguridad de EC2.
5. EC2 recibe tráfico de la API solo desde CloudFront (lista de prefijos administrada). Administración por SSM, sin abrir SSH.
6. Discos cifrados, bucket privado con Origin Access Control, rol de EC2 con permisos mínimos, secretos fuera de Git.
7. Sin NAT Gateway, balanceador, Multi-AZ ni otros recursos que consuman créditos sin necesidad.
8. Scripts o infraestructura como código en `infra/`, con etiquetas `Project=aca-stockpyme`, y un script de eliminación que **no ejecutas** sin mi orden.
9. Documenta límites de cómputo, almacenamiento y transferencia, consumo estimado de créditos y fecha de vencimiento, con enlaces a la documentación oficial.

En el tramo CloudFront a EC2 el tráfico va por HTTP. Si no hay un dominio propio para cifrarlo, documéntalo como limitación conocida.

## 7. Pruebas

| Tipo | Mínimo de la guía | Objetivo |
|---|---|---|
| Postman con aserciones | 8 peticiones | 14 o más: GET, POST, PATCH, DELETE y errores 400, 401, 403, 404, 409 |
| Unitarias e integración | 4 | 10 o más, centradas en las reglas de negocio |
| Interfaz | No fija número | Login, validación de formulario, flujo completo de pedido y 3 tamaños de pantalla |
| Nube | Conectividad | Newman y prueba de humo contra la URL pública |

Incluye obligatoriamente: stock insuficiente sin cambios parciales, confirmaciones concurrentes, devolución al cancelar y acceso denegado a `VENDEDOR`. Las pruebas de integración usan PostgreSQL real.

## 8. Fases

Mantén `docs/PROGRESO.md` con estado, decisiones y pendientes, para retomar en otra sesión.

0. **Entorno:** revisa Git, Node, Docker, GitHub CLI y AWS CLI. Dime qué falta y cómo instalarlo. Si no puedo usar Docker, propón otra opción.
1. **Arquitectura:** requisitos funcionales y no funcionales, C4 (contexto, contenedores, componentes), MER, justificación del stack y matriz de roles (todos a mi nombre).
2. **Backend** con pruebas.
3. **Frontend** conectado a la API.
4. **QA:** Postman, Playwright y matriz de casos.
5. **AWS:** despliegue y verificación.
6. **Informe y sustentación.**

Al cerrar cada fase ejecuta lint, build y pruebas, corrige lo que falle, haz commits y sigue con la siguiente sin esperarme, salvo en los puntos de la sección 9.

## 9. Cuándo detenerte

Decide tú lo demás y anótalo. Detente solo para:

- Inicios de sesión, contraseñas, MFA o instalaciones que requieran administrador.
- Crear el repositorio remoto: confirma nombre y visibilidad.
- Crear recursos en AWS: muéstrame una sola vez la lista, el consumo de créditos estimado y los riesgos.
- Cualquier cosa que pueda cobrar dinero, borrar datos o salir de esta carpeta.
- Datos de `DATOS.md` que falten al armar el informe.

Si una fase queda bloqueada, avanza en lo que no dependa de ella.

## 10. Informe y video

- `docs/informe/`: fuente editable y PDF con las 8 secciones en el orden de la guía, portada institucional, diagramas legibles, capturas y enlaces verificados.
- Las capturas y resultados salen de ejecuciones reales. Si falta una evidencia, deja `[PENDIENTE: ...]`; nunca la simules.
- Conclusiones basadas en problemas reales del desarrollo. Deja marcado lo que debo revisar o escribir con mi experiencia.
- `docs/GUION-VIDEO.md`: guion de 4:30 con tiempos: arquitectura (1:00), demo en la nube (2:00), pruebas en vivo (1:15), cierre (0:15).
- `docs/SUSTENTACION.md`: cómo funciona cada parte, por qué se eligió, equivalencias de NestJS con Spring Boot y de React con Angular, y 15 preguntas probables con respuesta.

## 11. Terminado significa

- Cada punto de la guía aparece en `docs/CHECKLIST.md` con enlace a su evidencia.
- Un clon limpio arranca siguiendo el README.
- CI y pruebas en verde; el flujo completo funciona en la URL pública.
- No hay secretos en el repositorio ni en su historial.
- Los únicos pendientes son los míos: grabar y subir el video, agregar su enlace, revisar y entregar.

Empieza por la fase 0.
