# BeautyMe

Discover beauty around you: a location-based beauty marketplace launching in Tashkent.

**Status: Milestone 4 (administration).** Owners publish and edit their listings and add employees. One Super Admin moderates businesses, owners and change requests, and edits categories, locations and the homepage. Subscriptions, payments, analytics, booking, reviews and customer accounts do not exist yet. Development also loads 18 fictional businesses labelled "Sample".

## Run it

Requires Docker and Node.js 22 or newer.

```bash
cd beautyme && docker compose up --build
```

```bash
cd beautyme/frontend && npm install && npm run dev
```

Open http://localhost:3000. Uzbek is served at `/`, Russian at `/ru`, English at `/en`.

In development no SMS is sent: the code is printed in the API log (`docker compose logs api`).

Create the Super Admin (it asks for a password and prints a key for an authenticator app), then sign in at `/login`:

```bash
docker compose exec api python manage.py create_super_admin --phone 901234567 --name "Your Name"
```

There is no other way to create this account, and only one can exist. `--reset` replaces its password and authenticator key and signs it out everywhere.

Without Docker you need Python 3.12+, GDAL and PostgreSQL with PostGIS. In `backend/`, set `DJANGO_DEBUG=1` and `DATABASE_URL`, then:

```bash
pip install -r requirements/dev.txt
python manage.py migrate
python manage.py load_reference_data
python manage.py load_sample_businesses
python manage.py runserver
```

`load_reference_data` (districts and categories) is needed in production too. `load_sample_businesses` refuses to run there.

Checks: `python manage.py test` and `ruff check .` in `backend/`; `npm run lint`, `npm run typecheck`, `npm test` and `npm run build` in `frontend/`.

## Pages

| Route | Contents |
| --- | --- |
| `/` | Homepage |
| `/explore` | All businesses, with filters, sorting and pages |
| `/search?q=` | Search by name, service, category, district or address, or a phrase |
| `/categories` | Categories with counts |
| `/map` | Interactive map and list of the visible area |
| `/business/<slug>` | Public profile |
| `/business/register`, `/login`, `/password-reset` | Owner accounts |
| `/business/dashboard` | What needs the owner's attention |
| `/business/businesses`, `/business/businesses/<id>/edit` | Listings and their editor: details, photos, hours, employees, verification |
| `/business/change-requests`, `/business/settings` | Changes under review; name, email and password |
| `/business/onboarding`, `/business/onboarding/<id>` | Seven-step listing form |
| `/admin` | Super Admin overview |
| `/admin/businesses`, `/create`, `/<id>`, `/<id>/edit` | Search, create, publish, hide, suspend, restore, delete, badges, owners |
| `/admin/{change-requests,owners,categories,locations}` | Decisions and reference data |
| `/admin/{content,settings,audit-logs}` | Homepage, contacts and listing rules, history |
| `/design-system` | Internal component reference, not indexed |

## API

Under `/api/v1/`. Public and read-only:

| Endpoint | Notes |
| --- | --- |
| `businesses/` | `q`, `category`, `district`, `lat`, `lng`, `radius`, `bbox`, `min_rating`, `min_price`, `max_price`, `open` (`now`, `today`), `verified`, `sponsored`, `sort`, `page`, `page_size` (max 48) |
| `businesses/nearby/` | Requires `lat` and `lng`; `radius` defaults to 5 km |
| `businesses/map/` | Requires `bbox`; returns at most 200 and the full count |
| `businesses/<slug>/` | One business |
| `categories/`, `locations/` | Reference data |
| `site/` | Homepage content and public contacts |

Accounts use a session cookie. Every change needs the `csrftoken` cookie sent back as `X-CSRFToken`; `auth/session/` sets it.

| Endpoint | Notes |
| --- | --- |
| `auth/session/` | Who is signed in |
| `auth/register/code/`, `auth/register/` | SMS code, then the account |
| `auth/login/`, `auth/logout/` | The Super Admin also sends `otp` |
| `auth/account/`, `auth/account/password/` | Own name, email and password |
| `auth/password/code/`, `auth/password/` | Reset; signs out other sessions |
| `owner/businesses/`, `owner/businesses/<id>/` | The owner's listings. On a published one, sensitive fields answer `needs_review` |
| `owner/businesses/<id>/photos/`, `…/photos/<id>/` | Upload and delete |
| `owner/businesses/<id>/publish/` | Publish or withhold |
| `owner/businesses/<id>/employees/`, `…/employees/<id>/` | The team |
| `owner/businesses/<id>/change-requests/`, `owner/change-requests/`, `…/<id>/` | Ask, list, answer, withdraw |

