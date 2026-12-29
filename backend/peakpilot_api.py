"""Authenticated PeakPilot endpoints: lift-status scenarios, lunch demand and zone visitor flow.

A business account gets the forecast for the venues linked to it and the visitor-flow zones those
venues sit in. The municipality gets every venue and zone. Visitors have no access.
"""
import datetime as dt
from typing import Annotated, Literal
from fastapi import APIRouter, Depends, HTTPException, Request
from pydantic import BaseModel, Field
from peakpilot import scenario as engine, demand
from . import auth

router = APIRouter(prefix="/api/peakpilot", tags=["peakpilot"])
Planner = Annotated[dict, Depends(auth.require_role("business", "municipality"))]

class ScenarioRequest(BaseModel):
    date: dt.date
    gust: float = Field(default=0, ge=0, le=engine.MAX_GUST_MS)
    closed: list[Annotated[str, Field(max_length=20)]] = Field(default_factory=list, max_length=100)
    weather: Literal["normal","snow","mild"] = "normal"
    event: int = Field(default=0, ge=0, le=100, strict=True)
    extra: int = Field(default=0, ge=0, le=10, strict=True)
    priority: Literal["time","cost","carbon"] = "time"
    assumptions: dict[str, float] = Field(default_factory=dict)

class LiveRequest(BaseModel):
    refresh: bool = False

def visible_venues(user):
    """The venues this account may see: all of them for the municipality, the linked ones otherwise."""
    if user["role"] == "municipality":
        return list(demand.VENUES)
    return [v for v in demand.VENUES if v.venue_id in user["venues"]]

def scope(result, user):
    """Cut a full scenario down to what the account may see."""
    venues = visible_venues(user)
    out = {**result, "scope": {"role": user["role"], "venues": [v.venue_id for v in venues]}}
    if user["role"] == "municipality":
        return out
    ids = {v.venue_id for v in venues}
    zones = {v.zone for v in venues}
    rows = [r for r in result["venues"] if r["venue_id"] in ids]
    out["venues"] = rows
    out["totals"] = demand.totals(rows)
    out["mobility"] = {**result["mobility"], "zones": [z for z in result["mobility"]["zones"] if z["zone"] in zones]}
    return out

@router.get("/config")
def config(user: Planner):
    return {
        **engine.config(),
        "role": user["role"],
        "venues": [
            {"venue_id": v.venue_id, "name": v.name, "name_sv": v.name_sv or v.name, "kind": v.kind,
             "location": v.location, "zone": v.zone}
            for v in visible_venues(user)
        ],
    }

@router.post("/scenario")
def scenario(body: ScenarioRequest, request: Request, user: Planner):
    auth.enforce_origin(request)
    try:
        result = engine.build_scenario(
            body.date, body.gust, tuple(body.closed), engine.parse_assumptions(body.assumptions),
            body.weather, body.event, body.extra, body.priority,
        )
    except ValueError as error:
        raise HTTPException(422, str(error)) from None
    return scope(result, user)

@router.post("/live")
def live(body: LiveRequest, request: Request, user: Planner):
    """Controls matching the latest Skistar snapshot. Only the municipality may trigger a new fetch."""
    auth.enforce_origin(request)
    if body.refresh and user["role"] != "municipality":
        raise HTTPException(403, "Only the municipality account can fetch a new status")
    try:
        return engine.live_state(body.refresh)
    except OSError:
        raise HTTPException(502, "Could not read or store Skistar's lift status") from None
