import sqlite3
import pytest
from fastapi.testclient import TestClient
from backend.main import app
from backend import auth, peakpilot_api
from backend.planner import Scenario, plan
from peakpilot import scenario as engine, demand

PASSWORD = "fictitious-demo-accounts-password"
STORM = {"date": "2027-03-16", "gust": 30}

@pytest.fixture
def client(tmp_path, monkeypatch):
    monkeypatch.setenv("AUTH_DB_PATH", str(tmp_path / "accounts.sqlite3"))
    monkeypatch.setenv("AUTH_COOKIE_SECURE", "false")
    monkeypatch.setenv("AUTH_ALLOW_REGISTRATION", "true")
    monkeypatch.setenv("SEED_DEMO_ACCOUNTS", "true")
    monkeypatch.setenv("DEMO_ACCOUNT_PASSWORD", PASSWORD)
    assert auth.seed_demo_accounts() == list(auth.DEMO_ACCOUNTS)
    return TestClient(app)

def sign_in(client, username):
    client.cookies.clear()
    r = client.post("/api/auth/login", json={"username": username, "password": PASSWORD})
    assert r.status_code == 200, r.text
    return r.json()

def test_registration_gives_visitor_without_peakpilot_access(client):
    r = client.post("/api/auth/register", json={"username": "a-visitor", "password": PASSWORD})
    assert r.json()["role"] == "visitor" and r.json()["venues"] == []
    assert client.get("/api/auth/me").json() == r.json()
    assert client.get("/api/peakpilot/config").status_code == 403
    assert client.post("/api/peakpilot/scenario", json=STORM).status_code == 403
    assert client.post("/api/peakpilot/live", json={}).status_code == 403
    # The role cannot be chosen by the client.
    r = client.post("/api/auth/register", json={"username": "sneaky", "password": PASSWORD, "role": "municipality"})
    assert r.json()["role"] == "visitor"

def test_signed_out_is_refused(client):
    assert client.get("/api/peakpilot/config").status_code == 401
    assert client.post("/api/peakpilot/scenario", json=STORM).status_code == 401

def test_municipality_sees_everything(client):
    assert sign_in(client, "demo-municipality") == {
        "id": 1, "username": "demo-municipality", "role": "municipality", "venues": []}
    r = client.post("/api/peakpilot/scenario", json=STORM)
    assert r.status_code == 200, r.text
    body = r.json()
    assert [v["venue_id"] for v in body["venues"]] == [v.venue_id for v in demand.VENUES]
    assert {z["zone"] for z in body["mobility"]["zones"]} == {"station", "village", "slopes"}
    full = engine.build_scenario(engine.date(2027, 3, 16), 30)
    assert body["totals"] == full["totals"] and body["venues"] == full["venues"]
    assert len(client.get("/api/peakpilot/config").json()["venues"]) == len(demand.VENUES)

def test_business_sees_only_its_venues_and_zones(client):
    assert sign_in(client, "demo-village-restaurant")["venues"] == ["village"]
    body = client.post("/api/peakpilot/scenario", json=STORM).json()
    assert [v["venue_id"] for v in body["venues"]] == ["village"]
    assert [z["zone"] for z in body["mobility"]["zones"]] == ["village"]
    assert body["totals"]["predicted_covers"] == body["venues"][0]["predicted_covers"]
    assert body["scope"] == {"role": "business", "venues": ["village"]}
    assert [v["venue_id"] for v in client.get("/api/peakpilot/config").json()["venues"]] == ["village"]

    sign_in(client, "demo-mountain-group")
    body = client.post("/api/peakpilot/scenario", json=STORM).json()
    assert [v["venue_id"] for v in body["venues"]] == ["summit", "midmountain"]
    assert [z["zone"] for z in body["mobility"]["zones"]] == ["slopes"]

def test_scenario_validation(client):
    sign_in(client, "demo-municipality")
    for bad in [{}, {"date": "2027-03-16", "gust": 51}, {"date": "2027-03-16", "weather": "hot"},
                {"date": "2027-03-16", "event": 2.5}, {"date": "2027-03-16", "assumptions": {"village_uplift": 9}},
                {"date": "2027-08-01"}]:
        assert client.post("/api/peakpilot/scenario", json=bad).status_code == 422, bad
    r = client.post("/api/peakpilot/scenario", json={**STORM, "assumptions": {"village_uplift": 0}})
    assert r.json()["venues"][2]["change_pct"] == 0

