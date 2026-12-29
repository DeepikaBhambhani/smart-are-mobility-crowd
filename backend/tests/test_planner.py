from fastapi.testclient import TestClient
from backend.main import app
from backend.planner import Scenario, plan
import pytest

def test_baseline():
    r=plan(Scenario())
    assert len(r["hours"])==10
    assert (r["peak"]["visitors"],r["peak"]["demand"],r["peak"]["seats"])==(480,216,225)
    assert r["crowd_hours"]==2 and r["max_gap"]==0

def test_hourly_gap_and_extra():
    a=plan(Scenario(event=100,extra=0))
    b=plan(Scenario(event=100,extra=3))
    assert a["max_gap"]>b["max_gap"] and a["extra_needed"]==4

def test_rank():
    assert plan(Scenario(priority="time"))["routes"][0]["id"]=="taxi"
    assert plan(Scenario(priority="carbon"))["routes"][0]["id"]=="walk"

def test_api(tmp_path,monkeypatch):
    monkeypatch.setenv("AUTH_DB_PATH",str(tmp_path/"auth.sqlite3"))
    monkeypatch.setenv("AUTH_COOKIE_SECURE","false")
    monkeypatch.setenv("AUTH_ALLOW_REGISTRATION","true")
    c=TestClient(app)
    endpoint="/api/mobility-crowd/plan"
    assert c.post(endpoint,json={}).status_code==401
    assert c.post("/api/auth/register",json={"username":"fictional-user","password":"fictional-test-passphrase"}).status_code==201
    assert c.post(endpoint,json={}).json()==plan(Scenario())
    for bad in [{"zone":"invalid"},{"extra":11},{"event":-1},{"event":2.5},{"priority":"foo"}]:
        assert c.post(endpoint,json=bad).status_code==422
    assert c.post(endpoint,json={"zone":"slopes","weather":"snow","day":"holiday"}).json()==plan(Scenario(zone="slopes",weather="snow",day="holiday"))
