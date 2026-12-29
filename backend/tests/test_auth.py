import time

import pytest
from fastapi.testclient import TestClient

from backend import auth
from backend.main import app

PASSWORD = "fictitious-unique-test-password"


@pytest.fixture
def client(tmp_path, monkeypatch):
    monkeypatch.setenv("AUTH_DB_PATH", str(tmp_path / "accounts.sqlite3"))
    monkeypatch.setenv("AUTH_COOKIE_SECURE", "false")
    monkeypatch.setenv("AUTH_ALLOW_REGISTRATION", "true")
    return TestClient(app)


def register(client, username="DemoUser", password=PASSWORD):
    return client.post("/api/auth/register", json={"username": username, "password": password})


def login(client, username="DemoUser", password=PASSWORD):
    return client.post("/api/auth/login", json={"username": username, "password": password})


def test_protected_endpoints(client):
    assert client.get("/api/auth/me").status_code == 401
    assert client.get("/api/auth/me").status_code == 401
    assert client.post("/api/chat", json={"message": "Hi"}).status_code == 401


def test_persistent_salted_password_and_session(client):
    r = register(client)
    assert r.status_code == 201
    assert r.json()["username"] == "demouser"
    assert "HttpOnly" in r.headers["set-cookie"] and "SameSite=strict" in r.headers["set-cookie"]
    with auth.db() as c:
        user, encoded = c.execute("SELECT username,password_hash FROM users").fetchone()
        (token,) = c.execute("SELECT token_hash FROM sessions").fetchone()
    assert user == "demouser" and encoded.startswith("scrypt$")
    assert PASSWORD not in encoded and auth.verify_password(PASSWORD, encoded)
    assert token == auth.token_hash(client.cookies[auth.COOKIE])
    assert client.get("/api/auth/me").json() == r.json()
    assert client.get("/api/auth/me").status_code == 200
    assert register(client, "otheruser").status_code == 201
    with auth.db() as c:
        assert len({v[0] for v in c.execute("SELECT password_hash FROM users")}) == 2


def test_login_logout_and_session_replay(client):
    assert register(client).status_code == 201
    old = client.cookies[auth.COOKIE]
    assert client.post("/api/auth/logout").status_code == 200
    assert client.get("/api/auth/me", headers={"Cookie": f"{auth.COOKIE}={old}"}).status_code == 401
    assert login(client, password="incorrect password").status_code == 401
    assert login(client, username="DEMOUSER").status_code == 200
    assert client.get("/api/auth/me").status_code == 200


def test_duplicate_and_validation(client):
    assert register(client).status_code == 201
    assert register(client, "DEMOUSEr").status_code == 409
    assert register(client, "another", "short").status_code == 422
    invalid = "sensitive-test" * 20
    r = register(client, "another", invalid)
    assert r.status_code == 422 and invalid not in r.text


def test_expired_session(client):
    assert register(client).status_code == 201
    with auth.db() as c:
        c.execute("UPDATE sessions SET expires_at=?", (int(time.time()) - 1,))
    assert client.get("/api/auth/me").status_code == 401


def test_registration_switch_and_origin(client, monkeypatch):
    monkeypatch.setenv("AUTH_ALLOW_REGISTRATION", "false")
    assert register(client).status_code == 403
    monkeypatch.setenv("AUTH_ALLOW_REGISTRATION", "true")
    assert (
        client.post(
            "/api/auth/register",
            json={"username": "demouser", "password": PASSWORD},
            headers={"Origin": "https://untrusted.example"},
        ).status_code
        == 403
    )


def test_secure_cookie(client, monkeypatch):
    monkeypatch.setenv("AUTH_COOKIE_SECURE", "true")
    r = register(client)
    assert r.status_code == 201 and "Secure" in r.headers["set-cookie"]


def test_rate_limit(client):
    with auth.db() as c:
        c.executemany(
            "INSERT INTO attempts VALUES (?,?)", [("testclient", int(time.time()))] * auth.MAX_ATTEMPTS
        )
    assert login(client).status_code == 429
