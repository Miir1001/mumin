#!/bin/sh
# Starts the development version and prints its link. Runs by itself when a Codespace opens.
set -eu
cd "$(dirname "$0")/.."
local=http://localhost:3000
site=$local
if [ -n "${CODESPACE_NAME:-}" ]; then
  site="https://$CODESPACE_NAME-3000.${GITHUB_CODESPACES_PORT_FORWARDING_DOMAIN:-app.github.dev}"
fi
ready() {
  printf '\n  BeautyMe is ready: %s\n\n  SMS codes:   cd beautyme && docker compose logs --tail 20 api\n' "$site"
  printf '  Super Admin: cd beautyme && docker compose exec api python manage.py create_super_admin --phone 901234567 --name "Your Name"\n\n'
}
if curl -fs -o /dev/null "$local"; then ready; exit; fi

# GitHub may pass on its own address or localhost as the origin of a form. The first one is used in links.
export SITE_ORIGINS="$site,$local"
docker compose up -d --build
echo 'Waiting for the API'
tries=0
until curl -fs -o /dev/null http://127.0.0.1:8000/api/v1/health/; do
  tries=$((tries + 1))
  if [ $tries -gt 90 ]; then docker compose logs --tail 40 api; exit 1; fi
  sleep 2
done
cd frontend
[ -d node_modules ] || npm ci --no-audit --no-fund
NEXT_PUBLIC_SITE_URL="$site" npm run build
(until curl -fs -o /dev/null "$local"; do sleep 1; done; ready) &
exec npm start
