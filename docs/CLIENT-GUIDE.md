# CLIENT-GUIDE.md — how to walk George through the preview

## The 6-minute demo

1. **Open `/`** — the promise in one line, and the count: *"Designed for groups around 12, so every person gets hands-on coaching."* Ask: "is 12 a target or a hard cap?"
2. Scroll to the comparison link → **`/services/`** — six courses, durations, `$per person` list rates (identical to his current services page). Point out every price is labelled an estimate.
3. Open **Adult CPR/AED** → *Plan this class*.
4. On **`/book/`**: headcount is pre-set to 12 → estimate `$660` for the combined course. Type `25` → the hint offers three sessions of ~12. Type `0` → submit → inline error, no data lost.
5. Pick Mims, choose a future date, **Review plan** → summary reads back exactly what was selected and states the date is *not reserved*.
6. Pick **"Save demo purchase"** → **`/dashboard/`** → the plan persists after a refresh.
7. In the plan: **Change date**; then set a **renewal reminder** using a card expiry two years out → **Download renewal reminder** → import to a phone calendar to show the 30-day alert. Say plainly: *"this is a calendar file, not an automated email — automation is phase 3."*
8. Finish on **`/why-aha/`** — the HSI vs AHA distinction, written to protect him.

## What to say about the money

- No card is taken, no date is held, no certificate is issued in this demo.
- The estimate uses his published per-person rates; **group pricing is not invented**. The site asks for a quote until he decides a rule.
- Ask for: the group rule, whether 12 is a cap, deposit/net-30 terms, and whether Stripe is acceptable.

## What to collect from the client

| Item | Why |
|---|---|
| Group pricing rule + whether 12 is a cap | unlocks discount copy and real totals |
| Max headcount per instructor | drives booking validation |
| Refund / reschedule / no-show policy | required before charging |
| Invoice terms (deposit %, PO, net-30) | required for the invoice route |
| Calendar source (Google/Cal.com) | live availability |
| Real class photos, instructor headshot, short video | replaces stock imagery |
| Verified Facebook URL / any address | schema accuracy (nothing published today) |
| Written HSI/AHA wording approval | compliance |

## Honest limits of this preview

- Not indexed, not linked from the live site; it is a branch preview.
- Saved plans and class bookings are written to the preview server's SQLite database (browser device id for drafts; booking id for classes), so they survive a reload. Nothing is charged: pay by check or call (740) 334-7077, and the booking records the chosen payment method.
- `/admin/` is the staff view (token in the server environment) for adding classes and reviewing bookings.
- The public calendar lives at `/schedule/`: month grid, day filtering, course/city filters, seat counts, discount codes, and a check/phone/invoice payment choice. Class dates are placeholders until you send the real schedule.
- No analytics yet — traffic claims would be guesses.
- There is no minimum to book. The planner shows how many more seats would fill a session to about 12 and offers a copyable invite link so an organizer can recruit colleagues.
- Nothing on the site turns a single person away, and no class is held hostage to a threshold.
