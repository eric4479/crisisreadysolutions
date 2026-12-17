# SPEC.md — architecture, flows, contracts

## 1. Shape

- Astro 5 static site, `build.format: 'directory'` (trailing-slash URLs).
- Fonts self-hosted (`@fontsource-variable/public-sans`, `@fontsource/barlow-condensed`); no Bootstrap/Font Awesome runtime, no CDN.
- `src/layouts/BaseLayout.astro` owns head, JSON-LD graph, notice bar, masthead, breadcrumbs, footer, mobile menu.
- Typed content modules: `src/data/site.ts` (brand, eligibility sentence, FAQ answers), `courses.ts` (six courses + rates), `glossary.json` (12 terms), `locations.ts` (8 cities + prep notes).
- Interactive surfaces are client-only: `src/pages/book.astro` → `src/lib/planner.ts`; `dashboard.astro` → `src/lib/dashboard.ts`; shared rules `src/lib/plans.ts`; calendar `src/lib/reminders.ts`.

## 2. Routes

| Route | Purpose | Indexable |
|---|---|---|
| `/` | group-first homepage, 12-person recommendation, FAQ | yes |
| `/services/` | six-course comparison with prices | yes |
| `/services/{id}/` | course detail + `Course` schema (first-aid-cpr-aed, cpr-aed, cpr-aed-all-ages, pediatric-cpr-aed, pediatric-first-aid, bls) — names verbatim from the client's pricing table | yes |
| `/locations/`, `/locations/{slug}/` | 8 service areas + prep notes | yes |
| `/about/`, `/why-aha/`, `/glossary/`, `/contact/` | trust, credential guide, glossary, human contact | yes |
| `/book/` | two-step planner → estimate + route | no |
| `/dashboard/` | device-local plans, date edit, renewal ICS, delete | no |

`public/_redirects` 301s legacy `.html` URLs to the new paths and `/sitemap.xml` → `/sitemap-index.xml`. `public/robots.txt` disallows all while this is a preview; `_headers` adds `X-Robots-Tag: noindex`.

## 3. Planner state machine (`src/lib/planner.ts`)

1. **Details** — course, participants (1–9999), city (8 + "Other Central Florida location"), date, start window (Morning/Afternoon/Flexible), route (checkout/quote/invoice). `?course=&city=&route=` preselect from course and location pages.
2. **Review** — summary ("Adult CPR/AED · 12 participants · Mims · Jan 22, 2038 · Morning (ET). Date not reserved."), route explanation, certification/terms line.
3. **Save** — `store.save(plan)` → `localStorage['crs.demo.plans.v1']` → `/dashboard/?saved={id}`.

Validation: ISO round-trip date (`dayValid`), date strictly after today in `America/New_York`, integer headcount, known route, UUID id. `store.list()` rejects the array if any record is invalid (fail closed). Headcount > 12 changes the hint to "Consider N sessions of around 12 or fewer" — advisory only.

Estimate: `rate × participants`, always "Before any group adjustment. This is a planning estimate, not a final quote."

## 4. Storage contract

```ts
type Plan = { id:string; course:string; city:string; date:string;
              period:'Morning'|'Afternoon'|'Flexible'; people:number;
              route:'checkout'|'quote'|'invoice'; expiry?:string }
```
Key `crs.demo.plans.v1`, newest first. No contact details, participant names, card data or free text stored. `store.remove/update` for edits; dashboard re-renders on `pageshow` (bfcache) and `storage` events.

## 5. Renewal reminder (`src/lib/reminders.ts`)

- Expiry comes from the participant's HSI card, never the booking date (cards are typically valid two years).
- Reminder = expiry − 30 days, floored at today; expired cards show "Card expiration reached" and hide the download.
- ICS built in memory as a `data:text/calendar` anchor: CRLF, `VERSION:2.0`, `DTSTART;VALUE=DATE`, `TRANSP:TRANSPARENT`, one `VALARM` `TRIGGER:PT0S`, stable `UID`.
- Copy states that clearing the local reminder does not remove an imported calendar event.

## 6. Demo vs production boundaries

| Capability | Preview | Production requirement |
|---|---|---|
| Checkout | simulated, no card fields | Stripe Checkout/Element, server price, webhook, receipt |
| Availability | "preferred date" | Google Calendar/Cal.com availability + hold (ET) |
| Quote/invoice | local only | `POST /api/requests` → email/CRM, signed terms |
| Reminders | local + ICS | opt-in email 30 days before expiry, unsubscribe, card issue date |
| Dashboard | one device | authenticated organizer (magic link) |

## 7. Integration seams

- `brand.mode: 'demo' | 'live'` gates banner and `noindex`.
- Pricing resolved server-side from `courses[]` + group rules (never trust a client total).
- Payments: `POST /api/checkout` → `{sessionUrl}`; webhook writes booking + receipt.
- Scheduling: `GET /api/availability?course=&city=&from=`; booking creates an expiring hold.
- Requests: `POST /api/requests` with honeypot + rate limit + confirmation email.
- Env: `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `RESEND_API_KEY`, `BOOKING_PROVIDER_TOKEN`, `SITE_URL`, `DEMO_MODE`.

## 8. Verification contract

```bash
npm ci && npm run build
node --test tests/site.test.mjs                                   # pages, schema, rates, redirects, sitemap
npx tsc -p tsconfig.check.json                                    # strict TS for src/**/*.ts
node tools/webgate/organizer.cjs                                  # Playwright journeys (serve dist/ first)
node tools/webgate/webgate.js --dir dist --out webgate-report    # axe WCAG A/AA, layout, assets, sitemap
```
Expected: zero blocking findings on all 25 pages at 1512×900 and 390×844; no horizontal overflow; every image with `alt` + dimensions; axe serious/critical = 0.