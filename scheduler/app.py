"""
Crisis Ready Solutions — Scheduler (public booking + cohort logic).

FastAPI + SQLite. Reuses CRS pricing/rules. Correct Eastern-time dates,
full-day 4-6h classes, 12 cap, min 4 public cohort, target 8-12, cutoff,
second-trainer trigger, driving-time buffer. NO deposits — simple processing.

Run:  uvicorn app:app --host 0.0.0.0 --port 8200
Open: http://localhost:8200/   (public scheduler)

Env (optional):
  STRIPE_SECRET_KEY   -> if set, creates a simple full-amount payment link on confirmation
  N8N_BOOKING_WEBHOOK -> n8n webhook fired on every booking/proposal/confirmation
"""
from datetime import date, datetime, timedelta
from zoneinfo import ZoneInfo
from pathlib import Path
import json
import os
import sqlite3
import urllib.request
import urllib.parse
import urllib.error

from fastapi import FastAPI, HTTPException
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles

BASE = Path(__file__).resolve().parent
STATIC = BASE / "static"
DB_PATH = BASE / "crs_scheduler.db"

TZ = ZoneInfo("America/New_York")
MAX_CLASS = 12
MIN_PUBLIC = 4
TARGET_LOW, TARGET_HIGH = 8, 12
CUTOFF_DAYS = 5
CLASS_START, CLASS_END = "08:00", "16:00"
DRIVING_BUFFER_HOURS = 1  # between classes in a day
DISCOUNT_AT = 6  # group discount threshold (applied on invoice by n8n)
MAX_CANDIDATES = 120  # cap on expanded date candidates

COURSES = {
    "cpr-aed":     {"name": "HSI Adult CPR/AED",              "price": 45},
    "fa-cpr-aed":  {"name": "HSI First Aid/CPR w/ AED",       "price": 55},
    "bls":         {"name": "Basic Life Support (BLS)",       "price": 60},
    "all-ages":    {"name": "HSI CPR/AED All Ages",           "price": 45},
    "ped-fa":      {"name": "HSI Pediatric First Aid",        "price": 30},
    "ped-cpr-aed": {"name": "HSI Pediatric CPR/AED",          "price": 35},
}

app = FastAPI(title="Crisis Ready Solutions Scheduler")

SCHEMA = """
CREATE TABLE IF NOT EXISTS booking_requests (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  created_at TEXT DEFAULT (datetime('now')),
  course TEXT, group_size INTEGER,
  preferred_dates TEXT,              -- JSON array of ISO dates
  time_blocks TEXT,                 -- JSON array of time-block keys
  name TEXT, email TEXT, phone TEXT, org TEXT,
  status TEXT DEFAULT 'new',         -- new | proposed | confirmed | cancelled
  cohort_id INTEGER,
  quoted_total REAL, payment_url TEXT,
  n8n_sent INTEGER DEFAULT 0,
  notes TEXT
);
CREATE TABLE IF NOT EXISTS cohorts (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  course TEXT, class_date TEXT, start_time TEXT, end_time TEXT,
  capacity INTEGER DEFAULT 12, enrolled INTEGER DEFAULT 0,
  status TEXT DEFAULT 'proposed',    -- proposed | confirmed | cancelled | completed
  instructor TEXT, second_trainer INTEGER DEFAULT 0,
  cutoff_date TEXT, notes TEXT
);
CREATE INDEX IF NOT EXISTS idx_br_course ON booking_requests(course, status);
CREATE INDEX IF NOT EXISTS idx_cohort_date ON cohorts(course, class_date);
"""


def db():
    con = sqlite3.connect(DB_PATH)
    con.row_factory = sqlite3.Row
    return con


def init_db():
    con = db()
    con.executescript(SCHEMA)
    cols = {r["name"] for r in con.execute("PRAGMA table_info(booking_requests)")}
    if "time_blocks" not in cols:
        con.execute("ALTER TABLE booking_requests ADD COLUMN time_blocks TEXT")
    con.commit()
    con.close()


init_db()


@app.get("/")
def index():
    return FileResponse(STATIC / "scheduler.html")


app.mount("/static", StaticFiles(directory=STATIC), name="static")


# ---------- date / cohort helpers ----------
def now_et() -> datetime:
    return datetime.now(TZ)


def parse_date(s: str) -> date:
    return date.fromisoformat(s)


def fmt(d: date) -> str:
    return d.isoformat()


