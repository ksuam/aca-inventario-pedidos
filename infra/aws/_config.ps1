# Valores compartidos por los scripts de AWS. Se cargan con: . "$PSScriptRoot\_config.ps1"
$ErrorActionPreference = 'Stop'
$PSNativeCommandUseErrorActionPreference = $true

$Region    = 'us-east-2'          # la organizacion de la cuenta solo permite us-east-2 (SCP)
$Project   = 'aca-stockpyme'          # etiqueta Project en todos los recursos
$StackName = 'aca-stockpyme'
$ParamPath = '/aca-stockpyme'         # secretos en SSM Parameter Store
$Root      = Resolve-Path "$PSScriptRoot\..\.."
$Template  = Join-Path $Root 'infra\cloudformation\stockpyme.yaml'

$env:AWS_REGION = $Region
$env:AWS_PAGER = ''

function Get-StackOutput([string]$Key) {
  aws cloudformation describe-stacks --stack-name $StackName `
    --query "Stacks[0].Outputs[?OutputKey=='$Key'].OutputValue" --output text
}