Only for the Super Admin, checked by the API on every request:

| Endpoint | Notes |
| --- | --- |
| `admin/overview/` | Counts, without the sample businesses |
| `admin/businesses/` | `q`, `category`, `district`, `status`, `verified`, `withheld`; POST creates a draft. Details are edited through `owner/businesses/<id>/` |
| `admin/businesses/<id>/status/` | `publish`, `unpublish`, `suspend`, `restore`, `delete` |
| `admin/businesses/<id>/owners/`, `…/owners/<user>/` | Assign and revoke |
| `admin/owners/`, `admin/owners/<id>/status/` | Accounts; `suspend`, `restore` |
| `admin/change-requests/`, `…/<id>/` | `approve`, `reject`, `ask` |
| `admin/categories/`, `admin/cities/`, `admin/cities/<id>/districts/`, `admin/districts/<id>/` | Reference data |
| `admin/settings/platform/`, `admin/settings/homepage/` | Settings |
| `admin/audit-logs/` | `target_type`, `target_id`, `q` |

## Layout

| Path | Contents |
| --- | --- |
| `backend/apps/businesses` | Models, phrase parsing (`query.py`), search (`selectors.py`), API |
| `backend/apps/businesses/publishing.py` | Required fields, duplicate and content checks |
| `backend/apps/businesses/changes.py` | Changes that need approval |
| `backend/apps/administration` | Super Admin API, settings, audit log |
| `backend/apps/accounts` | Users, second factor, SMS codes, sessions, rate limits |
| `backend/apps/notifications/sms.py` | SMS provider interface |
| `backend/apps/{locations,categories,services}` | Districts, categories, services and prices |
| `frontend/lib/api.ts` | Public data, read on the server and by the map |
| `frontend/lib/{browser-api,server-session}.ts` | Requests as the signed-in owner |
| `frontend/components/onboarding` | The seven steps, reused by the editor |
| `frontend/components/{dashboard,editor,admin}` | Dashboard frame and forms, listing editor, admin panel |
| `frontend/lib/filters.ts` | Filters as URL and API parameters |
| `frontend/components/discovery` | Search form, filters, results |
| `frontend/components/map` | Map, pins, split view, mobile sheet |
| `frontend/messages` | Uzbek, Russian and English text |

## Decisions

- **Onest** instead of Inter or Manrope: it has the Uzbek letters `oʻ`, `gʻ` and `ʼ` as well as Cyrillic.
- **`#6B6864` for secondary text** instead of `#777777`, which misses the WCAG AA contrast minimum on light backgrounds. White on the accent `#C28A72` also fails, so accent buttons use dark text.
- **Search filters live in the URL**, so results can be shared and Back works.
- **Location is requested only when the visitor asks.** It is rounded to about 100 m and kept in a session cookie so the server can sort by distance. It is not stored in the database, and pressing the button again deletes it.
- **"Open today" instead of "Available today".** Free appointment times will only be known once booking exists.
- **"Most reviewed" instead of "Trending".** Views are not counted yet.
- **Sponsored businesses** rank first only under "Recommended" and are always labelled. Payment never changes ratings or the other sort orders.
- **Withheld listings.** A similar name at the same place, a photo from another owner's listing or a prohibited word keeps a listing private with an open flag for the Super Admin. The owner is told it is being checked, not which rule matched.
- **Edits after publication** are public at once, except the location, a verified phone, the name of a verified business and ownership. Those wait for the Super Admin while visitors keep seeing the old value.
- **A hidden or suspended listing** can only be published again by the Super Admin. Suspending an owner's account does not hide their listings.
- **The audit log is append-only.** A database trigger refuses updates and deletes, also from the Super Admin.
- **The Super Admin** needs a password and an authenticator code, is signed out after 12 hours and cannot reset the password by SMS.
- **A verified phone is not a verification badge.** The badge needs separate identity approval.
- **Uploads are re-encoded** to WebP, at most 2000 px, which removes GPS data and anything hidden in the file.
- **Map tiles** come from OpenFreeMap (OpenStreetMap data, free, no key, no uptime guarantee). Set `NEXT_PUBLIC_MAP_STYLE_URL` to use another provider or your own.

## Before production

- Connect an SMS provider through `SMS_PROVIDER`. Without one, registration answers 503.
- Run `create_super_admin` on the server and keep the authenticator key safe.
- Serve `/media/` from object storage or a web server. Django only serves it in development.
- Run the website behind a proxy that appends the visitor's address to `X-Forwarded-For`, and set `NUM_PROXIES` to match. Next.js passes the header on unchanged, so without one a visitor can forge it and evade the per-address limits. Per-phone limits hold either way.
