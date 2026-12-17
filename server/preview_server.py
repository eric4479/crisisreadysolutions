#!/usr/bin/env python3
"""Crisis Ready Solutions preview server: static site + scheduling/booking API.

Tables:
  plans    - saved planner drafts, keyed by browser device id (preview only)
  sessions - scheduled classes (capacity 12 default, trainer assigned by staff)
  bookings - customer bookings against a session, with discount codes
  codes    - discount/incentive codes

Payments: Stripe Checkout when STRIPE_SECRET_KEY is set. Without keys, a
booking is saved as a request and the customer sees an honest next step.
Email: SMTP when SMTP_* is set; otherwise confirmations are written to
/var/lib/crs-preview/mail.log so the flow can be demoed end to end.
"""
import json
import os
import re
import time
import sqlite3
import urllib.parse
import uuid
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import parse_qs, urlparse

DIST = os.environ.get("CRS_DIST", "/home/ubuntu/crs-group-preview/dist")
DB = os.environ.get("CRS_DB", "/var/lib/crs-preview/plans.db")
MAIL = os.environ.get("CRS_MAIL", "/var/lib/crs-preview/mail.log")
DEVICE = re.compile(r"^[A-Za-z0-9_-]{8,64}$")
UUID = re.compile(r"^[a-f0-9-]{36}$")
COURSES = {"first-aid-cpr-aed": 55, "cpr-aed": 45, "cpr-aed-all-ages": 45, "pediatric-cpr-aed": 35, "pediatric-first-aid": 30, "bls": 60}
TRAINERS = {"1": 1, "2": 2}


def db():
    conn = sqlite3.connect(DB, timeout=15)
    conn.execute("CREATE TABLE IF NOT EXISTS plans (device TEXT, id TEXT, data TEXT, updated TEXT, PRIMARY KEY (device, id))")
    conn.execute("""CREATE TABLE IF NOT EXISTS sessions (
        id TEXT PRIMARY KEY, course TEXT, city TEXT, date TEXT, time TEXT,
        capacity INTEGER NOT NULL DEFAULT 12, trainer TEXT, status TEXT NOT NULL DEFAULT 'open')""")
    conn.execute("""CREATE TABLE IF NOT EXISTS bookings (
        id TEXT PRIMARY KEY, session_id TEXT NOT NULL, device TEXT, org TEXT, contact TEXT,
        email TEXT, phone TEXT, people INTEGER, amount_cents INTEGER, code TEXT,
        status TEXT NOT NULL DEFAULT 'pending', stripe_pi TEXT, created TEXT)""")
    try:
        conn.execute("ALTER TABLE bookings ADD COLUMN payment TEXT")
    except sqlite3.OperationalError:
        pass
    conn.execute("""CREATE TABLE IF NOT EXISTS codes (
        code TEXT PRIMARY KEY, percent INTEGER NOT NULL DEFAULT 0, min_people INTEGER NOT NULL DEFAULT 1,
        active INTEGER NOT NULL DEFAULT 1)""")
    return conn


def seed_codes():
    conn = db()
    for code, percent, minimum in (("TEAM5", 5, 4), ("FILL10", 10, 8)):
        conn.execute("INSERT OR IGNORE INTO codes (code, percent, min_people) VALUES (?, ?, ?)", (code, percent, minimum))
    conn.commit()
    conn.close()


def send_email(to, subject, text):
    """Send via SMTP when configured, otherwise log so the preview is demoable."""
    try:
        with open(MAIL, "a", encoding="utf-8") as handle:
            handle.write(f"--- {time.strftime('%Y-%m-%d %H:%M:%S')} to={to} subject={subject}\n{text}\n")
    except OSError:
        pass
    host = os.environ.get("SMTP_HOST")
    if not host:
        return False
    import smtplib
    from email.message import EmailMessage
    msg = EmailMessage()
    msg["Subject"] = subject
    msg["From"] = os.environ.get("MAIL_FROM", "info@crisisreadysolutions.com")
    msg["To"] = to
    msg.set_content(text)
    try:
        with smtplib.SMTP(host, int(os.environ.get("SMTP_PORT", "587")), timeout=15) as client:
            if os.environ.get("SMTP_STARTTLS", "1") == "1":
                client.starttls()
            if os.environ.get("SMTP_USER"):
                client.login(os.environ["SMTP_USER"], os.environ["SMTP_PASS"])
            client.send_message(msg)
        return True
    except Exception:
        return False


