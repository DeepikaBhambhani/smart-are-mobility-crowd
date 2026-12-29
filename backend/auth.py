"""Small single-instance authentication service. No plaintext passwords or raw sessions in SQLite."""
import hashlib
import hmac
import os
import secrets
import sqlite3
import time
from contextlib import contextmanager
from pathlib import Path
from typing import Annotated
from fastapi import APIRouter, Depends, HTTPException, Request, Response
from pydantic import BaseModel, Field, SecretStr, field_validator

router = APIRouter(prefix="/api/auth", tags=["authentication"])
SESSION_SECONDS = 8 * 60 * 60
COOKIE = "smart_are_session"
WINDOW = 300
MAX_ATTEMPTS = 15
N, R, P = 2**15, 8, 3
# "visitor" is what self-registration gives. "business" sees the venues linked to the account;
# "municipality" sees everything. The elevated roles are only assigned on the server.
ROLES = ("visitor", "business", "municipality")
# Fictional accounts created by seed_demo_accounts(): username -> (role, venue ids).
DEMO_ACCOUNTS = {
    "demo-municipality": ("municipality", ()),
    "demo-village-restaurant": ("business", ("village",)),
    "demo-mountain-group": ("business", ("summit", "midmountain")),
}

def db_path():
    return Path(os.getenv("AUTH_DB_PATH", str(Path(__file__).resolve().parents[1] / "runtime-data/auth.sqlite3")))

@contextmanager
def db():
    path = db_path()
    path.parent.mkdir(parents=True, mode=0o700, exist_ok=True)
    conn = sqlite3.connect(path, timeout=10)
    try:
        conn.execute("PRAGMA foreign_keys = ON")
        conn.executescript("""
        CREATE TABLE IF NOT EXISTS users (
            id INTEGER PRIMARY KEY, username TEXT UNIQUE NOT NULL,
            password_hash TEXT NOT NULL, created_at INTEGER NOT NULL,
            role TEXT NOT NULL DEFAULT 'visitor'
        );
        CREATE TABLE IF NOT EXISTS user_venues (
            user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
            venue_id TEXT NOT NULL, PRIMARY KEY (user_id, venue_id)
        );
        CREATE TABLE IF NOT EXISTS sessions (
            token_hash TEXT PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
            expires_at INTEGER NOT NULL
        );
        CREATE TABLE IF NOT EXISTS attempts (
            source TEXT NOT NULL, occurred_at INTEGER NOT NULL
        );
        CREATE INDEX IF NOT EXISTS attempts_source_time ON attempts(source, occurred_at);
        CREATE INDEX IF NOT EXISTS sessions_expiry ON sessions(expires_at);
        """)
        # Databases created before roles existed lack the column.
        if "role" not in {row[1] for row in conn.execute("PRAGMA table_info(users)")}:
            conn.execute("ALTER TABLE users ADD COLUMN role TEXT NOT NULL DEFAULT 'visitor'")
        if os.name == "posix": path.chmod(0o600)
        yield conn
        conn.commit()
    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()

def password_hash(password, salt=None):
    salt = salt or secrets.token_bytes(16)
    digest = hashlib.scrypt(password.encode("utf-8"), salt=salt, n=N, r=R, p=P,
                            dklen=32, maxmem=64*1024*1024)
    return f"scrypt${N}${R}${P}${salt.hex()}${digest.hex()}"

def verify_password(password, encoded):
    try:
        _, n, r, p, salt, _ = encoded.split("$")
        if (int(n),int(r),int(p)) != (N,R,P): return False
        return hmac.compare_digest(password_hash(password, bytes.fromhex(salt)), encoded)
    except (ValueError, TypeError):
        return False

def token_hash(token):
    return hashlib.sha256(token.encode()).hexdigest()

def cookie_secure():
    return os.getenv("AUTH_COOKIE_SECURE", "true").lower() != "false"

def enforce_origin(request: Request):
    # JSON-only authentication and exact Origin checks protect browser POSTs.
    origin = request.headers.get("origin")
    allowed = {x.strip() for x in os.getenv("ALLOWED_ORIGINS", "http://localhost:5173,http://localhost:4173,http://localhost:8080").split(",") if x.strip() and x.strip() != "*"}
    if origin and origin not in allowed:
        raise HTTPException(403, "Origin not allowed")
    if request.headers.get("sec-fetch-site") == "cross-site":
        raise HTTPException(403, "Cross-site request blocked")
    if request.method == "POST" and request.url.path != "/api/auth/logout":
        if request.headers.get("content-type","").split(";")[0].strip().lower() != "application/json":
            raise HTTPException(415, "JSON required")

def throttle(request: Request):
    # Basic per-peer cap. Put a trusted gateway with per-user/IP limits in front for production.
    source = request.client.host if request.client else "unknown"
    now = int(time.time())
    with db() as c:
        c.execute("BEGIN IMMEDIATE")
        c.execute("DELETE FROM attempts WHERE occurred_at < ?", (now - WINDOW,))
        count = c.execute("SELECT COUNT(*) FROM attempts WHERE source=?", (source,)).fetchone()[0]
        if count >= MAX_ATTEMPTS:
            raise HTTPException(429, "Too many attempts. Try again later.", headers={"Retry-After": str(WINDOW)})
        c.execute("INSERT INTO attempts VALUES (?,?)", (source, now))

class Credentials(BaseModel):
    username: str = Field(min_length=3, max_length=40, pattern=r"^[a-zA-Z0-9_.-]+$")
    password: SecretStr = Field(min_length=1, max_length=128)
    @field_validator("username")
    @classmethod
    def normalize(cls, value):
        return value.lower()

