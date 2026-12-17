# Paso 6: prueba de humo contra la URL pública y colección de Postman con Newman.
# Guarda la salida en docs/pruebas/evidencias/ (evidencia real para el informe).
. "$PSScriptRoot\_config.ps1"

$site = Get-StackOutput 'SiteUrl'
$out = Join-Path $Root 'docs\pruebas\evidencias'
$log = Join-Path $out 'aws-humo.txt'

function Test-Url([string]$Path, [int]$Expected, [string]$ExpectedType) {
  $r = Invoke-WebRequest -Uri "$site$Path" -SkipHttpErrorCheck -MaximumRedirection 0
  $type = "$($r.Headers['Content-Type'])"
  $ok = ($r.StatusCode -eq $Expected) -and ($type -like "*$ExpectedType*")
  $line = '{0,-4} {1,-32} -> {2} {3}' -f ($(if ($ok) { 'ok' } else { 'FALLA' })), $Path, $r.StatusCode, $type
  Write-Host $line -ForegroundColor ($(if ($ok) { 'Green' } else { 'Red' }))
  $line
}

$lines = @("# Prueba de humo contra $site — $(Get-Date -Format 'yyyy-MM-dd HH:mm zzz')")
$lines += Test-Url '/' 200 'text/html'
$lines += Test-Url '/productos' 200 'text/html'              # ruta de React -> index.html
$lines += Test-Url '/api/v1/health' 200 'application/json'
$lines += Test-Url '/api/v1/products' 401 'application/json'  # el 401 de la API no se convierte en index.html
$lines += Test-Url '/api/v1/no-existe' 404 'application/json'
# curl.exe (incluido en Windows): Invoke-WebRequest lanza un error ante una redirección con -MaximumRedirection 0.
$http = curl.exe -s -o NUL -w '%{http_code} %{redirect_url}' ($site -replace '^https', 'http')
$lines += "HTTP -> HTTPS: $http"
Write-Host "HTTP -> HTTPS: $http" -ForegroundColor Green
$lines | Set-Content $log -Encoding utf8

# Newman con las credenciales de la nube, leídas de SSM sin mostrarlas.
$env:SEED_ADMIN_EMAIL     = aws ssm get-parameter --name "$ParamPath/seed-admin-email" --query Parameter.Value --output text
$env:SEED_ADMIN_PASSWORD  = aws ssm get-parameter --name "$ParamPath/seed-admin-password" --with-decryption --query Parameter.Value --output text
$env:SEED_SELLER_EMAIL    = aws ssm get-parameter --name "$ParamPath/seed-seller-email" --query Parameter.Value --output text
$env:SEED_SELLER_PASSWORD = aws ssm get-parameter --name "$ParamPath/seed-seller-password" --with-decryption --query Parameter.Value --output text
try {
  $newman = npm --prefix "$Root\backend" run test:api -- "$site/api/v1" 2>&1
  $newman | ForEach-Object { $_ -replace "`e\[[0-9;]*m", '' } |
    Set-Content (Join-Path $out 'newman-aws.txt') -Encoding utf8
  $newman | Select-Object -Last 20
} finally {
  Remove-Item Env:SEED_ADMIN_PASSWORD, Env:SEED_SELLER_PASSWORD -ErrorAction SilentlyContinue
}
Write-Host "Evidencias: $log y newman-aws.txt" -ForegroundColor Green
