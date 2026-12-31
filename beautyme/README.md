# BeautyMe

Discover beauty around you: a location-based beauty marketplace for Tashkent and every region of Uzbekistan.

**Status: all six milestones are built; not launched.** Customers find a place, request a visit, save favorites and review visits that took place. Owners publish listings, answer requests, keep a calendar, buy a plan or a campaign. One Super Admin moderates everything and sets the prices and rules. Before launch it needs your SMS provider, payment accounts and a server: see [Before production](#before-production). Development also loads 45 fictional businesses in Tashkent and Bukhara, every category in each, labelled "Sample", which cannot be booked. Their photos are free stock images ([sources](frontend/public/images/SOURCES.md)) and their comments are examples from `backend/apps/reviews/samples.py`; both say so on the page.

## Run it

Requires Docker and Node.js 22 or newer.

```bash
cd beautyme && docker compose up --build
```

```bash
cd beautyme/frontend && npm install && npm run dev
```

Open http://localhost:3000. Uzbek is served at `/`, Russian at `/ru`, English at `/en`.

Without Docker, on macOS or Linux, one script installs everything into `beautyme/.local` and starts it. In VS Code, open the `beautyme` folder and press Cmd+Shift+B (Ctrl+Shift+B):

```bash
./infrastructure/local.sh
```

Then `./infrastructure/create-admin.sh 901234567 "Your Name"` creates the Super Admin, who signs in at `/admin/login`. With `--simple` at the end any password is accepted and no authenticator is needed; this works in development only.

Or in the cloud: [open a test copy in GitHub Codespaces](https://codespaces.new/Miir1001/mumin?devcontainer_path=.devcontainer%2Fbeautyme%2Fdevcontainer.json). After a few minutes the terminal prints a private link that works while the Codespace runs.

In development no SMS or email is sent: codes are printed in the API log and other messages in the worker log (`docker compose logs api worker`). The registration page also shows its code.

Create the Super Admin (it asks for a password and prints a key for an authenticator app), then sign in at `/admin/login`:

```bash
docker compose exec api python manage.py create_super_admin --phone 901234567 --name "Your Name"
```

In development an invoice has a "Test payment" button that starts the purchase without money. It does not exist when `DJANGO_DEBUG=0`, and test payments never count as revenue.

There is no other way to create this account, and only one can exist. `--reset` replaces its password and authenticator key and signs it out everywhere.

Without Docker you need Python 3.12+, GDAL and PostgreSQL with PostGIS. In `backend/`, set `DJANGO_DEBUG=1` and `DATABASE_URL`, then:

```bash
pip install -r requirements/dev.txt
python manage.py migrate
python manage.py load_reference_data
python manage.py load_sample_businesses
python manage.py load_directory
python manage.py runserver
```

`python manage.py worker` in a second terminal sends messages and reminders.

`load_reference_data` (cities, districts and categories) is needed in production too. A "city" in the code is what a visitor chooses: Tashkent, the 12 regions and Karakalpakstan, 14 in all. Their towns and districts are in `backend/apps/locations/regions.py`; add one there, run the command again, and the switcher, search, map and forms pick it up. District slugs are unique across the country. The city of Bukhara has no official districts, so its five are parts of the city. `load_sample_businesses` refuses to run there.

`load_directory` adds 364 real businesses from [open map data](backend/apps/businesses/data/README.md): name, place, phone and links, nothing else. Each page says that the owner has not confirmed it. An owner registers as usual; the Super Admin then either assigns them the existing page, or publishes theirs and deletes the copy. Whether to run it in production is your decision.

Checks: `python manage.py test` and `ruff check .` in `backend/`; `npm run lint`, `npm run typecheck`, `npm test` and `npm run build` in `frontend/`. GitHub runs them on every push that touches `beautyme/`, then starts the production setup and opens it.

To put it on a server, see [infrastructure/README.md](infrastructure/README.md).

## Pages

| Route | Contents |
| --- | --- |
| `/` | Homepage |
| `/explore` | All businesses, with filters, sorting and pages |
| `/search?q=` | Search by name, service, category, district or address, or a phrase |
| `/categories` | Categories with counts |
| `/map` | Interactive map and list of the visible area |
| `/business/<slug>` | Public profile |
| `/booking?business=` | Service, specialist, day, time, details. Can be filled in before signing in |
| `/favorites` | Saved places and specialists |
| `/account`, `/account/{bookings,reviews,notifications,profile}` | The customer's own pages |
| `/register`, `/business/register`, `/login`, `/password-reset`, `/confirm-email` | Accounts. A customer can add a business to the same account |
| `/business/dashboard` | What needs the owner's attention |
| `/business/businesses`, `/business/businesses/<id>/edit` | Listings and their editor: details, photos, hours, employees, verification |
| `/business/appointments` | Requests to answer; week calendar, blocked time, online booking on or off |
| `/business/reviews`, `/business/notifications` | Reply to or report reviews; messages |
| `/business/subscription`, `/business/payments/<id>` | Plans, invoices and payment |
| `/business/promotions` | Order and follow campaigns |
| `/business/analytics` | Views and contacts; the plan decides how much detail |
| `/business/change-requests`, `/business/settings` | Changes under review; name, email and password |
| `/business/onboarding`, `/business/onboarding/<id>` | Seven-step listing form |
| `/admin/login` | Sign-in for the Super Admin; signed-out visitors of `/admin` land here |
| `/admin` | Super Admin overview |
| `/admin/businesses`, `/create`, `/<id>`, `/<id>/edit` | Search, create, publish, hide, suspend, restore, delete, badges, owners |
| `/admin/{change-requests,owners,categories,locations}` | Decisions, owner and customer accounts, reference data |
| `/admin/{reviews,reports,bookings,notifications}` | Moderation, complaints, all bookings (read only) |
| `/admin/{subscriptions,payments}` | Plan prices and texts; confirm a bank transfer, record a refund |
| `/admin/advertisements` | Campaign review, suspend, stop; advertising prices |
| `/admin/analytics` | Revenue, new businesses, popular categories and districts |
| `/admin/{content,settings,audit-logs}` | Homepage; contacts, listing, booking and review rules; history |
| `/design-system` | Internal component reference, not indexed |

## API

Under `/api/v1/`. Public and read-only:

| Endpoint | Notes |
| --- | --- |
| `businesses/` | `q`, `category`, `district`, `lat`, `lng`, `radius`, `bbox`, `min_rating`, `min_price`, `max_price`, `open` (`now`, `today`), `verified`, `placement`, `sort`, `page`, `page_size` (max 48) |
| `businesses/nearby/` | Requires `lat` and `lng`; `radius` defaults to 5 km |
| `businesses/map/` | Requires `bbox`; returns at most 200 and the full count |
| `businesses/<slug>/` | One business |
| `businesses/<slug>/availability/` | Free times; `service`, optional `employee` |
| `businesses/<slug>/reviews/` | Public reviews and how the ratings are spread |
| `categories/`, `locations/` | Reference data |
| `plans/` | Plans, prices and limits |
| `events/` | POST only: counts views and clicks. Needs no CSRF token |
| `site/` | Homepage content and public contacts |

Accounts use a session cookie. Every change needs the `csrftoken` cookie sent back as `X-CSRFToken`; `auth/session/` sets it.

| Endpoint | Notes |
| --- | --- |
| `auth/session/` | Who is signed in |
| `auth/register/code/`, `auth/register/` | SMS code, then the account |
| `auth/login/`, `auth/logout/` | The Super Admin also sends `otp` |
| `auth/register/customer/`, `auth/become-owner/` | Customer account; the same person as an owner |
| `auth/account/`, `auth/account/password/` | Own name, email, language, message settings and password |
| `auth/email/`, `auth/email/confirm/` | Confirm the email address |
| `customer/appointments/`, `…/<id>/` | Request, list and cancel visits |
| `customer/reviews/`, `…/<id>/` | One review per business, only after a completed visit |
| `customer/favorites/` | Saved places and specialists |
| `notifications/`, `notifications/telegram/` | Messages; connect Telegram |
| `reports/` | Report a business or a review |
| `auth/password/code/`, `auth/password/` | Reset; signs out other sessions |
| `owner/businesses/`, `owner/businesses/<id>/` | The owner's listings. On a published one, sensitive fields answer `needs_review` |
| `owner/businesses/<id>/photos/`, `…/photos/<id>/` | Upload and delete |
| `owner/businesses/<id>/publish/` | Publish or withhold |
| `owner/businesses/<id>/employees/`, `…/employees/<id>/` | The team |
| `owner/businesses/<id>/change-requests/`, `owner/change-requests/`, `…/<id>/` | Ask, list, answer, withdraw |
| `owner/businesses/<id>/subscription/` | The current plan; POST makes an invoice, PATCH cancels or resumes |
| `owner/ad-products/`, `owner/businesses/<id>/campaigns/`, `owner/campaigns/<id>/` | Order a campaign, then invoice it after approval |
| `owner/payments/`, `…/<id>/`, `…/<id>/checkout/` | Invoices and the link to the provider |
| `owner/analytics/`, `owner/businesses/<id>/analytics/` | Counts |
| `owner/appointments/`, `…/counts/`, `…/<id>/` | `confirm`, `decline`, `cancel`, `complete`, `no_show` |
| `owner/businesses/<id>/calendar/`, `…/blocks/`, `…/bookings/` | Visits between two dates, blocked time, booking on or off |
| `owner/reviews/`, `…/<id>/` | Read and reply |

Payment providers and Telegram call these. A call with a wrong signature, amount or invoice changes nothing:

| Endpoint | Notes |
| --- | --- |
| `payments/payme` | Payme Merchant API (JSON-RPC, Basic authorization) |
| `payments/click` | Click prepare and complete (signed form) |
| `telegram/webhook` | Connects an account. Refused without the shared secret |

Only for the Super Admin, checked by the API on every request:

| Endpoint | Notes |
| --- | --- |
| `admin/overview/` | Counts, without the sample businesses |
| `admin/businesses/` | `q`, `category`, `district`, `status`, `verified`, `plan`, `withheld`; POST creates a draft. Details are edited through `owner/businesses/<id>/` |
| `admin/businesses/<id>/status/` | `publish`, `unpublish`, `suspend`, `restore`, `delete` |
| `admin/businesses/<id>/owners/`, `…/owners/<user>/` | Assign and revoke |
| `admin/owners/`, `admin/owners/<id>/status/` | Accounts; `suspend`, `restore` |
| `admin/change-requests/`, `…/<id>/` | `approve`, `reject`, `ask` |
| `admin/categories/`, `admin/cities/`, `admin/cities/<id>/districts/`, `admin/districts/<id>/` | Reference data |
| `admin/settings/platform/`, `admin/settings/homepage/` | Settings |
| `admin/plans/`, `admin/ad-products/` | Prices, texts, on sale or not |
| `admin/subscriptions/`, `admin/analytics/` | Read only |
| `admin/payments/`, `…/<id>/confirm/`, `…/<id>/refund/` | Bank transfers and refunds |
| `admin/campaigns/`, `…/<id>/` | `approve`, `reject`, `suspend`, `resume`, `terminate` |
| `admin/reviews/`, `…/<id>/` | `publish`, `hide` |
| `admin/reports/`, `…/<id>/` | `resolve`, `dismiss` |
| `admin/appointments/` | Read only |
| `admin/audit-logs/` | `target_type`, `target_id`, `q` |

## Layout

| Path | Contents |
| --- | --- |
| `backend/apps/businesses` | Models, phrase parsing (`query.py`), search (`selectors.py`), API |
| `backend/apps/businesses/publishing.py` | Required fields, duplicate and content checks |
| `backend/apps/businesses/changes.py` | Changes that need approval |
| `backend/apps/administration` | Super Admin API, settings, audit log |
| `backend/apps/billing/payments.py` | The only code that starts a plan or campaign, after a confirmed payment |
| `backend/apps/billing/{payme,click}.py` | Provider webhooks |
| `backend/apps/billing/placements.py` | Who may appear in which paid place |
| `backend/apps/analytics` | Event counting (`tracking.py`) and reports |
| `backend/apps/accounts` | Users, second factor, SMS codes, sessions, rate limits |
| `backend/apps/appointments` | Free times (`availability.py`), booking and answers (`service.py`) |
| `backend/apps/reviews/rules.py` | Who may review, and the only code that changes a rating |
| `backend/apps/notifications` | Texts, delivery by SMS, email and Telegram; `sms.py` is the provider interface |
| `backend/apps/tasks.py` | Regular work of `manage.py worker` |
| `infrastructure` | Production proxy, backup and instructions |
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
- **"Open today" instead of "Available today"** in search. Free times are shown on the profile and when booking; checking them for every search result would be slow.
- **A booking is a request** until the business confirms it, and it holds the time meanwhile. The database itself refuses two visits of one specialist at the same time. An unanswered request ends when the visit would start.
- **A specialist without services listed** does all of them. A business without specialists takes one visit at a time.
- **Only a completed visit booked here can be reviewed**, once per business. Owners reply and report but cannot remove. The Super Admin can hide a review, not edit it.
- **A confirmed visit counts as completed** a day later unless the owner says otherwise, so an owner cannot block a review by staying silent.
- **Every message is stored on the site first.** SMS costs money, so it is only used for bookings, and Telegram replaces it when connected.
- **"Most reviewed" instead of "Trending".** A trend needs weeks of real visits first.
- **Sponsored businesses** rank first only under "Recommended" and are always labelled. Payment never changes ratings or the other sort orders.
- **Plans are prepaid** for 30 or 365 days and never renew by themselves, so no card is stored. An upgrade starts at once and turns the unused value into extra days. The same or a lower plan starts when the current one ends.
- **Only a confirmed payment starts anything**: a signed call from the provider, or the Super Admin confirming a bank transfer. Coming back from the payment page proves nothing.
- **Campaigns are reviewed before payment**, so a rejected one never needs a refund.
- **When a plan ends** nothing is deleted. Extra photos stay, offers and extra employee access pause.
- **Refunds** of Click payments and bank transfers are only recorded here. Send the money yourself.
- **Statistics are daily totals.** A visitor counts once in half an hour per business and action. The address is not stored with them, and the owner's own visits are not counted.
- **Withheld listings.** A similar name at the same place, a photo from another owner's listing or a prohibited word keeps a listing private with an open flag for the Super Admin. The owner is told it is being checked, not which rule matched.
- **Edits after publication** are public at once, except the location, a verified phone, the name of a verified business and ownership. Those wait for the Super Admin while visitors keep seeing the old value.
- **A hidden or suspended listing** can only be published again by the Super Admin. Suspending an owner's account does not hide their listings.
- **The audit log is append-only.** A database trigger refuses updates and deletes, also from the Super Admin.
- **The Super Admin** needs a password and an authenticator code, is signed out after 12 hours and cannot reset the password by SMS.
- **A verified phone is not a verification badge.** The badge needs separate identity approval.
- **Uploads are re-encoded** to WebP, at most 2000 px, which removes GPS data and anything hidden in the file.
- **Google photos and reviews** appear on pages of unconfirmed businesses with a known Google place once `NEXT_PUBLIC_GOOGLE_MAPS_KEY` is set (`frontend/.env.local`, or `GOOGLE_MAPS_KEY` in production) and the site is rebuilt. The same key adds "More places" under the results, a live list from Google that also has places missing here. Google shows both in its own panels and may charge for each view. A free demo key from Google has small daily limits, may leave out photos and reviews by users, and is not meant for a public site. Nothing from the panels is stored, counted or mixed with BeautyMe ratings.
- **Yandex Maps** shows the location on business pages (its free widget, no key) and opens routes.
- **Map tiles** of the search map and the address picker come from OpenFreeMap (OpenStreetMap data, free, no key, no uptime guarantee). Set `NEXT_PUBLIC_MAP_STYLE_URL` to use another provider or your own.

## Before production

Accounts and decisions only you can provide:

- **SMS.** Sign up with a provider, write one function that takes `(phone, text)` and name it in `SMS_PROVIDER`. Without it nobody can register.
- **Payments.** Get Payme and Click merchant accounts, fill in their variables, give them `https://<site>/api/v1/payments/payme` and `/click`, and run their sandbox tests. So far the webhooks were only tested with simulated calls. Until then owners pay by bank transfer and the Super Admin confirms it.
- **Prices.** The advertising and yearly prices are placeholders. Set yours in the admin panel.
- **A server and a domain.** [infrastructure/README.md](infrastructure/README.md) has the steps.
- **Texts.** Have native speakers read the Uzbek and Russian.
- **Legal.** Privacy policy, terms and the rules for storing personal data in Uzbekistan are not part of this project yet.

Optional: a mail server and a Telegram bot for messages.

If you change the hosting, keep a proxy in front that appends the visitor's address to `X-Forwarded-For`, and set `NUM_PROXIES` to match. Next.js passes the header on unchanged, so without one a visitor can forge it and evade the per-address limits. Per-phone limits hold either way.
