# BeautyMe

Discover beauty around you: a location-based beauty marketplace launching in Tashkent.

**Status: Milestone 1 (visual foundation and homepage).** There is no backend, account system, map or payment yet. Controls for those features say so when used. All businesses, ratings and prices are fictional and labelled as samples.

## Run it

Requires Node.js 22 or newer.

```bash
cd beautyme/frontend
npm install
npm run dev
```

Open http://localhost:3000. Uzbek is served at `/`, Russian at `/ru`, English at `/en`; the first visit follows the browser language. `/design-system` shows every reusable component.

Checks: `npm run lint`, `npm run typecheck`, `npm test`, `npm run build`.

## Layout

| Path (`frontend/`) | Contents |
| --- | --- |
| `app/[locale]/(public)` | Homepage and the public site frame |
| `app/[locale]/design-system` | Internal component reference, not indexed |
| `components/ui` | Buttons, fields, chips, badges, dialog, states |
| `components/business` | Listing card, row, preview, services, hours |
| `components/map` | Split view, price markers, draggable sheet |
| `components/dashboard` | Shell, stat tile, table, pagination, status badge |
| `components/home`, `components/layout` | Homepage sections, header, footer |
| `lib/sample-data.ts` | The only source of made-up data; replace with the API |
| `messages/` | Uzbek, Russian and English text |

## Decisions

- **Onest** instead of Inter or Manrope: it has the Uzbek letters `oʻ`, `gʻ` and `ʼ` as well as Cyrillic.
- **`#6B6864` for secondary text** instead of `#777777`, which misses the WCAG AA contrast minimum on light backgrounds. White on the accent `#C28A72` also fails, so accent buttons use dark text.
- **Search filters live in the URL**, so results can be shared and Back works.
- Location is requested only when the visitor asks and never leaves the browser tab.
