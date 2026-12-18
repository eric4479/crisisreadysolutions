# Crisis Ready Solutions — Scheduler

Public booking + cohort scheduling for on-site CPR/AED/First Aid training (Central Florida).

## Run
```bash
cd crs-scheduler
python3 -m venv venv && ./venv/bin/pip install fastapi uvicorn tzdata
./venv/bin/uvicorn app:app --host 0.0.0.0 --port 8200
# open http://localhost:8200/
```

## Env (optional)
- `STRIPE_SECRET_KEY` — creates a simple full-amount payment link on confirmation
- `N8N_BOOKING_WEBHOOK` — n8n webhook fired on every booking/proposal/confirmation

## Rules
- Classes are full-day 08:00–16:00 (4–6h content), max 12, min 4 public cohort, target 8–12.
- Cutoff: confirm 5 days before; otherwise roll/convert (see `next_action`).
- Demand > 12 on a date → second trainer / split (`second_trainer`).
- Eastern time (America/New_York) for "today"/cutoff.
- NO deposits — simple processing: full-amount payment link (Stripe) or invoice via n8n.

## Files
- `app.py` — API + cohort logic + optional Stripe link + n8n webhook
- `static/scheduler.html` — public scheduler UI
- `n8n/crs-booking.json` — n8n booking workflow (confirm/fill emails, ops queue, second-trainer flag)
