# Putting BeautyMe on a server

One Linux server runs everything with Docker: PostgreSQL, the API, a worker for messages, the website, and Caddy, which gets the TLS certificate. 2 CPUs, 4 GB of memory and 40 GB of disk are a reasonable start.

## First time

1. Point the domain and its `www` name to the server. Open ports 80 and 443.
2. Install Docker, clone the repository, and go to `beautyme/`.
3. Create the settings and fill in `DOMAIN`, `DJANGO_SECRET_KEY`, `POSTGRES_PASSWORD` and `SMS_PROVIDER`:

```bash
cp .env.example .env && chmod 600 .env
```

4. Start it. This also creates the tables, districts and categories:

```bash
docker compose -f docker-compose.prod.yml up -d --build --wait
```

5. Create the Super Admin. It asks for a password and prints the key for an authenticator app once:

```bash
docker compose -f docker-compose.prod.yml exec api python manage.py create_super_admin --phone 901234567 --name "Your Name"
```

6. Sign in at `/login`, then check the prices, the contacts and the booking rules.

## Updates

```bash
git pull && infrastructure/backup.sh /var/backups/beautyme && docker compose -f docker-compose.prod.yml up -d --build --wait
```

The site is briefly unavailable while the containers restart. Changing `DOMAIN` also needs `--build`, because the address is part of the website's build.

## Backups

`backup.sh` saves the database and the photos and keeps 14 days. Run it every night from cron, and copy the folder to another machine: a backup on the same server is lost with it.

```bash
echo '30 3 * * * root /path/to/beautyme/infrastructure/backup.sh /var/backups/beautyme' | sudo tee /etc/cron.d/beautyme
```

To restore into a new, empty installation, start only the database, load the dump, start the rest, then unpack the photos:

```bash
docker compose -f docker-compose.prod.yml up -d --wait db
```

```bash
docker compose -f docker-compose.prod.yml exec -T db pg_restore -U beautyme -d beautyme --no-owner --clean --if-exists < db-2026-01-31.dump
```

```bash
docker compose -f docker-compose.prod.yml up -d --build --wait
```

```bash
docker compose -f docker-compose.prod.yml exec -T api tar -C /media -xf - < media-2026-01-31.tar
```

## Telegram

Create a bot with @BotFather, fill in the three `TELEGRAM_` values, start again, and tell Telegram where to call:

```bash
curl "https://api.telegram.org/bot<TELEGRAM_TOKEN>/setWebhook" -d "url=https://<DOMAIN>/api/v1/telegram/webhook" -d "secret_token=<TELEGRAM_WEBHOOK_SECRET>"
```

## Watching it

`https://<domain>/api/v1/health` answers `ok` while the API reaches the database. Logs:

```bash
docker compose -f docker-compose.prod.yml logs --tail 100 api worker web
```

`manage.py check --deploy` warns about redirects, HSTS and `X-Frame-Options`. Caddy and the website set those.
