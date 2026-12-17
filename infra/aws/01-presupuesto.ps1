# Paso 1 (antes de crear cualquier recurso): alerta de presupuesto por correo.
# Uso: .\01-presupuesto.ps1 -Email tu-correo@ejemplo.com [-LimiteUsd 10]
# El correo se pasa al ejecutar; no se guarda en el repositorio.
param(
  [Parameter(Mandatory)] [string]$Email,
  [int]$LimiteUsd = 10
)
. "$PSScriptRoot\_config.ps1"

$account = aws sts get-caller-identity --query Account --output text
$tmp = New-Item -ItemType Directory -Path (Join-Path ([IO.Path]::GetTempPath()) "budget-$(Get-Random)")

# IncludeCredit = false: mide el consumo bruto. Con créditos incluidos el costo neto sería 0
# y la alerta nunca sonaría mientras se gastan los créditos.
@{
  BudgetName  = "$Project-mensual"
  BudgetLimit = @{ Amount = "$LimiteUsd"; Unit = 'USD' }
  TimeUnit    = 'MONTHLY'
  BudgetType  = 'COST'
  CostTypes   = @{ IncludeCredit = $false; IncludeRefund = $false }
} | ConvertTo-Json -Depth 5 | Set-Content "$tmp\budget.json" -Encoding utf8

$subs = @(@{ SubscriptionType = 'EMAIL'; Address = $Email })
@(
  @{ Notification = @{ NotificationType = 'ACTUAL';     ComparisonOperator = 'GREATER_THAN'; Threshold = 50;  ThresholdType = 'PERCENTAGE' }; Subscribers = $subs },
  @{ Notification = @{ NotificationType = 'ACTUAL';     ComparisonOperator = 'GREATER_THAN'; Threshold = 80;  ThresholdType = 'PERCENTAGE' }; Subscribers = $subs },
  @{ Notification = @{ NotificationType = 'FORECASTED'; ComparisonOperator = 'GREATER_THAN'; Threshold = 100; ThresholdType = 'PERCENTAGE' }; Subscribers = $subs }
) | ConvertTo-Json -Depth 6 | Set-Content "$tmp\notifications.json" -Encoding utf8

aws budgets create-budget --account-id $account `
  --budget "file://$tmp/budget.json" `
  --notifications-with-subscribers "file://$tmp/notifications.json"
Remove-Item -Recurse $tmp

Write-Host "Presupuesto '$Project-mensual' de $LimiteUsd USD creado. Avisos al 50 % y 80 % real y al 100 % pronosticado." -ForegroundColor Green
