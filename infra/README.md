# infra

| Carpeta | Contenido |
|---|---|
| `cloudformation/stockpyme.yaml` | Toda la infraestructura de AWS en una plantilla: red, RDS, EC2, S3 y CloudFront |
| `aws/` | Scripts de PowerShell, en orden: `00` verificar cuenta → `01` presupuesto → `02` secretos → `03` desplegar → `04` frontend → `05` actualizar API → `06` verificar. `99-eliminar.ps1` borra todo y exige `-Confirmar` |
| `ec2/deploy.sh` | Lo que ejecuta la instancia para desplegar o actualizar la API (sin SSH, por SSM) |
| `docker/` | Script de la base local de pruebas para Docker Compose |

Recursos, costos estimados, riesgos y enlaces a la documentación oficial: [`docs/aws/AWS.md`](../docs/aws/AWS.md).
