import pytest
from fastapi.testclient import TestClient

from backend.main import app
from backend.peakpilot import smhi


def step(time, gust, temperature=-5.0):
    return {"time": time, "data": {"wind_speed_of_gust": gust, "air_temperature": temperature}}


RAW = {
    "referenceTime": "2026-12-29T14:30:00Z",
    "timeSeries": [
        step("2026-12-30T03:00:00Z", 30.0),  # 04:00 in Åre, before the lifts open
        step("2026-12-30T08:00:00Z", 6.0, -8.2),  # 09:00
        step("2026-12-30T15:00:00Z", 10.0, -3.1),  # 16:00
        step("2026-12-30T16:00:00Z", 25.0),  # 17:00, after they close
        step("2026-12-31T12:00:00Z", 2.0),
    ],
}


@pytest.fixture(autouse=True)
def empty_cache(monkeypatch):
    monkeypatch.setattr(smhi, "_cached", None)


def test_uses_the_strongest_gust_during_lift_hours():
    first, second = smhi.daily(RAW)["days"]
    assert first == {"date": "2026-12-30", "gust_ms": 10, "summit_gust_ms": 18, "low_c": -8, "high_c": -3}
    assert (second["date"], second["summit_gust_ms"]) == ("2026-12-31", 4)


def test_fetches_once_an_hour(monkeypatch):
    calls = []
    monkeypatch.setattr(smhi, "_fetch", lambda: calls.append(1) or RAW)
    client = TestClient(app)
    assert client.get("/api/forecast").json() == client.get("/api/forecast").json()
    assert len(calls) == 1


@pytest.mark.parametrize("answer", [{}, {"referenceTime": "x", "timeSeries": [{"time": "bad"}]}])
def test_reports_an_unreadable_answer(monkeypatch, answer):
    monkeypatch.setattr(smhi, "_fetch", lambda: answer)
    assert TestClient(app).get("/api/forecast").status_code == 502
