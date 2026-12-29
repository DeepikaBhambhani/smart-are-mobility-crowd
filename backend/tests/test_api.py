import pytest
from fastapi.testclient import TestClient

from backend import berget
from backend.main import app
from backend.peakpilot import live, scenario

client = TestClient(app)


@pytest.fixture(autouse=True)
def signed_in(tmp_path, monkeypatch):
    monkeypatch.setenv("AUTH_DB_PATH", str(tmp_path / "auth.sqlite3"))
    monkeypatch.setenv("AUTH_COOKIE_SECURE", "false")
    monkeypatch.setenv("AUTH_ALLOW_REGISTRATION", "true")
    client.cookies.clear()
    r = client.post(
        "/api/auth/register", json={"username": "test-user", "password": "fictitious-test-passphrase"}
    )
    assert r.status_code == 201, r.text
    yield
    client.cookies.clear()


def test_health(monkeypatch):
    monkeypatch.setenv("AI_MODE", "demo")
    assert client.get("/health").json()["mode"] == "demo"


def test_pages_open_without_login():
    client.cookies.clear()
    config = client.get("/api/config").json()
    assert config["zones"][0]["en"] == "Åre station area"
    assert config["peak_hours"] == ["10:00", "15:00"]
    calm = client.get("/api/scenario", params={"date": "2027-03-16", "gust": 5}).json()
    storm = client.get("/api/scenario", params={"date": "2027-03-16", "gust": 30}).json()
    assert storm["all"]["lifts_open"] < calm["all"]["lifts_open"]
    assert client.get("/api/scenario", params={"date": "2027-07-01"}).status_code == 400


def test_live_reports_unreachable_source(monkeypatch):
    def fail(refresh):
        raise OSError("private detail")

    monkeypatch.setattr(live, "live_state", fail)
    r = client.get("/api/live")
    assert r.status_code == 502 and "private" not in r.text


def test_week_shows_wind_and_never_guesses_a_missing_forecast(monkeypatch):
    today = scenario.date(2027, 3, 15)
    monkeypatch.setattr(scenario, "stockholm_naive", lambda: scenario.datetime(2027, 3, 15, 8))
    monkeypatch.setattr(
        scenario.smhi, "forecast", lambda: {"days": [{"date": "2027-03-16", "summit_gust_ms": 30}]}
    )
    days = client.get("/api/week").json()["days"]
    assert [d["date"] for d in days] == [(today + scenario.timedelta(days=i)).isoformat() for i in range(7)]
    calm, storm = days[0], days[1]
    assert calm["special"] is None and days[6]["special"] is None
    assert calm["summit_gust_ms"] is None and calm["stopped"] == []
    assert "Gondolen" in storm["stopped"] and storm["zones"]["village"] > calm["zones"]["village"]


def test_live_falls_back_to_the_saved_status(monkeypatch):
    def fail():
        raise OSError("SkiStar is down")

    monkeypatch.setattr(live.skistar, "fetch_snapshot", fail)
    monkeypatch.setattr(live, "MIN_REFETCH", live.timedelta(0))
    saved = live.latest_snapshot()
    r = client.get("/api/live", params={"refresh": True}).json()
    assert r["saved"] is True and r["fetched_at"] == saved.fetched_at
    monkeypatch.setattr(live, "latest_snapshot", lambda: None)
    assert client.get("/api/live", params={"refresh": True}).status_code == 502


def test_bilingual_routing(monkeypatch):
    monkeypatch.setenv("AI_MODE", "demo")
    r = client.post("/api/chat", json={"message": "Hur planerar vi besöksflöden?", "language": "sv"})
    assert r.status_code == 200
    assert r.json()["domain"] == "crowd"
    assert r.json()["mode"] == "demo"
    assert "timme" in r.json()["answer"]


def test_explicit_domain(monkeypatch):
    monkeypatch.setenv("AI_MODE", "demo")
    assert (
        client.post("/api/chat", json={"message": "Hello", "domain": "mobility"}).json()["domain"]
        == "mobility"
    )


def test_input_validation():
    for payload in [
        {"message": " "},
        {"message": "x" * 2001},
        {"message": "Hello", "domain": "invalid"},
        {"message": "Hi", "language": "de"},
    ]:
        assert client.post("/api/chat", json=payload).status_code == 422


def test_live_requires_gateway(monkeypatch):
    monkeypatch.setenv("AI_MODE", "berget")
    monkeypatch.setenv("INTERNAL_GATEWAY_TOKEN", "test-not-a-real-secret")
    assert client.post("/api/chat", json={"message": "Hello"}).status_code == 403


def test_missing_live_configuration(monkeypatch):
    monkeypatch.setenv("AI_MODE", "berget")
    monkeypatch.setenv("INTERNAL_GATEWAY_TOKEN", "test-not-a-real-secret")
    monkeypatch.delenv("BERGET_API_KEY", raising=False)
    assert (
        client.post(
            "/api/chat",
            json={"message": "Hello"},
            headers={"x-internal-gateway-token": "test-not-a-real-secret"},
        ).status_code
        == 503
    )


def test_live_mocked(monkeypatch):
    monkeypatch.setenv("AI_MODE", "berget")
    monkeypatch.setenv("INTERNAL_GATEWAY_TOKEN", "test-not-a-real-secret")
    monkeypatch.setattr(berget, "configured", lambda: True)

    async def fake(*args):
        return "Mock provider answer"

    monkeypatch.setattr(berget, "infer", fake)
    r = client.post(
        "/api/chat", json={"message": "Hello"}, headers={"x-internal-gateway-token": "test-not-a-real-secret"}
    )
    assert r.json() == {"mode": "berget", "domain": "mobility", "answer": "Mock provider answer"}


def test_live_failure_sanitized(monkeypatch):
    monkeypatch.setenv("AI_MODE", "berget")
    monkeypatch.setenv("INTERNAL_GATEWAY_TOKEN", "test-not-a-real-secret")
    monkeypatch.setattr(berget, "configured", lambda: True)

    async def fail(*args):
        raise RuntimeError("private upstream error")

    monkeypatch.setattr(berget, "infer", fail)
    r = client.post(
        "/api/chat", json={"message": "Hello"}, headers={"x-internal-gateway-token": "test-not-a-real-secret"}
    )
    assert r.status_code == 502 and "private" not in r.text
