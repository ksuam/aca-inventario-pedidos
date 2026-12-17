# Despliegue en AWS — StockPyme

Estado: **desplegado el 17/12/2026** (aprobado por Kevin). URL: <https://d2c0o8xkpoysel.cloudfront.net>. Pila `aca-stockpyme` en `CREATE_COMPLETE`; verificación en `docs/pruebas/evidencias/aws-*.txt`.

**Región: us-east-2 (Ohio), no us-east-1.** La cuenta pertenece a una organización de AWS (cuenta creada como "proyecto" del Free plan) cuya política de control de servicios (SCP) niega EC2, RDS, CloudFormation y SSM en cualquier región que no sea us-east-2. Se comprobó con consultas de solo lectura en seis regiones. Los recursos, la arquitectura y el costo no cambian. Datos de la cuenta al empezar: plan FREE activo, 100 USD de créditos, vence el 17/06/2027.

## Arquitectura

```
Navegador --HTTPS--> CloudFront --/*-------> S3 privado (React, Origin Access Control)
                                --/api/*---> EC2 t3.micro :3000 (NestJS en Docker) --> RDS PostgreSQL 17 privado
```

- Todo se sirve desde el dominio `https://<id>.cloudfront.net`: HTTPS con el certificado de CloudFront y sin contenido mixto.
- `/api/*`: caché desactivada (`Managed-CachingDisabled`) y todas las cabeceras del navegador reenviadas menos `Host` (`Managed-AllViewerExceptHostHeader`), incluida `Authorization`.
- Rutas de React (`/productos`, `/pedidos/3`): una CloudFront Function las reescribe a `/index.html` **solo en el comportamiento de S3**. No se usan "páginas de error personalizadas", que convertirían los 401/403/404 de la API en `index.html`.
- Todo está en una plantilla de CloudFormation: [`infra/cloudformation/stockpyme.yaml`](../../infra/cloudformation/stockpyme.yaml) (validada con `cfn-lint` 1.63 sin avisos).

## Recursos que se crearían (todos con la etiqueta `Project=aca-stockpyme`)

| # | Recurso | Configuración | Por qué |
|---|---|---|---|
| 1 | AWS Budgets | Presupuesto mensual de 10 USD sobre consumo **bruto** (sin descontar créditos), avisos al 50 % y 80 % real y al 100 % pronosticado, al correo de Kevin | Se crea **primero**. Si incluyera los créditos, el costo neto sería 0 y nunca avisaría |
| 2 | SSM Parameter Store | 7 parámetros estándar (`/aca-stockpyme/*`), 5 de ellos `SecureString`: contraseña de la base, secreto JWT, contraseñas de los usuarios semilla | Secretos fuera de Git, generados al azar por el script |
| 3 | 2 grupos de seguridad | API: puerto 3000 solo desde la lista de prefijos administrada `com.amazonaws.global.cloudfront.origin-facing`, **sin SSH**. Base: 5432 solo desde el grupo de la API | Mínima exposición |
| 4 | RDS PostgreSQL 17 | `db.t4g.micro`, 20 GB gp3 cifrados, Single-AZ, sin acceso público, copia de seguridad de 1 día, sin Performance Insights | Instancia más pequeña elegible para el Free plan |
| 5 | Rol IAM + perfil de instancia | `AmazonSSMManagedInstanceCore` + leer solo `/aca-stockpyme/*` | Administración por Session Manager / Run Command, permisos mínimos |
| 6 | EC2 | `t3.micro`, Amazon Linux 2023, disco de 20 GB gp3 cifrado, IMDSv2 obligatorio, 2 GB de swap | Construye y ejecuta la imagen Docker de la API |
| 7 | IP elástica | Asociada a la instancia | Que CloudFront no pierda el origen si la instancia se reinicia |
| 8 | S3 | Bucket privado, acceso público bloqueado, cifrado SSE-S3, solo CloudFront puede leerlo (OAC) | Archivos del frontend |
| 9 | CloudFront | Distribución `PriceClass_100`, HTTP/2 y HTTP/3, redirección a HTTPS, Origin Access Control y una CloudFront Function | HTTPS y un único dominio |

Lo que **no** se crea: NAT Gateway, balanceador de carga, Multi-AZ, Secrets Manager (cobra por secreto), CloudWatch Logs (los logs quedan en Docker con rotación), dominio propio.

## Consumo estimado de créditos

