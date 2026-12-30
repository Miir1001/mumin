#!/bin/sh
# Creates the Super Admin of the copy that local.sh runs. BeautyMe must be running.
# Options follow the name: --reset for a new login, --simple for any password and no authenticator.
set -eu
cd "$(dirname "$0")/.."
tools=$PWD/.local/tools
suffix=so; [ "$(uname -s)" = Darwin ] && suffix=dylib
export GDAL_LIBRARY_PATH="$tools/lib/libgdal.$suffix" GEOS_LIBRARY_PATH="$tools/lib/libgeos_c.$suffix"
export DJANGO_DEBUG=1 DATABASE_URL=postgis://beautyme@127.0.0.1:5499/beautyme
phone=${1:?Give a phone number} name=${2:?Give a name}
shift 2
exec "$tools/bin/python" backend/manage.py create_super_admin --phone "$phone" --name "$name" "$@"
