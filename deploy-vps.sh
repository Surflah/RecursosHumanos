#!/usr/bin/env bash
# Deploy do Sistema de Recursos Humanos e Folha de Pagamento na VPS da Câmara Municipal de Itapoá.
# Uso: ./deploy-vps.sh   ou   ADMIN_PASSWORD='nova_senha' ./deploy-vps.sh
set -e

VPS_HOST="${VPS_HOST:-ticamitp@177.153.60.71}"
VPS_PORT="${VPS_PORT:-22}"
SSH_KEY="${SSH_KEY:-$HOME/.ssh/id_ed25519}"

echo "🚀 Conectando na VPS ($VPS_HOST:$VPS_PORT) para implantar Recursos Humanos & Folha..."

REMOTE_ENV="export ADMIN_PASSWORD=$(printf '%q' "${ADMIN_PASSWORD:-}");"

ssh -o StrictHostKeyChecking=no -p "$VPS_PORT" -i "$SSH_KEY" "$VPS_HOST" "$REMOTE_ENV bash -s" << 'EOF'
set -e

APP_DIR=/var/www/recursoshumanos
sudo mkdir -p "$APP_DIR"
sudo chown -R "$USER":"$USER" "$APP_DIR"

if [ ! -d "$APP_DIR/.git" ]; then
  git clone https://github.com/Surflah/RecursosHumanos.git "$APP_DIR"
else
  cd "$APP_DIR"
  git fetch origin main
  git reset --hard origin/main
fi

mkdir -p "$APP_DIR/data"
chmod 700 "$APP_DIR/data"

if [ ! -f "$APP_DIR/.env" ]; then
  cat > "$APP_DIR/.env" << ENVEOF
DATABASE_PATH="./data/rh-folha.db"
JWT_SECRET="$(openssl rand -hex 32)"
ENVEOF
  chmod 600 "$APP_DIR/.env"
fi

cd "$APP_DIR"
npm ci --silent || npm install --silent

if [ -n "$ADMIN_PASSWORD" ]; then
  npx tsx scripts/set-admin-password.ts
fi

npm run build

NPM_BIN="$(command -v npm)"
sed -e "s#^User=.*#User=$USER#" -e "s#/usr/bin/npm#$NPM_BIN#" deploy/recursoshumanos.service | sudo tee /etc/systemd/system/recursoshumanos.service > /dev/null
sudo systemctl daemon-reload
sudo systemctl enable recursoshumanos.service
sudo systemctl restart recursoshumanos.service

if [ ! -f /etc/nginx/sites-available/recursoshumanos ] || ! grep -q "ssl_certificate" /etc/nginx/sites-available/recursoshumanos; then
  sudo cp deploy/nginx-recursoshumanos.conf /etc/nginx/sites-available/recursoshumanos
  sudo ln -sf /etc/nginx/sites-available/recursoshumanos /etc/nginx/sites-enabled/recursoshumanos
  sudo nginx -t
  sudo systemctl reload nginx
  sudo certbot --nginx -d recursoshumanos.camaraitapoa.sc.gov.br --non-interactive --agree-tos \
    -m tecnologia@camaraitapoa.sc.gov.br --redirect || true
fi

sleep 3
curl -sS -o /dev/null -w "HTTP local (3010): %{http_code}\n" http://127.0.0.1:3010/login || true
echo "✅ Deploy em https://recursoshumanos.camaraitapoa.sc.gov.br concluído!"
EOF