def identity(c, user_id, username, role):
    venues = [v[0] for v in c.execute("SELECT venue_id FROM user_venues WHERE user_id=? ORDER BY venue_id", (user_id,))]
    return {"id": user_id, "username": username, "role": role, "venues": venues}

def require_user(request: Request):
    token = request.cookies.get(COOKIE, "")
    if not token or len(token) > 128:
        raise HTTPException(401, "Please sign in")
    with db() as c:
        row = c.execute("""SELECT users.id, users.username, users.role FROM sessions JOIN users ON sessions.user_id=users.id
            WHERE token_hash=? AND expires_at>?""", (token_hash(token), int(time.time()))).fetchone()
        if not row:
            raise HTTPException(401, "Please sign in")
        return identity(c, *row)

User = Annotated[dict, Depends(require_user)]

def require_role(*roles):
    """Dependency: the signed-in user, refused with 403 unless their role is one of `roles`."""
    def check(user: User):
        if user["role"] not in roles:
            raise HTTPException(403, "Your account does not have access to this")
        return user
    return check

def set_role(username, role, venues=()):
    """Give an existing account a role and replace its venue links. Server-side only."""
    if role not in ROLES:
        raise ValueError(f"role must be one of: {', '.join(ROLES)}")
    with db() as c:
        row = c.execute("SELECT id FROM users WHERE username=?", (username.lower(),)).fetchone()
        if not row:
            raise LookupError(f"No account named {username}")
        c.execute("UPDATE users SET role=? WHERE id=?", (role, row[0]))
        c.execute("DELETE FROM user_venues WHERE user_id=?", (row[0],))
        c.executemany("INSERT INTO user_venues VALUES (?,?)", [(row[0], v) for v in dict.fromkeys(venues)])

def seed_demo_accounts():
    """Create the fictional business and municipality accounts when SEED_DEMO_ACCOUNTS=true.
    Accounts that already exist are left exactly as they are. Returns the usernames created."""
    if os.getenv("SEED_DEMO_ACCOUNTS", "false").lower() != "true":
        return []
    password = os.getenv("DEMO_ACCOUNT_PASSWORD", "")
    if len(password) < 12:
        raise RuntimeError("SEED_DEMO_ACCOUNTS needs DEMO_ACCOUNT_PASSWORD of at least 12 characters")
    created = []
    for username, (role, venues) in DEMO_ACCOUNTS.items():
        try:
            with db() as c:
                c.execute("INSERT INTO users (username,password_hash,created_at) VALUES (?,?,?)",
                          (username, password_hash(password), int(time.time())))
        except sqlite3.IntegrityError:
            continue
        set_role(username, role, venues)
        created.append(username)
    return created

def create_session(response, request, user_id):
    token = secrets.token_urlsafe(32)
    now = int(time.time())
    with db() as c:
        c.execute("DELETE FROM sessions WHERE expires_at<=?", (now,))
        old = request.cookies.get(COOKIE)
        if old: c.execute("DELETE FROM sessions WHERE token_hash=?", (token_hash(old),))
        c.execute("INSERT INTO sessions VALUES (?,?,?)", (token_hash(token), user_id, now+SESSION_SECONDS))
    response.set_cookie(COOKIE, token, max_age=SESSION_SECONDS, httponly=True, secure=cookie_secure(),
                        samesite="strict", path="/")
    response.headers["Cache-Control"] = "no-store"

@router.post("/register", status_code=201)
def register(body: Credentials, request: Request, response: Response):
    enforce_origin(request)
    if os.getenv("AUTH_ALLOW_REGISTRATION", "true").lower() != "true":
        raise HTTPException(403, "Registration is disabled")
    throttle(request)
    password = body.password.get_secret_value()
    if len(password) < 12:
        raise HTTPException(422, "Password must contain at least 12 characters")
    encoded = password_hash(password)
    try:
        with db() as c:
            user_id = c.execute("INSERT INTO users (username,password_hash,created_at) VALUES (?,?,?)",
                                (body.username, encoded, int(time.time()))).lastrowid
    except sqlite3.IntegrityError:
        raise HTTPException(409, "Unable to register this username") from None
    create_session(response, request, user_id)
    return {"id": user_id, "username": body.username, "role": "visitor", "venues": []}

@router.post("/login")
def login(body: Credentials, request: Request, response: Response):
    enforce_origin(request)
    throttle(request)
    with db() as c:
        row = c.execute("SELECT id,username,password_hash,role FROM users WHERE username=?", (body.username,)).fetchone()
    # Perform the expensive hash for unknown accounts too.
    encoded = row[2] if row else f"scrypt${N}${R}${P}${'00'*16}${'00'*32}"
    if not verify_password(body.password.get_secret_value(), encoded) or not row:
        raise HTTPException(401,"Invalid username or password")
    create_session(response, request, row[0])
    with db() as c:
        return identity(c, row[0], row[1], row[3])

@router.get("/me")
def me(user: User, response: Response):
    response.headers["Cache-Control"]="no-store"
    return user

@router.post("/logout")
def logout(request: Request, response: Response):
    enforce_origin(request)
    token = request.cookies.get(COOKIE)
    if token:
        with db() as c: c.execute("DELETE FROM sessions WHERE token_hash=?", (token_hash(token),))
    response.delete_cookie(COOKIE, path="/", httponly=True, secure=cookie_secure(), samesite="strict")
    response.headers["Cache-Control"]="no-store"
    return {"status":"signed_out"}
