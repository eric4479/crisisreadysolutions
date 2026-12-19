# QA notes — Crisis Ready Solutions preview

Commands (repo root):
- `npm run build` — Astro build + redirect stubs.
- `node --test tests/site.test.mjs` — content/claims/sitemap/noindex assertions (5 tests).
- `node tools/webgate/calendar-test.cjs` — calendar grid, day filtering, reset, no console errors.
- `node tools/webgate/schedule-test.cjs` — create session, book 6 with TEAM5, assert persistence and payment preference.
- `node tools/webgate/organizer.cjs` — full planner/dashboard journey.
- `node tools/webgate/webgate.js --dir dist --out webgate-report --json` — axe, broken assets, overflow.
- `node tools/webgate/perf-check.cjs` — transfer size/resource count per page.

Latest results (commit 684c967):
- calendar test PASS; schedule booking PASS; site tests 5/5; web gate PASS (0 axe serious/critical, 0 broken assets, 0 overflow).
- Live `https://preview.crisisreadysolutions.com/schedule/`: 200, noindex,nofollow, 30-day grid, day selection works, 0 overflow, 0 console errors at 390px.
- Perf: `/schedule/` ~109 KB transferred, 6–7 resources; home ~382 KB; LCP measured ~250 ms desktop / ~530 ms mobile (observer-based).
- Fixed in this pass: full-class cards now show "Class full" with a message instead of hiding the form; test targets a fresh session so repeated runs do not exhaust seats; list no longer filters to the calendar month (so bookings always find the class they need).

## Pitfalls hit and fixed
- Removed `novalidate` accidentally during edits → native validation swallowed the submit and the result stayed empty; restored it (server validates).
- Full-class branch hid the form and left the button unlabelled; now disables the button and shows a message.
- Test booked 6 into a 1-seat card; now creates a dedicated session and targets it by date.
