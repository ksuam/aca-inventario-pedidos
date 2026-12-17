# Paso 5: actualiza la API en EC2 por SSM Run Command (sin SSH): git pull, build, migraciones y semilla.
. "$PSScriptRoot\_config.ps1"

$instance = Get-StackOutput 'InstanceId'
$commandId = aws ssm send-command --instance-ids $instance `
  --document-name AWS-RunShellScript `
  --comment 'Desplegar StockPyme' `
  --timeout-seconds 1800 `
  --parameters 'commands=["bash /opt/stockpyme/infra/ec2/deploy.sh"]' `
  --query Command.CommandId --output text

Write-Host "Comando $commandId enviado a $instance. Esperando (puede tardar varios minutos)..."
do {
  Start-Sleep -Seconds 15
  $status = aws ssm get-command-invocation --command-id $commandId --instance-id $instance --query Status --output text
  Write-Host "  estado: $status"
} while ($status -in @('Pending', 'InProgress', 'Delayed'))

aws ssm get-command-invocation --command-id $commandId --instance-id $instance `
  --query '{Salida:StandardOutputContent,Errores:StandardErrorContent}' --output json
if ($status -ne 'Success') { throw "El despliegue terminó en estado $status" }
