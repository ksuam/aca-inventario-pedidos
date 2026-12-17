# Checklist de la guía de la ACA

Cada punto de `docs/guia-aca.pdf` (guía y rúbrica) con su evidencia en el repositorio.

Estado:
- ✅ hecho y verificado
- ⏳ preparado, falta un paso de Kevin o de AWS
- ❌ falta

Revisado: 17/12/2026.

## Entregables

| Punto | Estado | Evidencia |
|---|---|---|
| Aplicación web full-stack funcionando en local | ✅ | [README.md](../README.md), seguido desde un clon limpio el 17/12/2026: migraciones, semilla, `/health` y login de ADMIN correctos |
| Aplicación desplegada en la nube con URL pública HTTPS | ⏳ | Plantilla e instrucciones listas: [infra/cloudformation/stockpyme.yaml](../infra/cloudformation/stockpyme.yaml), [docs/aws/AWS.md](aws/AWS.md). **No se ha creado nada en AWS**: falta la aprobación de Kevin y el inicio de sesión |
| Repositorio GitHub (frontend, backend, BD, pruebas) | ✅ | <https://github.com/ksuam/aca-inventario-pedidos> (público) |
| Colección Postman | ✅ | [postman/StockPyme.postman_collection.json](../postman/StockPyme.postman_collection.json): 30 peticiones, 69 aserciones |
| Informe en PDF con las 8 secciones | ⏳ | [docs/informe/INFORME.pdf](informe/INFORME.pdf). Fuente: [INFORME.md](informe/INFORME.md). Quedan marcas `[PENDIENTE]` (nube, enlaces, video, fecha) y `[REVISAR KEVIN]` |
| Video de máximo 5 minutos en YouTube (público o no listado) | ❌ | Guion de 4:30 en [docs/GUION-VIDEO.md](GUION-VIDEO.md). Lo graba y publica Kevin |
| Todos los integrantes visibles en el video | ❌ | Modalidad individual: Kevin en cámara (indicado en el guion) |

## Secciones del informe (en el orden de la guía)

| # | Sección | Estado | Evidencia |
|---|---|---|---|
| 1 | Portada: título, integrantes, ficha, programa, asignatura, docente | ⏳ | Portada de [INFORME.pdf](informe/INFORME.pdf); falta la fecha de entrega (vacía en `DATOS.md`) |
| 2 | Introducción y alcance: problema, solución, justificación, objetivos | ✅ | INFORME §2 |
| 3 | Arquitectura cliente-servidor (diagrama) | ✅ | INFORME §3.1; [ARQUITECTURA.md](arquitectura/ARQUITECTURA.md) |
| 3 | MER | ✅ | INFORME §3.2; [docs/schema.sql](schema.sql) |
| 3 | Stack tecnológico | ✅ | INFORME §3.3 |
| 3 | Matriz de roles con evidencia de commits | ✅ | INFORME §3.4 (generada con `git log`) |
| 4 | Módulos del frontend y del backend | ✅ | INFORME §4.1 y §4.2 |
| 4 | Endpoints de la API | ✅ | INFORME §4.1; Swagger en `/api/docs` |
| 4 | Capturas responsivas | ✅ | INFORME §4.3; [21 capturas reales](informe/capturas/) en 375, 768 y 1440 px |
| 5 | Nube Plus Free Tier: proveedor, arquitectura, costos | ✅ | INFORME §5.1 y §5.2; [AWS.md](aws/AWS.md) |
| 5 | Evidencias del despliegue (consola, URL funcionando) | ❌ | INFORME §5.3 marcado `[PENDIENTE]`: depende del despliegue |
| 6 | Matriz de QA con evidencias | ✅ local / ⏳ nube | INFORME §6; [MATRIZ-PRUEBAS.md](pruebas/MATRIZ-PRUEBAS.md); [evidencias](pruebas/evidencias/). Las ejecuciones en la nube y la de GitHub Actions están pendientes |
| 7 | Enlaces: repositorio, URL en la nube, video | ⏳ | Repositorio listo; la URL de la nube y el video siguen `[PENDIENTE]` |
| 8 | Conclusiones y lecciones aprendidas | ⏳ | INFORME §8: borrador; `[REVISAR KEVIN]` para que lo escriba con sus palabras |

## Requisitos técnicos

| Requisito | Estado | Evidencia |
|---|---|---|
| API RESTful con CRUD sobre entidades relacionadas | ✅ | `backend/src/`; pruebas de integración en `backend/test/` |
| Base de datos relacional con integridad | ✅ | Migraciones en `backend/prisma/migrations/`; `CHECK (stock >= 0)` probado |
| Validación en cliente y servidor | ✅ | DTO con class-validator; formularios con Zod; matriz RF-03 y RF-05 |
| Códigos HTTP y manejo de errores | ✅ | `all-exceptions.filter.ts`; Postman verifica 400, 401, 403, 404, 409 y 429 |
| Autenticación y roles | ✅ | JWT + `RolesGuard`; matriz RNF-01 y RNF-02 |
| Diseño responsivo | ✅ | Playwright en 3 tamaños, sin desbordamiento horizontal ([playwright-local.txt](pruebas/evidencias/playwright-local.txt)) |
| Pruebas automatizadas en verde | ✅ | 56 Jest, 30 Postman, 27 Playwright: [evidencias](pruebas/evidencias/) |
| Integración continua | ✅ | [.github/workflows/ci.yml](../.github/workflows/ci.yml); primera ejecución en verde: <https://github.com/ksuam/aca-inventario-pedidos/actions/runs/50123802381> |
| Sin secretos en el repositorio ni en su historial | ✅ | Revisado el 17/12/2026: los valores de `backend/.env` no aparecen en ningún commit; `.env`, `DATOS.md` y la guía están ignorados |

## Sustentación

| Punto | Estado | Evidencia |
|---|---|---|
| Guía para explicar cada parte | ✅ | [docs/SUSTENTACION.md](SUSTENTACION.md): recorrido de una petición, decisiones, equivalencias con Spring Boot y Angular, 15 preguntas |
| Kevin puede explicar el código con sus palabras | ❌ | Lo practica Kevin |

## Lo que falta, en orden

1. Kevin: instalar GitHub CLI y AWS CLI e iniciar sesión (`gh auth login`, `aws configure sso`).
2. Kevin: confirmar el nombre y la visibilidad del repositorio. Después se crea y se sube, y GitHub Actions corre por primera vez.
3. Kevin: aprobar los recursos de AWS ([AWS.md](aws/AWS.md)). Después: presupuesto, despliegue, `06-verificar.ps1` con evidencias, capturas de la consola.
4. Completar en el informe la URL, las evidencias de la nube y la fecha de entrega, y regenerar el PDF.
5. Kevin: grabar y publicar el video, poner su enlace en `DATOS.md` y en el informe, revisar las marcas `[REVISAR KEVIN]` y entregar.
