# Paso 0: comprueba la sesión, el plan de la cuenta (Free/Paid) y los créditos. No crea nada.
. "$PSScriptRoot\_config.ps1"

Write-Host '== Identidad ==' -ForegroundColor Cyan
aws sts get-caller-identity --query '{Cuenta:Account,Usuario:Arn}' --output table

Write-Host '== Plan de la cuenta ==' -ForegroundColor Cyan
try {
  # API de AWS Free Tier (cuentas creadas desde el 15-jul-2025).
  aws freetier get-account-plan-state --output json
} catch {
  Write-Warning 'No se pudo leer el plan por la CLI. Revísalo en la consola: Billing and Cost Management > Free Tier / Credits.'
}

Write-Host '== Créditos ==' -ForegroundColor Cyan
Write-Host 'Consola: https://console.aws.amazon.com/billing/home#/credits'
Write-Host ''
Write-Host 'Si la cuenta NO está en el Free plan, detente: los recursos se cobrarían a la tarjeta.' -ForegroundColor Yellow
