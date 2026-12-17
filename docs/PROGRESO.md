# Progreso del proyecto StockPyme

Última actualización: 2026-12-17

## Estado por fase

| Fase | Estado | Notas |
|---|---|---|
| 0. Entorno | Hecha con pendientes de Kevin | Faltan GitHub CLI y AWS CLI (ver abajo) |
| 1. Arquitectura | En curso | |
| 2. Backend | Pendiente | |
| 3. Frontend | Pendiente | |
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

## Decisiones

- **D-01** Monorepo con `frontend/`, `backend/`, `postman/`, `infra/` y `docs/`, según PROMPT.md.
- **D-02** `DATOS.md` está en `.gitignore` (ya venía así): contiene datos personales y no se publica.
- **D-03** `docs/guia-aca.pdf` queda fuera de Git: es material institucional y el repositorio será público. Se conserva en local.

## Avisos sobre la guía frente a PROMPT.md

- La guía pide que en el video aparezcan en cámara todos los integrantes. En modalidad individual, Kevin debe salir en cámara.
- No se encontraron contradicciones entre la guía y PROMPT.md.
