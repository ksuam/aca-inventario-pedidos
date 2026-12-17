#!/bin/bash
# Despliega (o actualiza) la API en la instancia EC2. Lo ejecuta el UserData al crear la
# instancia y, después, infra/aws/05-actualizar-api.ps1 por SSM Run Command (sin SSH).
#   1. Trae la última versión del repositorio.
#   2. Arma api.env con los secretos de SSM Parameter Store (nunca están en Git).
#   3. Construye la imagen, reinicia el contenedor (aplica migraciones) y ejecuta la semilla.
set -euo pipefail

# /etc/stockpyme.conf lo escribe el UserData: REPO_URL, BRANCH, DB_HOST, AWS_REGION, PARAM_PATH.
source /etc/stockpyme.conf
APP_DIR=/opt/stockpyme

if [ -d "$APP_DIR/.git" ]; then
  git -C "$APP_DIR" fetch --depth 1 origin "$BRANCH"
  git -C "$APP_DIR" reset --hard "origin/$BRANCH"
else
  git clone --depth 1 --branch "$BRANCH" "$REPO_URL" "$APP_DIR"
fi

param() {
  aws ssm get-parameter --region "$AWS_REGION" --name "$PARAM_PATH/$1" \
    --with-decryption --query Parameter.Value --output text
}

umask 077
cat > "$APP_DIR/api.env" <<EOF
NODE_ENV=production
PORT=3000
TRUST_PROXY=true
DATABASE_URL=postgresql://stockpyme:$(param db-password)@${DB_HOST}:5432/stockpyme?sslmode=require&sslcert=/app/certs/rds-global-bundle.pem
DATABASE_SSL=true
DATABASE_SSL_CA_FILE=/app/certs/rds-global-bundle.pem
JWT_SECRET=$(param jwt-secret)
JWT_EXPIRES_IN=8h
CORS_ORIGINS=$(param cors-origins)
LOGIN_MAX_ATTEMPTS=5
SEED_ADMIN_EMAIL=$(param seed-admin-email)
SEED_ADMIN_PASSWORD=$(param seed-admin-password)
SEED_SELLER_EMAIL=$(param seed-seller-email)
SEED_SELLER_PASSWORD=$(param seed-seller-password)
EOF

docker build -t stockpyme-api "$APP_DIR/backend"
docker build --target seed -t stockpyme-seed "$APP_DIR/backend"

docker rm -f stockpyme-api 2>/dev/null || true
# El contenedor aplica las migraciones pendientes al arrancar (CMD del Dockerfile).
docker run -d --name stockpyme-api --restart unless-stopped \
  --env-file "$APP_DIR/api.env" -p 3000:3000 \
  --log-opt max-size=10m --log-opt max-file=3 \
  stockpyme-api

for _ in $(seq 1 60); do
  if curl -sf http://127.0.0.1:3000/api/v1/health >/dev/null; then break; fi
  sleep 3
done
curl -sf http://127.0.0.1:3000/api/v1/health

# Semilla idempotente: crea o actualiza los dos usuarios; el catálogo de ejemplo solo si está vacío.
docker run --rm --env-file "$APP_DIR/api.env" stockpyme-seed
docker image prune -f >/dev/null
echo "Despliegue terminado: $(git -C "$APP_DIR" rev-parse --short HEAD)"
