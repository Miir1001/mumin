#!/bin/sh
# Runs the development version on macOS or Linux without Docker. The database and all tools
# are kept in beautyme/.local, so deleting that folder removes everything.
set -eu
cd "$(dirname "$0")/.."
root=$PWD
home=$root/.local
site=http://localhost:3000
if curl -fs -o /dev/null "$site/api/v1/health"; then echo "BeautyMe is already running: $site"; exit; fi
for port in 3000 8000; do
  if curl -s -m 3 -o /dev/null "http://127.0.0.1:$port"; then
    echo "Another program uses port $port. Close it and start again."; exit 1
  fi
done

case "$(uname -s)-$(uname -m)" in
  Darwin-arm64) build=osx-arm64 ;;
  Darwin-x86_64) build=osx-64 ;;
  Linux-x86_64) build=linux-64 ;;
  Linux-aarch64) build=linux-aarch64 ;;
  *) echo "Not supported here: $(uname -sm)"; exit 1 ;;
esac
mkdir -p "$home"
export MAMBA_ROOT_PREFIX="$home/mamba"
if [ ! -x "$home/micromamba" ]; then
  echo 'Downloading the installer'
  curl -fL --retry 3 -o "$home/micromamba.part" "https://github.com/mamba-org/micromamba-releases/releases/latest/download/micromamba-$build"
  chmod +x "$home/micromamba.part"; mv "$home/micromamba.part" "$home/micromamba"
fi
if [ ! -f "$home/tools/.ready" ]; then
  echo 'Installing Python, Node.js and the database. This happens once.'
  "$home/micromamba" create -y --no-rc -p "$home/tools" --override-channels -c conda-forge python=3.13 nodejs=22 postgresql=18 postgis libgdal-core geos > "$home/install.log" 2>&1 || { tail -n 30 "$home/install.log"; exit 1; }
  touch "$home/tools/.ready"
fi
export PATH="$home/tools/bin:$PATH"
"$home/tools/bin/python" -m pip install -q --disable-pip-version-check -r backend/requirements/base.txt

lib=$home/tools/lib
suffix=so; [ "$(uname -s)" = Darwin ] && suffix=dylib
export GDAL_LIBRARY_PATH="$lib/libgdal.$suffix" GEOS_LIBRARY_PATH="$lib/libgeos_c.$suffix"
export PROJ_DATA="$home/tools/share/proj" PROJ_LIB="$home/tools/share/proj"
export DJANGO_DEBUG=1 DATABASE_URL=postgis://beautyme@127.0.0.1:5499/beautyme

stop() {
  trap - EXIT INT TERM HUP
  kill $children 2>/dev/null || true
  pg_ctl -D "$home/db" -m fast stop >/dev/null 2>&1 || true
  echo 'BeautyMe stopped.'
}
children=
trap stop EXIT
trap 'exit 130' INT TERM HUP

# Reachable from this computer only, so the database has no password.
[ -f "$home/db/PG_VERSION" ] || initdb -D "$home/db" -U beautyme -E UTF8 --locale=C --auth=trust >/dev/null
# It may still run if the window was closed the last time.
pg_ctl -D "$home/db" status >/dev/null || pg_ctl -D "$home/db" -l "$home/db.log" -o "-p 5499 -c listen_addresses=127.0.0.1 -c unix_socket_directories=" -w start >/dev/null
psql -h 127.0.0.1 -p 5499 -U beautyme -d postgres -Atc "select 1 from pg_database where datname='beautyme'" | grep -q 1 || createdb -h 127.0.0.1 -p 5499 -U beautyme beautyme
(cd backend && python manage.py migrate -v0 && python manage.py load_reference_data -v0 && python manage.py load_sample_businesses -v0 && python manage.py load_directory -v0)

cd "$root/frontend"
if ! cmp -s package-lock.json "$home/installed-lock.json"; then
  npm ci --no-audit --no-fund && cp package-lock.json "$home/installed-lock.json"
fi
echo 'Building the website'
NEXT_PUBLIC_SITE_URL="$site" npm run build > "$home/build.log" 2>&1 || { cat "$home/build.log"; exit 1; }

cd "$root/backend"
python -u manage.py runserver 8000 --noreload > "$home/api.log" 2>&1 & children="$children $!"
python -u manage.py worker > "$home/worker.log" 2>&1 & children="$children $!"
cd "$root/frontend"
node node_modules/next/dist/bin/next start -p 3000 > "$home/web.log" 2>&1 & children="$children $!"
until curl -fs -o /dev/null "$site/api/v1/health"; do sleep 1; done
printf '\n  BeautyMe is ready: %s\n\n  Keep this window open. Stop with Ctrl+C. SMS codes appear below.\n\n' "$site"
tail -n 0 -f "$home/api.log" "$home/worker.log" | grep --line-buffered 'SMS to'
