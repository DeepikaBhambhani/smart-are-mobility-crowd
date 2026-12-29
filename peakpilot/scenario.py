"""Scenario assembly: lift status for a date, wind and closures, with the venue plans and zone flows."""
from __future__ import annotations

import threading
from dataclasses import fields, replace
from datetime import date, datetime, time, timedelta, timezone
from functools import lru_cache

from . import demand, mobility
from .lifts import skistar, synthetic
from .lifts.models import (
    AREAS, Lift, Status, area_availability, latest_snapshot, load_catalog, stockholm_naive,
    store_snapshot,
)

LUNCH = time(12, 0)
# Calendar day kind (demand.day_profile) -> day type of the visitor-flow model.
DAY_TYPES = {"weekday": "weekday", "weekend": "weekend", "peak": "holiday"}
MAX_GUST_MS = 50.0
MIN_REFETCH = timedelta(minutes=10)
_fetch_lock = threading.Lock()


@lru_cache(maxsize=1)
def _catalog() -> tuple[Lift, ...]:
    return tuple(load_catalog())


def parse_assumptions(params: dict[str, str]) -> demand.DemandAssumptions:
    values = {}
    for f in fields(demand.DemandAssumptions):
        if f.name not in params:
            continue
        low, high = f.metadata["min"], f.metadata["max"]
        try:
            value = float(params[f.name])
        except ValueError:
            raise ValueError(f"{f.name} must be a number") from None
        if not low <= value <= high:
            raise ValueError(f"{f.name} must be between {low} and {high}")
        values[f.name] = value
    return replace(demand.DemandAssumptions(), **values)


def build_scenario(
    day: date,
    gust_ms: float,
    closed: tuple[str, ...] = (),
    assumptions: demand.DemandAssumptions | None = None,
    weather: str = "normal",
    event: int = 0,
    extra: int = 0,
    priority: str = "time",
) -> dict:
    """Lift status at lunch for a summit gust and forced closures, with the resulting venue plans
    and zone visitor flows. The lunch-time lift status is applied to every hour of the flow model."""
    if not synthetic.SEASON_START <= day <= synthetic.SEASON_END:
        raise ValueError(
            f"Date must be within the winter season {synthetic.SEASON_START} to {synthetic.SEASON_END}"
        )
    snapshot = synthetic.simulate(list(_catalog()), datetime.combine(day, LUNCH), gust_ms, tuple(closed))
    availability = area_availability(snapshot.lifts)
    areas = [
        {
            "key": key,
            "name": name,
            **availability[key],
            "lifts": [
                {
                    "lift_id": s.lift_id, "code": s.code, "name": s.name, "lift_type": s.lift_type,
                    "status": s.status.value, "reason": s.reason.value,
                }
                for s in snapshot.lifts if s.area == key
            ],
        }
        for key, name in AREAS.items()
    ]
    forecast = demand.predict(snapshot.lifts, day, assumptions)
    return {
        "date": day.isoformat(),
        "gust_ms": gust_ms,
        "areas": areas,
        "all": availability["all"],
        **forecast,
        "mobility": mobility.plan(
            snapshot.lifts, DAY_TYPES[forecast["day"]["kind"]], weather, event, extra, priority, assumptions
        ),
    }


def config() -> dict:
    tomorrow = stockholm_naive().date() + timedelta(days=1)
    wind = synthetic.Assumptions()
    return {
        "season": {"start": synthetic.SEASON_START.isoformat(), "end": synthetic.SEASON_END.isoformat()},
        "high_zone_start": synthetic.HIGH_ZONE_START.isoformat(),
        "default_date": min(max(tomorrow, synthetic.SEASON_START), synthetic.SEASON_END).isoformat(),
        "assumptions": [
            {"name": f.name, "value": f.default, **f.metadata} for f in fields(demand.DemandAssumptions)
        ],
        "wind_stop_ms": wind.wind_stop_ms,
        "wind_exposure": {AREAS[k]: v for k, v in wind.exposure.items()},
        "mobility": {
            "day_pct": mobility.DAY_PCT,
            "weather_pct": mobility.WEATHER_PCT,
            "transit_share_pct": mobility.TRANSIT_SHARE_PCT,
            "seats_per_departure": mobility.SEATS_PER_DEPARTURE,
            "max_event_pct": mobility.MAX_EVENT_PCT,
            "max_extra_departures": mobility.MAX_EXTRA_DEPARTURES,
        },
    }


def live_state(refresh: bool = False) -> dict:
    """Controls matching the latest Skistar snapshot; fetches a new one at most every 10 minutes."""
    with _fetch_lock:
        snapshot = latest_snapshot()
        age = (
            datetime.now(timezone.utc) - datetime.fromisoformat(snapshot.fetched_at)
            if snapshot else None
        )
        if snapshot is None or (refresh and age > MIN_REFETCH):
            snapshot = skistar.fetch_snapshot()
            store_snapshot(snapshot)
    day = date.fromisoformat(snapshot.fetched_at[:10])
    by_id = {x.lift_id: x for x in _catalog()}
    closed = [
        s.lift_id for s in snapshot.lifts
        if s.status is not Status.OPEN
        and (s.lift_id not in by_id or synthetic.in_season(by_id[s.lift_id], day))
    ]
    gust = snapshot.weather.get("hogzon", {}).get("top_gust_ms")
    running = {s.lift_id for s in snapshot.lifts if s.status is Status.OPEN}
    wind = synthetic.Assumptions()
    # Lifts the wind estimates would stop at the observed gust although Skistar reports them running.
    conflicts = [
        x.code for x in _catalog()
        if gust is not None and x.lift_id in running
        and synthetic.in_season(x, day) and synthetic.wind_stops(x, gust, wind)
    ]
    return {
        "fetched_at": snapshot.fetched_at,
        "date": day.isoformat(),
        "observed_gust_ms": gust,
        "gust_ms": 0 if gust is None or conflicts else gust,
        "wind_conflicts": conflicts,
        "closed": closed,
        "summary": snapshot.summary,
        "notices": snapshot.notices,
    }


def today_lift_effect() -> dict:
    """Zone flow multipliers implied by the latest Skistar snapshot, at lunch on its date."""
    state = live_state()
    day = date.fromisoformat(state["date"])
    snapshot = synthetic.simulate(
        list(_catalog()), datetime.combine(day, LUNCH), state["gust_ms"], tuple(state["closed"])
    )
    return {"fetched_at": state["fetched_at"], "date": state["date"], **mobility.lift_factors(snapshot.lifts)}