def test_live_status_and_refresh_permission(client, monkeypatch):
    calls = []
    monkeypatch.setattr(engine, "live_state", lambda refresh=False: calls.append(refresh) or {"closed": []})
    sign_in(client, "demo-village-restaurant")
    assert client.post("/api/peakpilot/live", json={}).json() == {"closed": []}
    assert client.post("/api/peakpilot/live", json={"refresh": True}).status_code == 403
    sign_in(client, "demo-municipality")
    assert client.post("/api/peakpilot/live", json={"refresh": True}).status_code == 200
    assert calls == [False, True]
    def unreachable(refresh=False): raise OSError("private network detail")
    monkeypatch.setattr(engine, "live_state", unreachable)
    r = client.post("/api/peakpilot/live", json={})
    assert r.status_code == 502 and "private" not in r.text

def test_seeding_is_opt_in_and_leaves_existing_accounts_alone(client, monkeypatch):
    assert auth.seed_demo_accounts() == []  # all exist already
    auth.set_role("demo-municipality", "visitor")
    assert auth.seed_demo_accounts() == []
    assert sign_in(client, "demo-municipality")["role"] == "visitor"
    monkeypatch.setenv("DEMO_ACCOUNT_PASSWORD", "short")
    with pytest.raises(RuntimeError):
        auth.seed_demo_accounts()
    monkeypatch.setenv("SEED_DEMO_ACCOUNTS", "false")
    assert auth.seed_demo_accounts() == []
    with pytest.raises(ValueError):
        auth.set_role("demo-municipality", "admin")
    with pytest.raises(LookupError):
        auth.set_role("nobody", "business")

def test_database_from_before_roles_is_upgraded(tmp_path, monkeypatch):
    path = tmp_path / "old.sqlite3"
    conn = sqlite3.connect(path)
    conn.execute("CREATE TABLE users (id INTEGER PRIMARY KEY, username TEXT UNIQUE NOT NULL, password_hash TEXT NOT NULL, created_at INTEGER NOT NULL)")
    conn.execute("INSERT INTO users (username,password_hash,created_at) VALUES ('olduser',?,0)", (auth.password_hash(PASSWORD),))
    conn.commit(); conn.close()
    monkeypatch.setenv("AUTH_DB_PATH", str(path))
    monkeypatch.setenv("AUTH_COOKIE_SECURE", "false")
    c = TestClient(app)
    r = c.post("/api/auth/login", json={"username": "olduser", "password": PASSWORD})
    assert r.status_code == 200 and r.json()["role"] == "visitor"

def test_zone_planner_shares_the_peakpilot_calculation():
    # With no lift disruption the PeakPilot zone flow equals the visitor planner, hour by hour.
    calm = engine.build_scenario(engine.date(2027, 3, 16), 0, weather="snow", event=20, extra=1)
    for zone in calm["mobility"]["zones"]:
        mine = plan(Scenario(zone=zone["zone"], day="weekday", weather="snow", event=20, extra=1))
        assert mine["hours"] == zone["hours"] and mine["max_gap"] == zone["max_gap"]

def test_visitor_planner_can_apply_the_latest_lift_status(client, monkeypatch):
    assert client.post("/api/auth/register", json={"username": "a-visitor", "password": PASSWORD}).status_code == 201
    effect = {"fetched_at": "2027-03-16T09:00:00+01:00", "date": "2027-03-16", "share": 0.5,
              "areas": ["Åre By", "Högzon"], "factors": {"station": 1.0, "village": 1.375, "slopes": 0.5}}
    monkeypatch.setattr(engine, "today_lift_effect", lambda: effect)
    normal = client.post("/api/mobility-crowd/plan", json={"zone": "slopes"}).json()
    today = client.post("/api/mobility-crowd/plan", json={"zone": "slopes", "lifts": "today"}).json()
    assert (normal["lifts"], normal["lift_factor"], today["lifts"], today["lift_factor"]) == ("normal", 1.0, "today", 0.5)
    assert today["peak"]["visitors"] == int(normal["peak"]["visitors"] * 0.5 + 0.5)
    assert today["normal_peak_visitors"] == normal["peak"]["visitors"]
    assert client.get("/api/mobility-crowd/lift-effect").json() == effect
    assert client.post("/api/mobility-crowd/plan", json={"lifts": "storm"}).status_code == 422
    def unreachable(): raise OSError("private network detail")
    monkeypatch.setattr(engine, "today_lift_effect", unreachable)
    assert client.post("/api/mobility-crowd/plan", json={"lifts": "today"}).status_code == 502
    assert client.post("/api/mobility-crowd/plan", json={}).status_code == 200
    r = client.get("/api/mobility-crowd/lift-effect")
    assert r.status_code == 502 and "private" not in r.text
    client.cookies.clear()
    assert client.get("/api/mobility-crowd/lift-effect").status_code == 401
