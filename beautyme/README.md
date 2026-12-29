# BeautyMe

Discover beauty around you: a location-based beauty marketplace launching in Tashkent.

**Status: Milestone 2 (discovery).** Explore, search, categories and the Tashkent map run on a real API. Accounts, business registration, booking, reviews and payments do not exist yet; controls for them say so when used. The only businesses are 18 fictional ones, loaded in development and labelled "Sample".

## Run it

Requires Docker and Node.js 22 or newer.

```bash
cd beautyme && docker compose up --build
```

```bash
cd beautyme/frontend && npm install && npm run dev
```

Open http://localhost:3000. Uzbek is served at `/`, Russian at `/ru`, English at `/en`.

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
| `/design-system` | Internal component reference, not indexed |

## API

Public and read-only, under `/api/v1/`:

| Endpoint | Notes |
| --- | --- |
| `businesses/` | `q`, `category`, `district`, `lat`, `lng`, `radius`, `bbox`, `min_rating`, `min_price`, `max_price`, `open` (`now`, `today`), `verified`, `sponsored`, `sort`, `page`, `page_size` (max 48) |
| `businesses/nearby/` | Requires `lat` and `lng`; `radius` defaults to 5 km |
| `businesses/map/` | Requires `bbox`; returns at most 200 and the full count |
| `businesses/<slug>/` | One business |
| `categories/`, `locations/` | Reference data |

## Layout

| Path | Contents |
| --- | --- |
| `backend/apps/businesses` | Models, phrase parsing (`query.py`), search (`selectors.py`), API |
| `backend/apps/{locations,categories,services}` | Districts, categories, services and prices |
| `frontend/lib/api.ts` | The only code that talks to the API |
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
- **Map tiles** come from OpenFreeMap (OpenStreetMap data, free, no key, no uptime guarantee). Set `NEXT_PUBLIC_MAP_STYLE_URL` to use another provider or your own.