def _load_bookings(course: str):
    con = db()
    rows = con.execute(
        "SELECT * FROM booking_requests WHERE course=? AND status IN ('new','proposed','confirmed')",
        (course,),
    ).fetchall()
    con.close()
    return rows


def _load_cohorts(course: str):
    con = db()
    rows = con.execute(
        "SELECT * FROM cohorts WHERE course=? AND status IN ('proposed','confirmed') ORDER BY class_date",
        (course,),
    ).fetchall()
    con.close()
    return rows


def _people_per_date(course: str, extra: dict | None = None) -> dict:
    agg = {}
    for b in _load_bookings(course):
        try:
            prefs = json.loads(b["preferred_dates"] or "[]")
        except Exception:
            prefs = []
        for d in prefs:
            agg[d] = agg.get(d, 0) + (b["group_size"] or 0)
    if extra:
        for d, n in extra.items():
            agg[d] = agg.get(d, 0) + n
    return agg


def _parse_date_list(raw) -> list[str]:
    """Normalize a date spec (list / JSON string / comma string) to a sorted list of ISO dates."""
    if raw is None:
        return []
    items = raw
    if isinstance(raw, str):
        s = raw.strip()
        if not s:
            return []
        try:
            parsed = json.loads(s)
            items = parsed if isinstance(parsed, list) else [s]
        except Exception:
            items = [p.strip() for p in s.split(",") if p.strip()]
    out = []
    for x in items:
        try:
            out.append(date.fromisoformat(str(x)).isoformat())
        except Exception:
            pass
    return sorted(set(out))


def _expand_dates(date_mode: str, date_start, date_end, dates, days_of_week, today: date) -> list[str]:
    """Expand a flexible date spec to a sorted list of candidate ISO dates (>= today, capped)."""
    out: set[str] = set()
    if date_mode == "range":
        s = parse_date(date_start) if date_start else today
        e = parse_date(date_end) if date_end else s
        if e < s:
            s, e = e, s
        d = s
        while d <= e and len(out) < MAX_CANDIDATES:
            if d >= today:
                out.add(d.isoformat())
            d += timedelta(days=1)
    elif date_mode == "dow":
        s = parse_date(date_start) if date_start else today
        e = parse_date(date_end) if date_end else today + timedelta(weeks=8)
        if e < s:
            s, e = e, s
        dow_set = {int(x) for x in (days_of_week or []) if str(x).isdigit()}
        d = s
        while d <= e and len(out) < MAX_CANDIDATES:
            if d >= today and d.weekday() in dow_set:
                out.add(d.isoformat())
            d += timedelta(days=1)
    else:  # specific
        for x in (dates or []):
            try:
                dd = date.fromisoformat(str(x))
                if dd >= today:
                    out.add(dd.isoformat())
            except Exception:
                pass
    return sorted(out)


def _stripe_payment_link(amount: float, name: str, email: str) -> str | None:
    key = os.environ.get("STRIPE_SECRET_KEY")
    if not key:
        return None
    try:
        data = {
            "payment_link_types[0][type]": "payment",
            "payment_link_types[0][payment_intent_data][amount]": int(round(amount * 100)),
            "payment_link_types[0][payment_intent_data][currency]": "usd",
            "metadata[reason]": "crs_training",
        }
        if name:
            data["customer_creation"] = "always"
        if email:
            data["subscription_data[metadata][email]"] = email
        req = urllib.request.Request(
            "https://api.stripe.com/v1/payment_links",
            data=urllib.parse.urlencode(data).encode(),
            headers={"Authorization": f"Bearer {key}", "Content-Type": "application/x-www-form-urlencoded"},
            method="POST",
        )
        with urllib.request.urlopen(req, timeout=10) as r:
            return json.loads(r.read()).get("url")
    except Exception as e:
        print("stripe link error:", e)
        return None


def _notify_n8n(payload: dict) -> bool:
    url = os.environ.get("N8N_BOOKING_WEBHOOK")
    if not url:
        return False
    try:
        req = urllib.request.Request(
            url, data=json.dumps(payload).encode(),
            headers={"Content-Type": "application/json"}, method="POST",
        )
        with urllib.request.urlopen(req, timeout=10) as r:
            return True
    except Exception as e:
        print("n8n webhook error:", e)
        return False


def _quote(course: str, group_size: int) -> float:
    return COURSES[course]["price"] * group_size


