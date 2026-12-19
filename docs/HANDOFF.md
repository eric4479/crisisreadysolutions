# HANDOFF.md — for the next agent

## Where this work lives

- Repo `eric4479/crisisreadysolutions`, branch **`preview/group-training`** (branched from `feat/astro-migration`, which already contains `main`).
- `main` → GitHub Pages workflow + a **Cloudflare Worker** (`crisisreadysolutions`) serves `crisisreadysolutions.com` and `www`. **Do not touch the Worker** during preview work.
- Local clone used here: `/home/ubuntu/crs-group-preview` (a `git worktree` of `/home/ubuntu/crs-work`).

## Commands

```bash
npm ci
npm run build                                   # → dist/
npm run serve                                   # http://127.0.0.1:4379
npm test                                        # node --test tests/site.test.mjs
npm run typecheck                               # tsc -p tsconfig.check.json (src/**/*.ts)
npm run journey                                 # Playwright journeys against a served dist/
npm run gate                                    # axe + layout + assets + sitemap on dist/
```

## What exists in the branch

1. **New design system** (`src/styles/global.css`, `src/styles/planner.css`) — self-hosted fonts, paper/red/navy tokens, 8pt rhythm, documented in `docs/DESIGN.md`.
2. **Group-first homepage** — 12-person recommendation, course shortlist, FAQ (`src/data/site.ts`).
3. **Six course pages** (`src/data/courses.ts` → `/services/{id}/`) with `Course` schema and list rates carried over from the live services page.
4. **Eight service-area pages** with new, city-specific preparation notes (no invented addresses).
5. **Two-step planner** (`/book/`) with estimate, date validation, route selection (simulated checkout / quote / invoice).
6. **Organizer dashboard** (`/dashboard/`) — device-local plans, date edit, renewal reminder with downloadable ICS, delete.
7. **SEO/AEO plumbing** — JSON-LD graph, breadcrumbs, canonical URLs, legacy 301s, filtered sitemap, `noindex` preview guards.
8. **Tests** — static assertions (`tests/site.test.mjs`) and Playwright journeys (`tools/webgate/organizer.cjs`).

## Live preview URL

