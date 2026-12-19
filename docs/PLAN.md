# Crisis Ready Solutions — redesign + scheduling plan

Status: live on the noindex preview (`preview.crisisreadysolutions.com`), branch `preview/group-training`. `main` is untouched; nothing is deployed to the production domain.

## Goal
An award-worthy, conversion-focused site for on-site group CPR/AED/First Aid training in Central Florida, with a working calendar and self-serve booking for ~12-person groups, staffed and priced by the operator.

## Steps and status
1. Audit legacy repo (Bootstrap static site) — done.
2. Astro 5 static rebuild with paper/red/navy design, 10 routes, JSON-LD, sitemap, noindex, legacy redirects — done (commit `b9a3821` base).
3. Booking planner `/book/` (details → review → estimate, no minimum, invite-and-fill) — done.
4. Dashboard `/dashboard/` (saved plans, reschedule, renewal reminder, .ics) — done.
5. SQLite server + `/schedule/` session list, capacity 12, discount codes TEAM5/FILL10, booking API — done.
6. Class calendar (month grid, day filter, city/course filters, open/filling-fast/full) — done, tested.
7. Staff `/admin/` (add classes, list bookings, payment preference) — done.
8. Payment model: check/phone/invoice recorded; no gateway configured; Stripe path dormant behind a key — done (deliberate).
9. QA: unit tests, browser journeys, axe/layout/overflow gate, perf measurement — done (see QA-NOTES.md).
10. Real schedule data (dates/times/cities), deposit vs full policy, processor keys, email confirmations — waiting on client.

## Known limits
- Class dates are placeholders (2038) until the client supplies the real calendar.
- No online payments; no automated email (logged to mail.log if SMTP is configured).
- Instructor assignment is manual (server assigns; customer never chooses).
- Preview is noindex; production still serves the old site.

## Next actions (client input needed)
1. Send the real class calendar: course, city, date, time, capacity, instructor.
2. Confirm deposit vs full payment and refund/reschedule terms.
3. Provide a payment processor key if online checkout is wanted (test mode first).
4. Confirm whether a mailing address is needed for checks.
