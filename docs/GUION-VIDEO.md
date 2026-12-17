# Guion del video de sustentación — StockPyme

Duración objetivo: **4:30** (la guía permite máximo 5:00). Kevin debe aparecer **en cámara** durante todo el video (modalidad individual: la guía exige que todos los integrantes sean visibles).

Publicar en YouTube como **Público** o **No listado** y comprobar el enlace en una ventana de incógnito antes de ponerlo en el informe.

## Preparación (antes de grabar)

- [ ] Sitio abierto en el navegador, con la sesión cerrada: <https://d2c0o8xkpoysel.cloudfront.net> (AWS, región us-east-2 Ohio).
- [ ] Sesión de AWS activa en la terminal: `aws login --region us-east-2`. La sesión caduca: si `06-verificar.ps1` da un error de credenciales, repite este comando.
- [ ] Segunda pestaña con la consola de AWS, **en la región Ohio (us-east-2)**, elegida arriba a la derecha: pila `aca-stockpyme` en CloudFormation (pestaña Recursos), instancia EC2 y base RDS ("Acceso público: No").
- [ ] Terminal de PowerShell en la raíz del proyecto, letra grande (al menos 16 pt).
- [ ] Docker Desktop encendido y `docker compose up -d` (las pruebas de integración usan PostgreSQL real).
- [ ] Usuarios y contraseñas a mano, **fuera de la pantalla**: están en `CREDENCIALES.md`, en la raíz del proyecto (solo en tu computador, no se sube a GitHub).
- [ ] Imagen de la arquitectura abierta (sección 3.1 del informe en PDF).
- [ ] Cerrar notificaciones y pestañas con datos personales.

## 0:00 – 1:00 · Arquitectura y roles (1:00)

| Tiempo | En pantalla | Qué decir (idea, no leer palabra por palabra) |
|---|---|---|
| 0:00 | Cámara | "Soy Kevin Alexander Sua Martinez, ficha 55529. Presento StockPyme, inventario y pedidos para una ferretería pequeña. Trabajé en modalidad individual: asumí arquitectura y nube, backend, frontend y QA." |
| 0:15 | Diagrama de arquitectura | "El navegador solo habla con CloudFront por HTTPS. CloudFront entrega el frontend en React desde un bucket S3 privado y manda `/api` a una EC2 con la API en NestJS dentro de Docker. La base es PostgreSQL en RDS, sin acceso público: solo la EC2 puede conectarse." |
| 0:40 | MER (sección 3.2) | "Siete tablas. La regla clave: al confirmar un pedido el stock se descuenta en una transacción con una actualización condicional, y la base además tiene `CHECK stock >= 0`. Nunca queda negativo." |

## 1:00 – 3:00 · Demo en la nube (2:00)

| Tiempo | En pantalla | Acción y qué decir |
|---|---|---|
| 1:00 | Login en la URL de CloudFront | Enviar vacío para mostrar la validación en el cliente. Entrar como **vendedor**. "La URL es HTTPS, servida por CloudFront." |
| 1:15 | Panel | "El panel consulta la API: ventas, pedidos por estado y productos con stock bajo." |
| 1:25 | Productos | Buscar "pulidora". "El vendedor solo consulta el catálogo: no ve el botón de crear producto." |
| 1:40 | Nuevo pedido | Cliente cualquiera, Pulidora HE-002 × 3. Señalar el aviso "Supera el stock actual (2)". Crear. |
| 2:00 | Detalle del pedido | **Confirmar** → alerta 409 "disponible 2, solicitado 3". "La API rechaza todo el pedido y no deja cambios parciales: sigue pendiente." |
| 2:15 | Editar el pedido | Cambiar a 2 unidades → Confirmar → estado Confirmado. Abrir el producto: stock 0 y movimiento de salida. |
| 2:35 | Detalle del pedido | **Cancelar pedido** → el stock vuelve a 2 con un movimiento "Devolución por cancelación". |
| 2:45 | Consola de AWS | Pila de CloudFormation con sus recursos; RDS con "Acceso público: No"; grupo de seguridad de EC2 con el puerto 3000 solo desde la lista de prefijos de CloudFront. "Todo en capa gratuita, sin NAT ni balanceador." |
| 2:55 | Navegador (opcional) | Abrir `/api/v1/products` sin token → JSON 401. "Los errores de la API llegan intactos; no se convierten en la página de React." |

## 3:00 – 4:15 · Pruebas en vivo (1:15)

| Tiempo | En pantalla | Acción y qué decir |
|---|---|---|
| 3:00 | Terminal | Ejecutar las pruebas de backend con `npm --prefix backend test`. "56 pruebas: unitarias de reglas de negocio e integración con PostgreSQL real, incluida la de concurrencia: cinco confirmaciones a la vez sobre diez unidades, tres pasan y dos reciben 409." (Mientras corre, unos 15 s.) |
| 3:25 | Terminal | Ejecutar Newman contra la nube con `.\infra\aws\06-verificar.ps1`. "Treinta peticiones de Postman contra la URL pública, con 69 aserciones: códigos 400, 401, 403, 404 y 409, y el formato de error." |
| 3:50 | Resultado o reporte de Playwright | Mostrar `docs/pruebas/evidencias/playwright-local.txt` o el reporte HTML. "Las pruebas de interfaz con Playwright cubren login, validación, el flujo completo del pedido y los permisos en móvil, tableta y escritorio: 27 de 27." |
| 4:05 | Matriz de pruebas | "Cada requisito está en la matriz de pruebas con su evidencia." |

## 4:15 – 4:30 · Cierre (0:15)

| Tiempo | En pantalla | Qué decir |
|---|---|---|
| 4:15 | Cámara | "Lo más valioso fue que las pruebas encontraron errores reales antes de entregar. El código, el informe y las pruebas están en el repositorio enlazado en el informe. Gracias." |

## Ojo con el límite de inicio de sesión

La API acepta **5 inicios de sesión por minuto**. Si ensayas justo antes de grabar, o corres Newman y enseguida entras al sitio, verás "Demasiados intentos": espera un minuto. En el orden del guion (demo a la 1:00, Newman a las 3:25) no ocurre.

La demo cambia datos reales (crea un pedido y lo cancela, y el stock vuelve a 2). Si ensayas, revisa antes de grabar que la Pulidora HE-002 tenga stock 2.

## Plan B (si algo falla en la grabación)

- Si la nube no responde: mostrar la salida guardada de `06-verificar.ps1` (`docs/pruebas/evidencias/aws-humo.txt` y `newman-aws.txt`) y hacer la demo en local, diciéndolo en el video.
- Si Newman contra la nube recibe 429 (límite de login): esperar un minuto; el límite es de 5 intentos por minuto.

[PENDIENTE: enlace del video publicado en YouTube, para DATOS.md y la sección 7 del informe.]
