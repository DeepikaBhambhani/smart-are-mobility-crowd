"""Hourly visitor flow for three zones around Åre, linked to lift status.

The zone inputs in data/demo.json and the factors below are made up for the demo, not measured.
"""

from __future__ import annotations

import json
from functools import lru_cache

from .demand import DemandAssumptions, lift_capacity
from .lifts.models import DATA_DIR, LiftStatus

DATA_PATH = DATA_DIR / "demo.json"

WEATHER_PCT = {"normal": 100, "snow": 115, "mild": 90}
MAX_EVENT_PCT = 100

# ASSUMPTION: lift status in these areas changes zone flow. A "slope" zone follows running lift
# capacity, a "village" zone gains visitors as capacity is lost (using
# DemandAssumptions.village_uplift), and the station area is not linked.
LIFT_AREAS = ("areby", "hogzon")
ZONE_LINK = {"slopes": "slope", "village": "village", "station": None}


@lru_cache(maxsize=1)
def load_data() -> dict:
    return json.loads(DATA_PATH.read_text(encoding="utf-8"))


def _round_half_up(n: int, d: int = 1) -> int:
    return (2 * n + d) // (2 * d)


def plan_zone(zone: dict, level: int, weather: str, event: int, lift_factor: float = 1.0) -> dict:
    """Hourly flow for one zone. `level` is how busy the day is, where 100 is a normal weekend day.
    A lift_factor of 1 means no lift effect."""
    data = load_data()
    hours = []
    for hour, profile in zip(data["hours"], data["profile"], strict=True):
        normal = _round_half_up(zone["base"] * profile * level * WEATHER_PCT[weather] * (100 + event), 10**8)
        visitors = normal if lift_factor == 1 else int(normal * lift_factor + 0.5)
        hours.append(
            {
                "hour": hour,
                "visitors": visitors,
                "normal_visitors": normal,
                # 100 is the busiest hour of a normal weekend day.
                "index": _round_half_up(visitors * 100, zone["base"]),
                "normal_index": profile,
            }
        )
    return {
        "zone": zone["id"],
        "peak": max(hours, key=lambda h: h["visitors"]),
        "normal_peak_visitors": max(h["normal_visitors"] for h in hours),
        "hours": hours,
    }


def plan(
    lifts: list[LiftStatus],
    levels: dict[str, int],
    weather: str = "normal",
    event: int = 0,
    assumptions: DemandAssumptions | None = None,
) -> dict:
    """Visitor flow for every zone, for the given lift status and day level per zone."""
    a = assumptions or DemandAssumptions()
    share = lift_capacity(lifts, LIFT_AREAS)[2]
    share = 1.0 if share is None else share
    factors = {"slope": share, "village": 1 + a.village_uplift * (1 - share), None: 1.0}
    return {
        "weather": weather,
        "event": event,
        "capacity_running": share,
        "zones": [
            plan_zone(zone, levels[zone["id"]], weather, event, factors[ZONE_LINK[zone["id"]]])
            for zone in load_data()["zones"]
        ],
    }