def propose(course: str, preferred: list[str], group_size: int, name: str,
            email: str, phone: str, org: str, time_blocks: list | None = None,
            date_mode: str = "specific") -> dict:
    time_blocks = time_blocks or ["full-day"]
    today = now_et().date()
    prefs = [d for d in preferred if parse_date(d) >= today]
    if not prefs:
        raise HTTPException(400, "preferred dates must be today or later")

    agg = _people_per_date(course, {d: group_size for d in prefs})
    cohorts = _load_cohorts(course)
    cohorts_by_date = {c["class_date"]: c for c in cohorts}

    # best day: highest-fill date that can run (MIN_PUBLIC..MAX_CLASS), tie -> earliest;
    # if none can run, closest to filling (highest below MIN), else least overfull
    eligible = [d for d in sorted(prefs) if MIN_PUBLIC <= agg.get(d, 0) <= MAX_CLASS]
    if eligible:
        target = sorted(eligible, key=lambda d: (-agg.get(d, 0), d))[0]
    else:
        below = [d for d in sorted(prefs) if agg.get(d, 0) < MIN_PUBLIC]
        if below:
            target = sorted(below, key=lambda d: (-agg.get(d, 0), d))[0]
        else:
            target = sorted(prefs, key=lambda d: (agg.get(d, 0), d))[0]
    total = agg.get(target, 0)
    date_options = [{"date": d, "projected_interest": agg.get(d, 0),
                    "can_run": MIN_PUBLIC <= agg.get(d, 0) <= MAX_CLASS,
                    "cutoff": (parse_date(d) - timedelta(days=CUTOFF_DAYS)).isoformat(),
                    "can_confirm": (parse_date(d) - today).days >= CUTOFF_DAYS} for d in sorted(prefs)]

    class_date = parse_date(target)
    days_until = (class_date - today).days
    cutoff = (class_date - timedelta(days=CUTOFF_DAYS)).isoformat()
    existing = cohorts_by_date.get(target)

    second_trainer = 0
    if total > MAX_CLASS:
        second_trainer = 1
        total_for_cohort = MAX_CLASS
    else:
        total_for_cohort = total

    confirmed = bool(total >= MIN_PUBLIC and not second_trainer and days_until >= CUTOFF_DAYS)

    if existing:
        cohort_id = existing["id"]
        enrolled = max(existing["enrolled"] or 0, total_for_cohort)
        status = "confirmed" if confirmed else existing["status"]
        con = db()
        con.execute(
            "UPDATE cohorts SET enrolled=?, status=?, cutoff_date=?, second_trainer=? WHERE id=?",
            (enrolled, status, cutoff, second_trainer, cohort_id),
        )
        con.commit()
        con.close()
    else:
        con = db()
        cur = con.execute(
            "INSERT INTO cohorts(course,class_date,start_time,end_time,capacity,enrolled,status,cutoff_date,second_trainer) "
            "VALUES(?,?,?,?,?,?,?,?,?)",
            (course, target, CLASS_START, CLASS_END, MAX_CLASS, total_for_cohort,
             "confirmed" if confirmed else "proposed", cutoff, second_trainer),
        )
        cohort_id = cur.lastrowid
        con.commit()
        con.close()

    quoted = _quote(course, group_size)
    payment_url = None
    if confirmed:
        payment_url = _stripe_payment_link(quoted, name, email) or None

    con = db()
    cur = con.execute(
        "INSERT INTO booking_requests(course,group_size,preferred_dates,name,email,phone,org,"
        "status,cohort_id,quoted_total,payment_url,time_blocks) VALUES(?,?,?,?,?,?,?,?,?,?,?,?)",
        (course, group_size, json.dumps(prefs), name, email, phone, org,
         "confirmed" if confirmed else "proposed", cohort_id, quoted, payment_url, json.dumps(time_blocks)),
    )
    booking_id = cur.lastrowid
    con.commit()
    con.close()

    n8n_ok = _notify_n8n({
        "event": "booking_confirmed" if confirmed else "booking_proposed",
        "booking_id": booking_id,
        "cohort_id": cohort_id,
        "course": course,
        "course_name": COURSES[course]["name"],
        "class_date": target,
        "start_time": CLASS_START,
        "end_time": CLASS_END,
        "group_size": group_size,
        "quoted_total": quoted,
        "cutoff_date": cutoff,
        "days_until_class": days_until,
        "second_trainer": bool(second_trainer),
        "payment_url": payment_url,
        "customer": {"name": name, "email": email, "phone": phone, "org": org},
        "preferred_dates": prefs,
        "time_blocks": time_blocks,
        "date_mode": date_mode,
        "date_options": date_options,
        "group_discount": group_size >= DISCOUNT_AT,
    })

    next_action = (
        f"Confirmed — pay here: {payment_url}" if confirmed and payment_url
        else ("Confirmed — we'll email a payment link for the full amount."
              if confirmed else
              f"We're filling {target} (currently {total} interested). We'll confirm by {cutoff}."
              + (" Need a second trainer for this window." if second_trainer else ""))
    )

    return {
        "booking_id": booking_id,
        "cohort_id": cohort_id,
        "course": course,
        "course_name": COURSES[course]["name"],
        "class_date": target,
        "start_time": CLASS_START,
        "end_time": CLASS_END,
        "group_size": group_size,
        "quoted_total": quoted,
        "cutoff_date": cutoff,
        "days_until_class": days_until,
        "projected_interest": total,
        "second_trainer": bool(second_trainer),
        "status": "confirmed" if confirmed else "proposed",
        "payment_url": payment_url,
        "payment_note": "Payment link (full amount)" if payment_url else "Invoice/quote via n8n (no Stripe key set)",
        "time_blocks": time_blocks,
        "date_mode": date_mode,
        "date_options": date_options,
        "group_discount": group_size >= DISCOUNT_AT,
        "n8n_sent": n8n_ok,
        "next_action": next_action,
    }


