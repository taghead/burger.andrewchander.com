"""Tiny fake of Supabase Auth (GoTrue) for end-to-end tests. Not for production.

Users: old@example.com / short1 (6-char legacy password), confirm@example.com (unconfirmed).
Emails containing 'ratelimit' get HTTP 429. Records every request in /__log.
"""
import base64, json, time, uuid, sys
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import urlparse, parse_qs

USERS = {
    "old@example.com": {"password": "short1", "confirmed": True},
    "confirm@example.com": {"password": "longenough1", "confirmed": False},
}
AUTO_CONFIRM = "--autoconfirm" in sys.argv
LOG = []
TOKENS = {}  # access_token -> email


def b64(d):
    return base64.urlsafe_b64encode(json.dumps(d).encode()).rstrip(b"=").decode()


def session_for(email):
    now = int(time.time())
    tok = f"{b64({'alg':'HS256','typ':'JWT'})}.{b64({'sub':email,'exp':now+3600,'role':'authenticated','aud':'authenticated','email':email})}.sig"
    TOKENS[tok] = email
    return {
        "access_token": tok, "token_type": "bearer", "expires_in": 3600, "expires_at": now + 3600,
        "refresh_token": uuid.uuid4().hex, "user": user_obj(email),
    }


def user_obj(email):
    return {"id": str(uuid.uuid5(uuid.NAMESPACE_DNS, email)), "aud": "authenticated", "role": "authenticated",
            "email": email, "app_metadata": {"provider": "email"}, "user_metadata": {},
            "created_at": "2021-02-28T00:00:00Z", "email_confirmed_at": "2021-02-28T00:00:00Z"}


class H(BaseHTTPRequestHandler):
    def log_message(self, *a):
        pass

    def cors(self):
        self.send_header("Access-Control-Allow-Origin", self.headers.get("Origin") or "*")
        self.send_header("Access-Control-Allow-Headers", "apikey, authorization, content-type, x-client-info, x-supabase-api-version")
        self.send_header("Access-Control-Allow-Methods", "GET, POST, PUT, OPTIONS")
        self.send_header("Access-Control-Expose-Headers", "x-supabase-api-version")

    def reply(self, code, body=None):
        self.send_response(code)
        self.cors()
        self.send_header("X-Supabase-Api-Version", "2024-01-01")
        if body is not None:
            data = json.dumps(body).encode()
            self.send_header("Content-Type", "application/json")
            self.send_header("Content-Length", str(len(data)))
            self.end_headers()
            self.wfile.write(data)
        else:
            self.send_header("Content-Length", "0")
            self.end_headers()

    def err(self, code, ecode, msg):
        self.reply(code, {"code": ecode, "error_code": ecode, "msg": msg})

    def do_OPTIONS(self):
        self.reply(204)

    def body(self):
        n = int(self.headers.get("Content-Length") or 0)
        return json.loads(self.rfile.read(n) or b"{}")

    def do_GET(self):
        u = urlparse(self.path)
        if u.path == "/__log":
            return self.reply(200, LOG)
        if u.path == "/auth/v1/user":
            email = TOKENS.get((self.headers.get("Authorization") or "")[7:])
            return self.reply(200, user_obj(email)) if email else self.err(401, "bad_jwt", "invalid JWT")
        self.err(404, "not_found", "nope")

    def do_PUT(self):
        u = urlparse(self.path); b = self.body()
        LOG.append({"method": "PUT", "path": u.path, "body": {k: ("***" if k == "password" else v) for k, v in b.items()}})
        if u.path == "/auth/v1/user":
            email = TOKENS.get((self.headers.get("Authorization") or "")[7:])
            if not email:
                return self.err(401, "bad_jwt", "invalid JWT")
            if b.get("password") == USERS[email]["password"]:
                return self.err(422, "same_password", "same password")
            USERS[email]["password"] = b["password"]
            return self.reply(200, user_obj(email))
        self.err(404, "not_found", "nope")

    def do_POST(self):
        u = urlparse(self.path); q = parse_qs(u.query); b = self.body()
        LOG.append({"method": "POST", "path": u.path, "query": q, "body": {k: ("***" if k == "password" else v) for k, v in b.items()}})
        if u.path == "/__shutdown":  # lets the test simulate the auth server going down
            self.reply(204)
            import threading; threading.Thread(target=self.server.shutdown, daemon=True).start()
            return
        email = (b.get("email") or "").lower()
        if "ratelimit" in email:
            return self.err(429, "over_request_rate_limit", "rate limited")
        if u.path == "/auth/v1/token":
            gt = q.get("grant_type", [""])[0]
            if gt == "password":
                usr = USERS.get(email)
                if not usr or usr["password"] != b.get("password"):
                    return self.err(400, "invalid_credentials", "Invalid login credentials")
                if not usr["confirmed"]:
                    return self.err(400, "email_not_confirmed", "Email not confirmed")
                return self.reply(200, session_for(email))
            if gt == "pkce":
                # Any code works; recovery codes map to old@example.com.
                return self.reply(200, session_for("old@example.com"))
            if gt == "refresh_token":
                return self.reply(200, session_for("old@example.com"))
        if u.path == "/auth/v1/signup":
            if len(b.get("password", "")) < 10:
                return self.err(422, "weak_password", "weak")
            if email in USERS:  # GoTrue returns an obfuscated fake user for existing emails
                return self.reply(200, {**user_obj(email), "identities": []})
            USERS[email] = {"password": b["password"], "confirmed": AUTO_CONFIRM}
            return self.reply(200, session_for(email) if AUTO_CONFIRM else user_obj(email))
        if u.path == "/auth/v1/recover":
            return self.reply(200, {})
        if u.path == "/auth/v1/logout":
            return self.reply(204)
        self.err(404, "not_found", "nope")


if __name__ == "__main__":
    ThreadingHTTPServer(("127.0.0.1", 54321), H).serve_forever()