class Handler(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=DIST, **kwargs)

    def _json(self, status, payload):
        body = json.dumps(payload).encode()
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(body)

    # ---------- sessions / bookings ----------
    def do_GET(self):
        parsed = urlparse(self.path)
        if parsed.path == "/api/plans":
            return self._plans(parse_qs(parsed.query))
        if parsed.path == "/api/sessions":
            query = parse_qs(parsed.query)
            conn = db()
            rows = conn.execute("SELECT * FROM sessions ORDER BY date, time").fetchall()
            conn.close()
            sessions = []
            for row in rows:
                item = dict(zip(("id", "course", "city", "date", "time", "capacity", "trainer", "status"), row))
                if "city" in query and query["city"][0] not in ("", "all") and item["city"] != query["city"][0]:
                    continue
                item["spots"] = item["capacity"] - self._enrolled(item["id"])
                sessions.append(item)
            return self._json(200, {"sessions": sessions})
        if parsed.path in ("/api/admin/sessions", "/api/admin/bookings"):
            token = parse_qs(parsed.query).get("token", [""])[0]
            expected = os.environ.get("ADMIN_TOKEN", "")
            if not expected or token != expected:
                return self._json(401, {"error": "unauthorized"})
            if parsed.path.endswith("sessions"):
                conn = db()
                rows = conn.execute("SELECT * FROM sessions ORDER BY date, time").fetchall()
                conn.close()
                out = []
                for row in rows:
                    item = dict(zip(("id", "course", "city", "date", "time", "capacity", "trainer", "status"), row))
                    item["booked"] = self._enrolled(item["id"])
                    out.append(item)
                return self._json(200, {"sessions": out})
            conn = db()
            rows = conn.execute("SELECT * FROM bookings ORDER BY created DESC").fetchall()
            conn.close()
            out = []
            for row in rows:
                item = dict(zip(("id", "session_id", "device", "org", "contact", "email", "phone", "people", "amount_cents", "code", "status", "stripe_pi", "created", "payment"), row))
                item["session"] = self._session(item["session_id"])
                out.append(item)
            return self._json(200, {"bookings": out})
        if parsed.path == "/api/bookings":
            device = parse_qs(parsed.query).get("device", [""])[0]
            if not DEVICE.match(device):
                return self._json(400, {"error": "invalid device"})
            conn = db()
            rows = conn.execute("SELECT * FROM bookings WHERE device = ? ORDER BY created DESC", (device,)).fetchall()
            conn.close()
            bookings = []
            for row in rows:
                item = dict(zip(("id", "session_id", "device", "org", "contact", "email", "phone", "people", "amount_cents", "code", "status", "stripe_pi", "created", "payment"), row))
                item["session"] = self._session(item["session_id"])
                bookings.append(item)
            return self._json(200, {"bookings": bookings})
        return super().do_GET()

    def _plans(self, query):
        device = query.get("device", [""])[0]
        if not DEVICE.match(device):
            return self._json(400, {"error": "invalid device"})
        conn = db()
        rows = conn.execute("SELECT data FROM plans WHERE device = ? ORDER BY updated DESC", (device,)).fetchall()
        conn.close()
        plans = []
        for (raw,) in rows:
            try:
                plans.append(json.loads(raw))
            except json.JSONDecodeError:
                pass
        return self._json(200, {"plans": plans})

    def _enrolled(self, session_id):
        conn = db()
        row = conn.execute("SELECT COALESCE(SUM(people), 0) FROM bookings WHERE session_id = ? AND status IN ('pending','paid')", (session_id,)).fetchone()
        conn.close()
        return int(row[0])

    def _session(self, session_id):
        conn = db()
        row = conn.execute("SELECT * FROM sessions WHERE id = ?", (session_id,)).fetchone()
        conn.close()
        if not row:
            return None
        item = dict(zip(("id", "course", "city", "date", "time", "capacity", "trainer", "status"), row))
        item["spots"] = item["capacity"] - self._enrolled(session_id)
        return item

    def do_POST(self):
        parsed = urlparse(self.path)
        if parsed.path == "/api/plans":
            return self._save_plan()
        if parsed.path == "/api/bookings":
            return self._create_booking()
        if parsed.path == "/api/admin/sessions":
            return self._create_session()
        if parsed.path == "/api/stripe/webhook":
            return self._stripe_webhook()
        return self._json(404, {"error": "not found"})

    def _read_json(self):
        try:
            return json.loads(self.rfile.read(int(self.headers.get("Content-Length", 0))))
        except json.JSONDecodeError:
            return None

    def _save_plan(self):
        payload = self._read_json()
        if not isinstance(payload, dict):
            return self._json(400, {"error": "invalid json"})
        device, plan = str(payload.get("device", "")), payload.get("plan")
        if not DEVICE.match(device) or not isinstance(plan, dict) or not UUID.match(str(plan.get("id", ""))):
            return self._json(400, {"error": "invalid plan"})
        conn = db()
        conn.execute("INSERT INTO plans (device, id, data, updated) VALUES (?, ?, ?, CURRENT_TIMESTAMP) ON CONFLICT(device, id) DO UPDATE SET data = excluded.data, updated = excluded.updated", (device, plan["id"], json.dumps(plan)))
        conn.commit()
        conn.close()
        return self._json(201, {"ok": True})

    def _create_booking(self):
        payload = self._read_json()
        if not isinstance(payload, dict):
            return self._json(400, {"error": "invalid json"})
        device, session_id = str(payload.get("device", "")), str(payload.get("session_id", ""))
        org, contact, email = str(payload.get("org", "")).strip(), str(payload.get("contact", "")).strip(), str(payload.get("email", "")).strip()
        people, code = payload.get("people"), str(payload.get("code", "")).strip().upper()
        payment = str(payload.get("payment", "unpaid"))[:20] or "unpaid"
        if not DEVICE.match(device) or not UUID.match(session_id) or not org or "@" not in email or not isinstance(people, int) or not 1 <= people <= 12:
            return self._json(400, {"error": "missing or invalid fields"})
        conn = db()
        session = conn.execute("SELECT * FROM sessions WHERE id = ?", (session_id,)).fetchone()
        if not session:
            conn.close()
            return self._json(404, {"error": "session not found"})
        session_id, course, capacity = session[0], session[1], session[5]
        enrolled = self._enrolled(session_id)
        if enrolled + people > capacity:
            conn.close()
            return self._json(409, {"error": "not enough spots", "spots": capacity - enrolled})
        discount = 0
        if code:
            row = conn.execute("SELECT percent, min_people FROM codes WHERE code = ? AND active = 1", (code,)).fetchone()
            if not row or people < row[1]:
                conn.close()
                return self._json(400, {"error": "code not valid for this group size"})
            discount = row[0]
        rate = COURSES.get(course, 0)
        if not rate:
            conn.close()
            return self._json(400, {"error": "course not available"})
        subtotal = rate * people
        total = int(round(subtotal * (100 - discount) / 100))
        booking_id = str(uuid.uuid4())
        conn.execute("INSERT INTO bookings (id, session_id, device, org, contact, email, phone, people, amount_cents, code, status, payment) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending', ?)", (booking_id, session_id, device, org, contact, email, str(payload.get("phone", ""))[:40], people, total, code or None, payment))
        conn.commit()
        conn.close()
        session_row = self._session(session_id)
        checkout_url = None
        if os.environ.get("STRIPE_SECRET_KEY"):
            checkout_url = self._stripe_checkout(booking_id, total, org, email)
        else:
            send_email(email, "Your Crisis Ready Solutions request", f"Hi {contact},\n\nWe saved your request for {course} on {session_row['date']} at {session_row['time']} for {people} people. Estimate: ${total / 100:.2f}" + (f" (code {code} applied)" if code else "") + ".\n\nPayment: pay by check or call (740) 334-7077 to arrange payment. George will confirm the class and payment next.\n")
        return self._json(201, {"id": booking_id, "amount_cents": total, "code": code or None, "checkout_url": checkout_url, "session": session_row})

    def _create_session(self):
        payload = self._read_json()
        token = str((payload or {}).get("token", ""))
        expected = os.environ.get("ADMIN_TOKEN", "")
        if not expected or token != expected:
            return self._json(401, {"error": "unauthorized"})
        course = str((payload or {}).get("course", ""))
        city = str((payload or {}).get("city", ""))
        date = str((payload or {}).get("date", ""))
        time = str((payload or {}).get("time", "08:00"))
        if course not in COURSES or not city or not re.match(r"^\d{4}-\d{2}-\d{2}$", date):
            return self._json(400, {"error": "invalid session"})
        conn = db()
        cur = conn.execute("INSERT INTO sessions (id, course, city, date, time, capacity, trainer) VALUES (?, ?, ?, ?, ?, 12, ?)", (str(uuid.uuid4()), course, city, date, time, str((payload or {}).get("trainer", "")) or "TBD"))
        conn.commit()
        session_id = cur.lastrowid and conn.execute("SELECT id FROM sessions ORDER BY rowid DESC LIMIT 1").fetchone()[0]
        conn.close()
        return self._json(201, {"id": session_id})

    def _stripe_checkout(self, booking_id, total_cents, org, email):
        import urllib.request
        try:
            body = urllib.parse.urlencode({
                "mode": "payment",
                "line_items[0][quantity]": 1,
                "line_items[0][price_data][currency]": "usd",
                "line_items[0][price_data][unit_amount]": str(total_cents),
                "line_items[0][price_data][product_name]": f"Crisis Ready Solutions - {org}",
                "customer_email": email,
                "success_url": os.environ.get("PUBLIC_URL", "https://preview.crisisreadysolutions.com") + f"/checkout/success/?booking={booking_id}",
                "cancel_url": os.environ.get("PUBLIC_URL", "https://preview.crisisreadysolutions.com") + "/checkout/cancel/",
            }).encode()
            req = urllib.request.Request("https://api.stripe.com/v1/checkout/sessions", data=body, method="POST", headers={"Authorization": "Bearer " + os.environ["STRIPE_SECRET_KEY"], "Content-Type": "application/x-www-form-urlencoded"})
            return json.load(urllib.request.urlopen(req, timeout=15))["url"]
        except Exception:
            return None

    def _stripe_webhook(self):
        length = int(self.headers.get("Content-Length", 0))
        raw = self.rfile.read(length)
        try:
            event = json.loads(raw)
        except json.JSONDecodeError:
            return self._json(400, {"error": "invalid"})
        if event.get("type") == "checkout.session.completed":
            session = event["data"]["object"]
            conn = db()
            conn.execute("UPDATE bookings SET status = 'paid', stripe_pi = ? WHERE id = ?", (session.get("payment_intent"), session.get("client_reference_id") or session.get("metadata", {}).get("booking_id")))
            conn.commit()
            row = conn.execute("SELECT email, org FROM bookings WHERE id = ?", (session.get("client_reference_id"),)).fetchone()
            conn.close()
            if row:
                send_email(row[0], "Payment received - your class is booked", f"Thanks {row[1]}. We have received your payment and will confirm the instructor and time.")
        return self._json(200, {"ok": True})

    def do_DELETE(self):
        parsed = urlparse(self.path)
        match = re.match(r"^/api/plans/([a-f0-9-]{36})$", parsed.path)
        if match:
            device = parse_qs(parsed.query).get("device", [""])[0]
            if not DEVICE.match(device):
                return self._json(400, {"error": "invalid device"})
            conn = db()
            cur = conn.execute("DELETE FROM plans WHERE device = ? AND id = ?", (device, match.group(1)))
            conn.commit()
            conn.close()
            return self._json(200, {"ok": True, "deleted": cur.rowcount})
        match = re.match(r"^/api/bookings/([a-f0-9-]{36})$", parsed.path)
        if match:
            device = parse_qs(parsed.query).get("device", [""])[0]
            if not DEVICE.match(device):
                return self._json(400, {"error": "invalid device"})
            conn = db()
            cur = conn.execute("DELETE FROM bookings WHERE device = ? AND id = ?", (device, match.group(1)))
            conn.commit()
            conn.close()
            return self._json(200, {"ok": True, "deleted": cur.rowcount})
        return self._json(404, {"error": "not found"})

    def send_head(self):
        path = self.path.split("?")[0]
        for candidate in (path + "/index.html", path + ".html", path):
            full = os.path.join(DIST, candidate.lstrip("/"))
            if os.path.isfile(full):
                self.path = candidate
                return super().send_head()
        return super().send_head()


if __name__ == "__main__":
    os.makedirs(os.path.dirname(DB), exist_ok=True)
    seed_codes()
    port = int(os.environ.get("PORT", "4379"))
    print(f"serving {DIST} on 127.0.0.1:{port} with {DB}", flush=True)
    ThreadingHTTPServer(("127.0.0.1", port), Handler).serve_forever()
