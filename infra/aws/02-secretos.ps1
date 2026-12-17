# Paso 2: crea los secretos en SSM Parameter Store (SecureString, parámetros estándar sin costo).
# Se generan al azar aquí mismo y no se imprimen. Si un parámetro ya existe, no se toca.
. "$PSScriptRoot\_config.ps1"

function New-RandomHex([int]$Bytes) {
  -join ([Security.Cryptography.RandomNumberGenerator]::GetBytes($Bytes) | ForEach-Object { $_.ToString('x2') })
}

function Set-ParamIfMissing([string]$Name, [string]$Value, [string]$Type = 'SecureString') {
  $exists = aws ssm describe-parameters --parameter-filters "Key=Name,Values=$ParamPath/$Name" --query 'length(Parameters)' --output text
  if ($exists -ne '0') { Write-Host "  $ParamPath/$Name ya existe"; return }
  aws ssm put-parameter --name "$ParamPath/$Name" --type $Type --value $Value `
    --tags "Key=Project,Value=$Project" | Out-Null
  Write-Host "  $ParamPath/$Name creado" -ForegroundColor Green
}

Set-ParamIfMissing 'db-password'          (New-RandomHex 24)   # solo hexadecimal: seguro dentro de la URL
Set-ParamIfMissing 'jwt-secret'           (New-RandomHex 48)
Set-ParamIfMissing 'seed-admin-email'     'admin@stockpyme.test' 'String'
Set-ParamIfMissing 'seed-admin-password'  (New-RandomHex 12)
Set-ParamIfMissing 'seed-seller-email'    'vendedor@stockpyme.test' 'String'
Set-ParamIfMissing 'seed-seller-password' (New-RandomHex 12)
Set-ParamIfMissing 'cors-origins'         'https://localhost' 'String'   # 03-desplegar.ps1 pone el dominio real

Write-Host ''
Write-Host 'Para ver la contraseña del admin en TU terminal (no la pegues en el chat):'
Write-Host "  aws ssm get-parameter --name $ParamPath/seed-admin-password --with-decryption --query Parameter.Value --output text"
