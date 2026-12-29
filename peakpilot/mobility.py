"""Hourly visitor-flow and shuttle-seat scenario model for three zones around Åre.

Ported from the "Smart Åre — Mobility & Crowd" prototype
(github.com/DeepikaBhambhani/smart-are-mobility-crowd, commit b287255) and linked to lift status.
The zone inputs in data/demo.json and the factors below are fictional planning values
from that prototype, not measured Åre data. The thresholds are not crowd-safety or capacity limits.
"""
from __future__ import annotations

import json
from functools import lru_cache

from .demand import DemandAssumptions, lift_capacity
from .lifts.models import AREAS, DATA_DIR, LiftStatus

DATA_PATH = DATA_DIR / "demo.json"

DAY_PCT = {"weekday": 80, "weekend": 100, "holiday": 130}
WEATHER_PCT = {"normal": 100, "snow": 115, "mild": 90}
TRANSIT_SHARE_PCT = 45  # share of visitors assumed to need a transit seat
SEATS_PER_DEPARTURE = 45
PRIORITY_KEYS = {"time": "minutes", "cost": "sek", "carbon": "co2"}
MAX_EVENT_PCT = 100
MAX_EXTRA_DEPARTURES = 10

# ASSUMPTION added in this port (the original has no lift data): lift status in these areas changes
# zone flow. A "slope" zone follows running lift capacity, a "village" zone gains visitors as
# capacity is lost (using DemandAssumptions.village_uplift), and the station area is not linked.
LIFT_AREAS = ("areby", "hogzon")
ZONE_LINK = {"slopes": "slope", "village": "village", "station": None}


@lru_cache(maxsize=1)
def load_data() -> dict:
    return json.loads(DATA_PATH.read_text(encoding="utf-8"))


def _round_half_up(n: int, d: int = 1) -> int:
    return (2 * n + d) // (2 * d)


def rank_routes(priority: str) -> list[dict]:
    """The fictional journey options, best first for the given priority."""
    return sorted(load_data()["routes"], key=lambda r: r[PRIORITY_KEYS[priority]])


def lift_share(lifts: list[LiftStatus]) -> float:
    """Share of the scheduled lift capacity in LIFT_AREAS that is running (1 when none is scheduled)."""
    share = lift_capacity(lifts, LIFT_AREAS)[2]
    return 1.0 if share is None else share


def zone_factor(zone_id: str, share: float, a: DemandAssumptions) -> float:
    """Multiplier on a zone's visitor flow for the given running lift share."""
    link = ZONE_LINK[zone_id]
    if link == "slope":
        return share
    if link == "village":
        return 1 + a.village_uplift * (1 - share)
    return 1.0


def lift_factors(lifts: list[LiftStatus], assumptions: DemandAssumptions | None = None) -> dict:
    """The running lift share and the resulting flow multiplier for every zone."""
    a = assumptions or DemandAssumptions()
    share = lift_share(lifts)
    return {
        "share": share,
        "areas": [AREAS[k] for k in LIFT_AREAS],
        "factors": {z["id"]: zone_factor(z["id"], share, a) for z in load_data()["zones"]},
    }


def plan_zone(zone: dict, day: str, weather: str, event: int, extra: int, lift_factor: float = 1.0) -> dict:
    """Hourly flow, seat demand and seat gap for one zone. With lift_factor 1 this reproduces the
    original planner exactly (same integer arithmetic)."""
    data = load_data()
    seats = zone["seats"] + extra * SEATS_PER_DEPARTURE
    hours = []
    for hour, profile in zip(data["hours"], data["profile"]):
        normal = _round_half_up(
            zone["base"] * profile * DAY_PCT[day] * WEATHER_PCT[weather] * (100 + event), 10**8
        )
        visitors = normal if lift_factor == 1 else int(normal * lift_factor + 0.5)
        demand = (visitors * TRANSIT_SHARE_PCT + 99) // 100
        hours.append({
            "hour": hour,
            "visitors": visitors,
            "normal_visitors": normal,
            "demand": demand,
            "seats": seats,
            "gap": max(0, demand - seats),
            "utilization": _round_half_up(visitors * 100, zone["capacity"]),
        })
    max_gap = max(h["gap"] for h in hours)
    return {
        "zone": zone["id"],
        "name": zone["en"],
        "name_sv": zone["sv"],
        "capacity": zone["capacity"],
        "seats": seats,
        "peak": max(hours, key=lambda h: h["visitors"]),
        "normal_peak_visitors": max(h["normal_visitors"] for h in hours),
        "hours": hours,
        "max_gap": max_gap,
        "extra_needed": (max_gap + SEATS_PER_DEPARTURE - 1) // SEATS_PER_DEPARTURE,
        "crowd_hours": sum(h["visitors"] >= zone["capacity"] for h in hours),
    }


def plan(
    lifts: list[LiftStatus],
    day: str,
    weather: str = "normal",
    event: int = 0,
    extra: int = 0,
    priority: str = "time",
    assumptions: DemandAssumptions | None = None,
) -> dict:
    """Visitor flow and shuttle seats for every zone, for the given lift status."""
    a = assumptions or DemandAssumptions()
    data = load_data()
    share = lift_share(lifts)
    areas = " and ".join(AREAS[k] for k in LIFT_AREAS)
    zones = []
    for zone in data["zones"]:
        link = ZONE_LINK[zone["id"]]
        factor = zone_factor(zone["id"], share, a)
        if link == "slope":
            why = f"Follows lift capacity in {areas}: {share:.0%} is running."
        elif link == "village":
            why = (
                f"Gains visitors as lift capacity in {areas} is lost: {1 - share:.0%} is down."
                if share < 1
                else f"Gains visitors when lift capacity in {areas} is lost: none is down."
            )
        else:
            why = "Not linked to lift status."
        zones.append({
            **plan_zone(zone, day, weather, event, extra, factor),
            "lift_link": why, "link": link, "lift_share": share, "lift_areas": [AREAS[k] for k in LIFT_AREAS],
        })
    return {
        "day": day,
        "weather": weather,
        "event": event,
        "extra": extra,
        "priority": priority,
        "zones": zones,
        "routes": rank_routes(priority),
    }
