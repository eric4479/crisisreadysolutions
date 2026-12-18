# ROADMAP.md — from handed-over prototype to production platform

## Phase 0 — Review (now)
- Walk the client through `/book/` → `/dashboard/` demo; capture decisions from `PRD.md §6`.
- Freeze copy, rates and credential wording; legal review of `/why-aha/` and the eligibility sentence.
- Baseline: enquiries per month, average group size, travel radius, actual prices charged.

## Phase 1 — Launch the marketing + planner site (no new backend)
- Merge the verified branch to `main`, deploy, confirm the live domain serves the new CSS/HTML (release gate).
- Remove demo scaffolding: preview banner, `noindex`, `robots.txt` disallow, `_headers` rule; keep `/book/` and `/dashboard/` filtered from the sitemap.
- Quote/invoice routes deliver by email from the form until phase 2; keep the estimate clearly an estimate.
- Add privacy-friendly analytics and events on planner steps; submit the sitemap; refresh the Google Business Profile.

## Phase 1.5 — Fill the schedule (shipped on the preview branch)

- "Run a group class" vs "Fill a seat in an open class"; progress text ("Invite 5 more…") and a copyable invite link with a tracked seat count.
- No minimum enrollment: a session is never blocked on a threshold; capacity is 12 per trainer, 24 with two.
- Dashboard cards render; renewal `.ics`, reminder set/clear and date changes verified by the organizer journey.
- Plans persist server-side in SQLite per browser device id (`/api/plans`), with the dashboard updating through the same API.
- Scheduled classes (`/schedule/`) read from the `sessions` table, enforce capacity, apply discount codes (`TEAM5`, `FILL10`), and record a payment preference (check/phone/invoice). No gateway is configured yet; `/admin/` manages classes and bookings.
- Phase 2 adds the payment gateway (Stripe/PayPal keys), webhook-verified paid state, deposit rules, and real availability from a calendar.

## Phase 2 — Real scheduling, payments, accounts
- Server endpoints per `SPEC.md §7` on Workers + D1 (schema in `SCHEMA.md §2`).
- Stripe Checkout (deposit or full), webhook idempotency, receipts, refunds.
- Availability from Google Calendar or Cal.com in `America/New_York`; tentative holds with expiry.
- Organizer accounts (magic link) replacing `localStorage`; email confirmations with `.ics` invites.

## Phase 3 — Renewal automation
- Import historical certifications; compute expiry; 45/30/7-day reminders with unsubscribe.
- "Renew my team" flow that reuses course, location and headcount.
- Reporting: expiring soon, booked, completed, cancellations.

## Phase 4 — Growth & AEO depth
- Add real class photography, instructor headshot, a 30–45s hero video.
- `Article`/`HowTo` explainers (what to expect, manikin ratios, room needs, OSHA-adjacent guidance) and course×city pages only where genuinely local.
- Spanish pages with `hreflang`; review schema only after real, attributable reviews exist.

## Phase 5 — Product extensions
- BLS recertification cohorts; AED program setup (device checks, pad expiry); train-the-champion packages.
- Referral programme for property managers and childcare networks; multi-instructor scheduling with travel zones.
