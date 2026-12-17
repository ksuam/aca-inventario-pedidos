# Paso 4: construye el frontend, lo sube al bucket privado e invalida la caché de CloudFront.
. "$PSScriptRoot\_config.ps1"

$bucket = Get-StackOutput 'BucketName'
$distribution = Get-StackOutput 'DistributionId'

npm --prefix "$Root\frontend" ci
npm --prefix "$Root\frontend" run build

# Archivos con hash: caché larga. index.html: siempre se revalida.
aws s3 sync "$Root\frontend\dist" "s3://$bucket" --delete --exclude index.html `
  --cache-control 'public,max-age=31536000,immutable'
aws s3 cp "$Root\frontend\dist\index.html" "s3://$bucket/index.html" `
  --cache-control 'no-cache' --content-type 'text/html; charset=utf-8'

aws cloudfront create-invalidation --distribution-id $distribution --paths '/index.html' '/' | Out-Null
Write-Host "Frontend publicado en $(Get-StackOutput 'SiteUrl')" -ForegroundColor Green