- **https://crs-preview.douglaspc.com/** — Cloudflare Tunnel from this VM (`crs-preview` service on 127.0.0.1:4379, `crs-preview.service`), DNS proxied to tunnel `8ce6ee9f`.
- Serves the built `dist/` from `/home/ubuntu/crs-group-preview/dist`. Rebuild after any edit, then `sudo systemctl restart crs-preview` (or copy into dist).
- Noindex via `<meta>` on every page; robots disallow. Pages project `crs-group-preview` exists but its GitHub clone fails (cloudflare can't read the repo) — ignore/delete it.
- Plain static hosts ignore `_redirects`; `scripts/legacy-redirects.mjs` emits real `.html` stubs (7) so old links work everywhere.

## Known issues / decisions to carry forward

- **`astro check` is unusable in this environment.** `@astrojs/check` 0.9.12 → `@astrojs/language-server` 2.17.4 fails with `(0, astro2tsx_1.convertToTsx) is not a function` (it requires `@astrojs/astro2tsx` 0.1.6, whose WASM converter does not load under Node 26). It was removed from `devDependencies`; strict TS checking of `src/**/*.ts` is done with `tsc -p tsconfig.check.json` instead. Revisit when upstream supports Node 26, or pin an older Node in CI.
- **Do not merge to `main` without the release gate.** Verify the branch, get the owner's approval, then deploy and confirm the live domain serves the new CSS (a green deploy is not proof).
- **Nothing in the branch is monetary.** The checkout is a simulation with no card fields; keep it that way until Stripe is wired and `brand.mode` flips to `live`.
- **No fabricated trust signals.** No testimonials, ratings, pass rates or addresses were introduced. The Google reviews link points to the real search page.
- **Pricing is a single source** (`src/data/courses.ts`). Production must resolve price server-side; never certify a browser total.
- **12 is a recommendation, not a cap.** Do not turn it into an eligibility rule without client confirmation (`PRD.md §6`).
- **No minimum seat count.** Classes never block on a minimum; the planner instead shows "Invite N more to fill this session to about 12" and offers a copyable invite link (`#copy-invite`). The old "minimum 8" copy was removed.
- **Dashboard cards render** once `src/lib/dashboard.ts` tolerates a missing child (`el()` falls back to a detached span); the earlier null crash on `.lead` was the cause.
- **Preview tunnel:** `preview.crisisreadysolutions.com` is a Cloudflare Tunnel in the *client's* account (`73bf5c04-3521-42f9-bdc4-4ce3bff4be8a`, systemd `cloudflared-preview.service`, env `/etc/default/crs-preview-tunnel`). The old tunnel `8ce6ee9f…` still serves `crs-preview.douglaspc.com`. Cross-account CNAMEs to a tunnel return 530/1033.
- **Plans persist server-side.** `src/lib/plans.ts` writes to `POST /api/plans` and reads from `GET /api/plans?device=…`; the preview server (`/opt/crs-preview-server.py`, systemd `crs-preview`, SQLite at `/var/lib/crs-preview/plans.db`) is the source of truth, keyed by a per-browser device id stored in localStorage. Updates/reschedules/renewals/deletes go through the same API. localStorage is only a fallback when the API is unreachable. There is no account system: the device id is the key, so this is not multi-user auth.
- **Scheduler & payments:** `/schedule/` lists sessions from SQLite (capacity 12, seats left, filling-fast/full). Bookings accept a discount code (TEAM5/FILL10) and a payment preference (`check`/`phone`/`invoice`); no gateway is configured, so the customer is told to pay by check or call (740) 334-7077. `/admin/` (token `crs-preview-admin` in the service env) lists sessions/bookings and adds classes. Stripe Checkout activates only if `STRIPE_SECRET_KEY` is set; email goes via SMTP if set, otherwise to `/var/lib/crs-preview/mail.log`.
- **Class calendar:** `/schedule/` renders a month grid (opens on the month of the earliest class), lets the visitor pick a day to filter the booking list, with city/course filters and an "All dates" reset. Tests: `tools/webgate/calendar-test.cjs`. Measured transfer: ~109 KB on `/schedule/`, ~382 KB on `/` (fonts/images included), 6–7 resources.
- **Server:** `/opt/crs-preview-server.py` (from `server/preview_server.py`) serves the built site plus `/api/sessions`, `/api/bookings`, `/api/plans`, `/api/admin/*`. SQLite: `/var/lib/crs-preview/plans.db` (tables: plans, sessions, bookings, codes). `ALTER TABLE bookings ADD COLUMN payment` is applied on boot.
- **QA status:** `npm run typecheck` clean, 5/5 site tests, organizer journey PASS (estimate, 1/2 trainers, validation, review, dashboard, ICS, reschedule, quote/invoice, custom need, removal), web gate PASS with 0 axe serious/critical, 0 overflow, 0 broken assets.

## Definition of done for phase 2

- `POST /api/checkout` + Stripe webhook with idempotency; receipts; refunds.
- Availability endpoint with real holds in `America/New_York`.
- Organizer authentication replacing `localStorage`, with server-side plans.
- Renewal reminders on a schedule, with unsubscribe and audit logging.
- All of the above covered by integration tests, plus the existing gate still at zero blocking findings.
## Current state (2026-12-18)
- Branch `preview/group-training`; latest commit `684c967`. `main` = `b9a3821`, untouched. Production `crisisreadysolutions.com` still serves the old site.
- `/schedule/`: month calendar (opens on earliest class month), day filter, city/course filters, seats left, full/filling-fast states, booking with TEAM5/FILL10 and check/phone/invoice. Full classes show "Class full" with a message.
- `/admin/`: add classes, list bookings (amount, status, payment preference).
- Server: `/opt/crs-preview-server.py` (copy of `server/preview_server.py`), SQLite `/var/lib/crs-preview/plans.db`, port 4379, tunnel to preview domain.
- QA: 5/5 unit, calendar PASS, booking PASS, gate PASS (0 axe, 0 broken, 0 overflow). Perf ~109 KB on /schedule/.
- Test harness: `tools/webgate/*` (calendar, schedule, organizer, perf, webgate). Tests create their own sessions to avoid exhausting seats.
- Waiting on: real class dates/times, deposit vs full, processor keys (optional), mailing address for checks.
