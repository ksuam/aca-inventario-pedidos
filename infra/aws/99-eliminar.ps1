# ELIMINA todo lo de StockPyme en AWS: pila completa (EC2, IP, RDS y sus datos, S3, CloudFront)
# y los secretos de SSM. No se puede deshacer. Solo Kevin decide cuándo ejecutarlo.
# Uso: .\99-eliminar.ps1 -Confirmar [-BorrarPresupuesto]
param(
  [switch]$Confirmar,
  [switch]$BorrarPresupuesto
)
. "$PSScriptRoot\_config.ps1"

if (-not $Confirmar) {
  Write-Warning 'No se borró nada. Este script elimina la base de datos y todos los recursos. Ejecútalo con -Confirmar.'
  exit 1
}

# El bucket debe estar vacío para que CloudFormation lo borre.
$bucket = Get-StackOutput 'BucketName'
if ($bucket -and $bucket -ne 'None') { aws s3 rm "s3://$bucket" --recursive }

aws cloudformation delete-stack --stack-name $StackName
Write-Host 'Eliminando la pila (CloudFront puede tardar 15 minutos o más)...'
aws cloudformation wait stack-delete-complete --stack-name $StackName

$names = aws ssm get-parameters-by-path --path $ParamPath --query 'Parameters[].Name' --output json | ConvertFrom-Json
if ($names) { aws ssm delete-parameters --names @names | Out-Null }

if ($BorrarPresupuesto) {
  $account = aws sts get-caller-identity --query Account --output text
  aws budgets delete-budget --account-id $account --budget-name "$Project-mensual"
}

Write-Host 'Recursos con la etiqueta Project que siguen existiendo (debería salir vacío):' -ForegroundColor Cyan
aws resourcegroupstaggingapi get-resources --tag-filters "Key=Project,Values=$Project" --query 'ResourceTagMappingList[].ResourceARN'
