"""Request model for the zone planner. The calculation itself is peakpilot.mobility, shared with PeakPilot."""
from typing import Literal
from pydantic import BaseModel, Field
from peakpilot import scenario as engine, mobility

class Scenario(BaseModel):
    zone: Literal["station","village","slopes"] = "station"
    day: Literal["weekday","weekend","holiday"] = "weekend"
    weather: Literal["normal","snow","mild"] = "normal"
    event: int = Field(default=20, ge=0, le=100, strict=True)
    extra: int = Field(default=1, ge=0, le=10, strict=True)
    priority: Literal["time","cost","carbon"] = "time"
    # "today" scales the zone's flow by the latest Skistar lift status (see peakpilot.mobility).
    lifts: Literal["normal","today"] = "normal"

def plan(s: Scenario):
    zone = next(z for z in mobility.load_data()["zones"] if z["id"] == s.zone)
    factor = engine.today_lift_effect()["factors"][s.zone] if s.lifts == "today" else 1.0
    return {**mobility.plan_zone(zone, s.day, s.weather, s.event, s.extra, factor),
            "routes": mobility.rank_routes(s.priority), "lifts": s.lifts, "lift_factor": factor}
