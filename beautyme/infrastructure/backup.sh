#!/bin/sh
# Saves the database and the photos to a folder and keeps the last 14 days.
# Usage: infrastructure/backup.sh /var/backups/beautyme
set -eu
umask 077
to=$(mkdir -p "${1:?Give the backup folder}" && cd "$1" && pwd)
cd "$(dirname "$0")/.."
compose="docker compose -f docker-compose.prod.yml"
day=$(date +%F)
$compose exec -T db pg_dump -U beautyme -Fc beautyme > "$to/db-$day.dump.part"
$compose exec -T api tar -C /media -cf - . > "$to/media-$day.tar.part"
mv "$to/db-$day.dump.part" "$to/db-$day.dump"
mv "$to/media-$day.tar.part" "$to/media-$day.tar"
find "$to" -maxdepth 1 \( -name 'db-*.dump' -o -name 'media-*.tar' \) -mtime +14 -delete