Precios de lista on-demand de us-east-1 que conozco (en us-east-2 son iguales para estos tipos); **deben confirmarse** en la [calculadora de AWS](https://calculator.aws/) y en la consola, porque pueden haber cambiado.

| Recurso | Precio aproximado | Por mes (730 h) |
|---|---|---|
| EC2 t3.micro | 0,0104 USD/h | ≈ 7,60 USD |
| EBS gp3 20 GB | 0,08 USD/GB-mes | ≈ 1,60 USD |
| IPv4 pública (IP elástica) | 0,005 USD/h | ≈ 3,65 USD |
| RDS db.t4g.micro PostgreSQL Single-AZ | 0,016 USD/h | ≈ 11,70 USD |
| Almacenamiento RDS gp3 20 GB | 0,115 USD/GB-mes | ≈ 2,30 USD |
| S3, CloudFront, CloudFront Functions, SSM estándar, Run Command, Budgets | Dentro de los niveles siempre gratuitos para este volumen | ≈ 0 USD |
| **Total** | | **≈ 27 USD/mes (≈ 0,90 USD/día)** |

Con los 100 USD de créditos iniciales del Free plan alcanzaría para unos 3 meses y medio, pero el Free plan dura como máximo 6 meses desde que se abre la cuenta. **Recomendación:** desplegar pocos días antes de grabar el video, y eliminar todo después de la calificación. Ejemplo: 3 semanas ≈ 19 USD de créditos.

## Riesgos

1. **Los recursos consumen créditos aunque nadie use la aplicación** (≈ 0,90 USD/día). Si se olvida borrarlos, se agotan los créditos. Según AWS, en el Free plan la cuenta se cierra al agotarse los créditos o a los 6 meses, lo que ocurra primero. Si la cuenta se pasa al plan Paid, los cargos van a la tarjeta.
2. **Eliminar la pila borra la base de datos** sin instantánea (decisión para no pagar almacenamiento de instantáneas). `99-eliminar.ps1` exige `-Confirmar` y no lo ejecuto yo.
3. **Tramo CloudFront → EC2 por HTTP.** Sin dominio propio no hay certificado para el origen. Va dentro de la red de AWS y solo se aceptan IP de CloudFront, pero no va cifrado (limitación conocida).
4. **La lista de prefijos admite cualquier distribución de CloudFront**, no solo la nuestra. Para cerrarlo del todo se añadiría una cabecera secreta entre CloudFront y la API. Queda como mejora documentada.
5. **Construir la imagen en una t3.micro (1 GB de RAM) es lento**, unos minutos. Se mitiga con 2 GB de swap.
6. ~~El despliegue no se había probado en una cuenta real.~~ Ya se probó: la conexión TLS a RDS funciona (migraciones, semilla y `/health` con la base `up`) y el Free plan aceptó todos los recursos en us-east-2.
7. La instancia clona el repositorio por HTTPS, así que **el repositorio de GitHub debe existir y ser público** antes del paso 3.

## Pasos (los ejecuta Kevin en PowerShell desde la raíz del proyecto)

| Paso | Script | Qué hace |
|---|---|---|
| 0 | `infra\aws\00-verificar-cuenta.ps1` | Identidad, plan Free/Paid y créditos. No crea nada |
| 1 | `infra\aws\01-presupuesto.ps1 -Email <correo>` | Alerta de presupuesto (primero que todo) |
| 2 | `infra\aws\02-secretos.ps1` | Secretos aleatorios en SSM (no los muestra) |
| 3 | `infra\aws\03-desplegar.ps1 -RepoUrl https://github.com/<usuario>/<repo>.git` | Pila completa (15-25 min) |
| 4 | `infra\aws\04-publicar-frontend.ps1` | Build de React a S3 e invalidación de CloudFront |
| 5 | `infra\aws\05-actualizar-api.ps1` | Redespliega la API por Run Command (también para actualizaciones) |
| 6 | `infra\aws\06-verificar.ps1` | Prueba de humo y Newman contra la URL pública; guarda la evidencia |
| — | `infra\aws\99-eliminar.ps1 -Confirmar` | Borra todo. **Solo cuando Kevin lo decida** |

Administración de la instancia sin SSH:

```powershell
aws ssm start-session --target <InstanceId>
```

## Límites del Free plan relevantes (documentación oficial)

- Cuentas nuevas (desde el 15-jul-2025): hasta 200 USD en créditos, 100 al registrarse y hasta 100 más completando actividades. El Free plan dura hasta 6 meses o hasta agotar los créditos. [AWS Free Tier](https://aws.amazon.com/free/) · [Anuncio de julio de 2025](https://aws.amazon.com/about-aws/whats-new/2025/07/aws-free-tier-credits-month-free-plan/) · [Preguntas frecuentes](https://aws.amazon.com/free/free-tier-faqs/)
- EC2: tipos elegibles en el Free plan, entre ellos `t3.micro`, `t3.small`, `t4g.micro` y `t4g.small`. [Free Tier usage for Amazon EC2](https://docs.aws.amazon.com/AWSEC2/latest/UserGuide/ec2-free-tier-usage.html)
- RDS: en el Free plan, `db.t3.micro` y `db.t4g.micro` para PostgreSQL, entre otros motores. [Amazon RDS Free Tier](https://aws.amazon.com/rds/free/)
- Servicios disponibles en el Free plan (incluye EC2, CloudFront, Systems Manager y Budgets). [Supported AWS services](https://docs.aws.amazon.com/accounts/latest/reference/supported-services-sign-up-new.html)
- Seguimiento del uso gratuito. [Tracking your AWS Free Tier usage](https://docs.aws.amazon.com/awsaccountbilling/latest/aboutv2/tracking-free-tier-usage.html)
- Lista de prefijos de CloudFront para restringir el origen. [AWS-managed prefix lists](https://docs.aws.amazon.com/vpc/latest/userguide/working-with-aws-managed-prefix-lists.html) · [Blog de AWS](https://aws.amazon.com/blogs/networking-and-content-delivery/limit-access-to-your-origins-using-the-aws-managed-prefix-list-for-amazon-cloudfront/)
- Reenvío de `Authorization` y políticas administradas. [Managed cache policies](https://docs.aws.amazon.com/AmazonCloudFront/latest/DeveloperGuide/using-managed-cache-policies.html) · [Request and response behavior for custom origins](https://docs.aws.amazon.com/AmazonCloudFront/latest/DeveloperGuide/RequestAndResponseBehaviorCustomOrigin.html)
- Precios de Systems Manager. [AWS Systems Manager pricing](https://aws.amazon.com/systems-manager/pricing/)

Plan de la cuenta (paso 0, 17/12/2026): FREE activo, 100 USD de créditos, vence el 17/06/2027.