@app.get("/api/health")
def health():
    return {
        "ok": True,
        "tz": "America/New_York",
        "max_class": MAX_CLASS,
        "min_public": MIN_PUBLIC,
        "target": [TARGET_LOW, TARGET_HIGH],
        "cutoff_days": CUTOFF_DAYS,
        "class_window": [CLASS_START, CLASS_END],
        "courses": COURSES,
    }


@app.get("/api/schedule/availability")
def availability(course: str, dates: str):
    if course not in COURSES:
        raise HTTPException(400, "unknown course")
    prefs = [d.strip() for d in dates.split(",") if d.strip()]
    agg = _people_per_date(course)
    out = []
    for d in prefs:
        try:
            parse_date(d)
        except Exception:
            continue
        out.append({"date": d, "projected_interest": agg.get(d, 0)})
    return {"course": course, "dates": out}


@app.post("/api/schedule/request")
def request_schedule(payload: dict):
    course = payload.get("course")
    if course not in COURSES:
        raise HTTPException(400, "unknown course")
    try:
        group_size = int(payload.get("group_size"))
    except Exception:
        raise HTTPException(400, "group_size required")
    if not (1 <= group_size <= MAX_CLASS):
        raise HTTPException(400, f"group_size must be 1-{MAX_CLASS}")
    mode = payload.get("date_mode") or "specific"
    today = now_et().date()
    if mode == "range":
        candidates = _expand_dates("range", payload.get("date_start"), payload.get("date_end"), None, None, today)
    elif mode == "dow":
        candidates = _expand_dates("dow", payload.get("date_start"), payload.get("date_end"), None, payload.get("days_of_week"), today)
    else:
        candidates = _expand_dates("specific", None, None, _parse_date_list(payload.get("preferred_dates") or payload.get("dates")), None, today)
    candidates = candidates[:MAX_CANDIDATES]
    if not candidates:
        raise HTTPException(400, "select a date, a date range, or days of the week")
    name = (payload.get("name") or "").strip() or (
        (payload.get("first_name") or "").strip() + " " + (payload.get("last_name") or "").strip()
    ).strip()
    email = (payload.get("email") or "").strip()
    phone = (payload.get("phone") or "").strip()
    org = (payload.get("org") or "").strip()
    if not (name and email):
        raise HTTPException(400, "name and email required")
    tb = payload.get("time_blocks")
    if isinstance(tb, list):
        time_blocks = [str(t) for t in tb if isinstance(t, (str, int, float))][:4]
    elif isinstance(tb, str):
        try:
            parsed = json.loads(tb)
            time_blocks = [str(t) for t in parsed] if isinstance(parsed, list) else [str(parsed)]
        except Exception:
            time_blocks = [p.strip() for p in tb.split(",") if p.strip()]
    else:
        time_blocks = []
    time_blocks = time_blocks or ["full-day"]
    return propose(course, candidates, group_size, name, email, phone, org, time_blocks, mode)


@app.get("/api/schedule/booking/{bid}")
def get_booking(bid: int):
    con = db()
    r = con.execute("SELECT * FROM booking_requests WHERE id=?", (bid,)).fetchone()
    con.close()
    if not r:
        raise HTTPException(404, "booking not found")
    return dict(r)