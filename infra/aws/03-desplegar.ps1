# Paso 3: crea o actualiza la pila de CloudFormation (red, RDS, EC2, S3, CloudFront).
# Uso: .\03-desplegar.ps1 -RepoUrl https://github.com/<usuario>/<repo>.git
# Tarda unos 15-25 minutos (RDS y CloudFront son lo más lento).
param(
  [Parameter(Mandatory)] [string]$RepoUrl,
  [string]$Branch = 'main',
  [string]$InstanceType = 't3.micro'
)
. "$PSScriptRoot\_config.ps1"

# VPC por defecto y sus subredes.
$vpc = aws ec2 describe-vpcs --filters Name=is-default,Values=true --query 'Vpcs[0].VpcId' --output text
if ($vpc -eq 'None') { throw 'La cuenta no tiene VPC por defecto en us-east-1.' }
$subnets = aws ec2 describe-subnets --filters "Name=vpc-id,Values=$vpc" --query 'Subnets[].[SubnetId,AvailabilityZone]' --output json | ConvertFrom-Json

# Una subred cuya zona ofrezca el tipo de instancia (no todas las zonas de us-east-1 tienen t3).
$zones = aws ec2 describe-instance-type-offerings --location-type availability-zone `
  --filters "Name=instance-type,Values=$InstanceType" --query 'InstanceTypeOfferings[].Location' --output json | ConvertFrom-Json
$instanceSubnet = ($subnets | Where-Object { $zones -contains $_[1] } | Select-Object -First 1)[0]
$dbSubnets = ($subnets | ForEach-Object { $_[0] }) -join ','

$prefixList = aws ec2 describe-managed-prefix-lists `
  --filters Name=prefix-list-name,Values=com.amazonaws.global.cloudfront.origin-facing `
  --query 'PrefixLists[0].PrefixListId' --output text

Write-Host "VPC $vpc | subred EC2 $instanceSubnet | lista CloudFront $prefixList" -ForegroundColor Cyan

aws cloudformation deploy `
  --stack-name $StackName `
  --template-file $Template `
  --capabilities CAPABILITY_IAM `
  --tags "Project=$Project" `
  --parameter-overrides `
    "RepoUrl=$RepoUrl" "RepoBranch=$Branch" "VpcId=$vpc" `
    "InstanceSubnetId=$instanceSubnet" "DbSubnetIds=$dbSubnets" `
    "CloudFrontPrefixListId=$prefixList" "InstanceType=$InstanceType" "ParamPath=$ParamPath"

$site = Get-StackOutput 'SiteUrl'
aws ssm put-parameter --name "$ParamPath/cors-origins" --type String --value $site --overwrite | Out-Null

Write-Host ''
Write-Host "Pila lista. URL: $site" -ForegroundColor Green
Write-Host 'La instancia sigue construyendo la API unos minutos (log: /var/log/stockpyme-deploy.log).'
Write-Host 'Siguiente: .\04-publicar-frontend.ps1 y luego .\05-actualizar-api.ps1 (aplica el dominio en CORS).'
