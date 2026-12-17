# SCHEMA.md — structured data and the future data model

## 1. JSON-LD emitted now

One `<script type="application/ld+json">` per page containing a single `@graph`, generated in `BaseLayout.astro` from the same typed data the page renders (FAQ answers come from `src/data/site.ts`, so markup and schema cannot drift).

```json
{"@context":"https://schema.org","@graph":[
 {"@type":"LocalBusiness","@id":"https://crisisreadysolutions.com/#business",
  "name":"Crisis Ready Solutions LLC","url":"…","telephone":"+174****7077",
  "email":"info@crisisreadysolutions.com","sameAs":["facebook"],
  "areaServed":["Titusville","Mims","Central Florida"],
  "image":"…/cpr-training.jpg","logo":"…/logo.svg"},
 {"@type":"BreadcrumbList","itemListElement":[ … … ]}
]}
```

| Page | Extra nodes |
|---|---|
| `/` | `FAQPage` — 6 questions mirroring the visible `<details>` |
| `/services/{id}/` | `Course` (`name`, `description`, `provider` → `#business`) |
| `/locations/{slug}/` | `Service` (`areaServed` = city, `provider` → `#business`) |
| `/about/` | `Person` (George Roat, `worksFor` → `#business`) |

Rules: exactly one business entity referenced by `@id` sitewide; no `AggregateRating`/`Review`; `FAQPage` only where the identical Q&A is visible; breadcrumbs on every non-home page. Deliberately absent: `PriceSpecification` (group pricing unconfirmed), `address`/`openingHours` (none supplied), `Event` (no live schedule).

## 2. Future server model (phase 2, D1/Postgres)

```sql
courses(id text pk, name text, minutes int, rate_cents int, active bool);
locations(id text pk, name text, region text, travel_fee_cents int default 0);
organizations(id text pk, name text, contact_email text, billing_email text, created_at);
organizers(id text pk, org_id -> organizations, email text unique, verified_at);
plans(id text pk, org_id -> organizations, course_id -> courses, location_id -> locations,
      people int check (people between 1 and 200), preferred_date date,
      start_window text check (start_window in ('Morning','Afternoon','Flexible')),
      route text check (route in ('checkout','quote','invoice')),
      status text check (status in ('draft','requested','quoted','held','booked','completed','cancelled')),
      estimate_cents int, quoted_cents int, created_at);
sessions(id text pk, plan_id -> plans, starts_at timestamptz, ends_at timestamptz,
         instructor_id text, room_note text);
payments(id text pk, plan_id -> plans, provider text, provider_ref text unique,
         amount_cents int, kind text check (kind in ('deposit','balance','invoice')),
         status text check (status in ('pending','paid','refunded','failed')), paid_at timestamptz);
certifications(id text pk, plan_id -> plans, expiry_date date, issued_on date,
               holder_ref text, notes text);
reminders(id text pk, cert_id -> certifications, due_on date,
          channel text check (channel in ('email','sms')), sent_at timestamptz, outcome text);
audit_log(id bigserial, actor text, action text, entity text, entity_id text, at timestamptz);
```

## 3. Constraints that matter

- `payments.provider_ref` is unique so a replayed Stripe webhook cannot double-charge or double-credit.
- Amounts are computed server-side; the browser total is only a display estimate.
- `certifications.expiry_date` is the reminder source of truth (HSI cards are typically valid two years), never derived from the booking date.
- Participant identity is not stored for reminder purposes in phase 1; if individual reminders are added, store an `holder_id` opaque reference and capture consent at class time.
- `certifications` must never store medical or demographic data — course completion only.

## 4. Migration notes

- Keep redirects from the legacy static paths for at least 12 months after cutover.
- The demo's `localStorage` data never migrates; phase 2 starts empty and imports historical certifications by hand.


- These tables are a proposal from the demo's storage contract, not a shipped schema. Confirm group pricing, invoice terms and scheduling source before migrating.
- Keep the client data contract stable: `plans` mirrors the demo `Plan` shape (id/course/city/date/period/people/route) plus server fields.