# StockPyme — frontend

SPA en React 19 + Vite + TypeScript + Tailwind CSS 4. Consume la API REST de `../backend`.

## Estructura

| Carpeta | Contenido |
|---|---|
| `src/api/` | Cliente HTTP (`client.ts`), tipos de la API y una función por endpoint (`endpoints.ts`) |
| `src/auth/` | Contexto de sesión (token JWT en `localStorage`; un 401 cierra la sesión) |
| `src/components/` | Layout de la aplicación y piezas compartidas en `ui/` (botones, campos, tabla, diálogos, estados) |
| `src/pages/` | Una vista por ruta: login, panel, productos, categorías, clientes y pedidos |
| `src/lib/` | Formato de moneda y fechas (es-CO) y hooks de listados (estado en la URL) |
| `src/index.css` | Tema: colores, tipografía y radios en un solo lugar (`@theme` de Tailwind) |
| `e2e/` | Pruebas de Playwright |

## Comandos

Con la API corriendo en `http://localhost:3000` (Vite reenvía `/api` hacia ella):

```powershell
npm run dev
```

| Comando | Qué hace |
|---|---|
| `npm run dev` | Servidor de desarrollo en http://localhost:5173 |
| `npm run build` | Revisa tipos y genera `dist/` (lo que se sube a S3) |
| `npm run lint` | oxlint |
| `npm run typecheck` | Tipos de la aplicación y de las pruebas |
| `npm run test:e2e` | Playwright en 375, 768 y 1440 px. Levanta su propia API sobre `stockpyme_test` (puerto 3100) y el build de producción (puerto 5180); necesita `docker compose up -d` y `../backend/.env` |

Contra la nube solo se corre la suite de login en un tamaño: allí rige el límite real de
5 intentos por minuto, y las demás pruebas crearían datos en la base real. Las credenciales
se leen de `../backend/.env` (o de las variables `SEED_ADMIN_*` y `SEED_SELLER_*`):

```powershell
$env:E2E_BASE_URL = 'https://<dominio-de-cloudfront>'; npx playwright test e2e/auth.spec.ts --project=escritorio-1440
```
