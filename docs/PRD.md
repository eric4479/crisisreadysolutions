# PRD.md — group training booking platform (phase 1)

## 1. Problem

Crisis Ready Solutions sells on-site HSI CPR/AED/First Aid training across Titusville, Mims and Central Florida. The live site explains *what* is taught but requires a phone call or an email draft to do anything:

- "Schedule Training Now" lands on a contact page whose main action opens a `mailto:` draft.
- Group discounts are promised with two different thresholds ("over 6" on the homepage banner, "6 or more" on services).
- No prices on the homepage, no way to size a group, no estimate for a class of 12.
- No scheduling, payment, invoice path or renewal record — George re-sells every two years from memory.
- AHA/HSI wording is vague enough to read as "AHA card", a compliance risk for buyers.

## 2. Users and jobs

| User | Job | Blocker today |
|---|---|---|
| HR/safety officer (10–200 staff) | certify a shift on site; get a written price and an invoice | no estimate, no invoice route, unclear credential acceptance |
| Childcare/school director | adult+child+infant coverage around ratio coverage | no pediatric comparison |
| Gym/clinic owner | renew staff every two years without chasing | no renewal record |
| Sole provider/small group | find an option without being turned away | site reads group-only |

## 3. Goals (phase 1)

1. Answer "which course, how many people, what day, what cost" in under two minutes, without a call.
2. Make the 12-person class the organising idea — recommended and explained (coaching + practice), never a gate.
3. Be explicit about simulated vs real, and about HSI ≠ AHA-issued card.
4. Turn renewal into a relationship (calendar artefact now, automated reminders later).
5. Ship as a reviewable branch with a demo; production untouched until approval.

Non-goals: real payments, live availability, logins, refunds, certificates, LMS, Spanish (roadmap).

## 4. Requirements and acceptance

| # | Requirement | Acceptance |
|---|---|---|
| R1 | Homepage states the group recommendation and on-site promise | `/` contains "around 12", `/book/` CTA, one `h1` (asserted) |
| R2 | Six courses with rates and durations | `/services/` links all six; detail pages emit `Course` JSON-LD + `$rate` |
| R3 | Correct group estimate from published rates | 12 × $55 = `$660`; headcount edits update total; >12 shows session guidance |
| R4 | Planner rejects past dates/bad input and preserves values | Playwright asserts `validity`, `min`, retained city |
| R5 | Three commercial routes | each saves a plan with the matching explanation |
| R6 | Dashboard lists saved plans, survives reload | persistence test + `#plans article` count |
| R7 | Organizer can change the preferred date | edit → save → reload shows the new date |
| R8 | Renewal reminder 30 days pre-expiry with ICS | download asserts `DTSTART;VALUE=DATE:20400214` and `VALARM` |
| R9 | Legacy URLs and legal text survive | `_redirects` 301s; privacy/terms text identical to `main` |
| R10 | Local SEO/AEO structure | unique titles/descriptions, breadcrumbs, `LocalBusiness`/`Service`/`Course`/`FAQPage` mirroring visible copy |
| R11 | WCAG 2.x AA floor | axe serious/critical = 0 at 390 and 1512; keyboard menu + Escape |
| R12 | Preview cannot be mistaken for production | `noindex`, robots disallow, `_headers`, visible preview bar, no card fields |
| R13 | Zero fabrication | no invented reviews, ratings, stats or addresses |
| R14 | Agent handoff | DESIGN/SPEC/PRD/SCHEMA/ROADMAP/HANDOFF in `docs/`; tests run from a clean clone |

## 5. Success metrics (needs analytics)

- Sessions reaching `/book/` ≥ 12%; planner completion ≥ 45%.
- Quote/invoice requests per month vs phone calls.
- First-response time under one business day.
- Renewal rebooking rate at 24 months.
- Local search visibility for "CPR training Titusville", "onsite CPR Mims", "group CPR Brevard".

## 6. Client decisions blocking production

1. **Group pricing rule** — flat per-person, session minimum, or tiers (e.g. ≥12)? No discount copy until written.
2. **Maximum class size** — is 12 a recommendation or a hard cap (manikin ratio)?
3. **Invoice terms** — deposit %, PO support, net-30?
4. **Payment** — Stripe account, deposit vs full, refund/reschedule policy.
5. **Scheduling source** — Google Calendar, Cal.com, or manual.
6. **Verified details** — Facebook URL; no address published unless supplied.
7. **HSI/AHA wording sign-off** — legal review of the eligibility sentence and `/why-aha/`.

## 7. Risks

- Compliance overreach → eligibility sentence on every purchase surface.
- Demo mistaken for live → noindex + banner + release gate.
- Rate drift → single source of truth, server-side pricing in phase 2.
- Small groups excluded → contact page and planner hint invite them.
