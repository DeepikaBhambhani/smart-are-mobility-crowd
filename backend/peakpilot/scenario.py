"""Turns a date, wind and closed lifts into the numbers every page shows."""

from __future__ import annotations

from dataclasses import fields, replace
from datetime import date, datetime, time, timedelta

from . import demand, live, mobility, smhi
from .clock import stockholm_naive
from .lifts import rules
from .lifts.models import AREAS, Status, area_availability, lift_catalog

LUNCH = time(12, 0)
# Calendar day kind (demand.day_profile) -> day type of the visitor-flow model.
DAY_TYPES = {"weekday": "weekday", "weekend": "weekend", "peak": "holiday"}
MAX_GUST_MS = 50.0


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
    if not rules.SEASON_START <= day <= rules.SEASON_END:
        raise ValueError(f"Date must be within the winter season {rules.SEASON_START} to {rules.SEASON_END}")
    snapshot = rules.simulate(list(lift_catalog()), datetime.combine(day, LUNCH), gust_ms, tuple(closed))
    availability = area_availability(snapshot.lifts)
    areas = [
        {
            "key": key,
            "name": name,
            **availability[key],
            "lifts": [
                {
                    "lift_id": s.lift_id,
                    "code": s.code,
                    "name": s.name,
                    "lift_type": s.lift_type,
                    "status": s.status.value,
                    "reason": s.reason.value,
                }
                for s in snapshot.lifts
                if s.area == key
            ],
        }
        for key, name in AREAS.items()
    ]
    # The same weather and event effect as the hourly visitor numbers.
    visitors = mobility.WEATHER_PCT[weather] * (100 + event) / 10_000
    forecast = demand.predict(snapshot.lifts, day, assumptions, visitors=visitors)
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


def _choice(query: dict[str, str], name: str, options, default: str) -> str:
    value = query.get(name, default)
    if value not in options:
        raise ValueError(f"{name} must be one of: {', '.join(options)}")
    return value


def _whole(query: dict[str, str], name: str, high: int) -> int:
    try:
        value = int(query.get(name, "0"))
    except ValueError:
        raise ValueError(f"{name} must be a whole number") from None
    if not 0 <= value <= high:
        raise ValueError(f"{name} must be between 0 and {high}")
    return value


def scenario_from_query(query: dict[str, str]) -> dict:
    try:
        day = date.fromisoformat(query.get("date", ""))
    except ValueError:
        raise ValueError("date must be given as YYYY-MM-DD") from None
    try:
        gust = float(query.get("gust", "0"))
    except ValueError:
        raise ValueError("gust must be a number") from None
    if not 0 <= gust <= MAX_GUST_MS:
        raise ValueError(f"gust must be between 0 and {MAX_GUST_MS:g} m/s")
    closed = tuple(x for x in query.get("closed", "").split(",") if x)
    return build_scenario(
        day,
        gust,
        closed,
        parse_assumptions(query),
        weather=_choice(query, "weather", mobility.WEATHER_PCT, "normal"),
        event=_whole(query, "event", mobility.MAX_EVENT_PCT),
        extra=_whole(query, "extra", mobility.MAX_EXTRA_DEPARTURES),
        priority=_choice(query, "priority", mobility.PRIORITY_KEYS, "time"),
    )


def config() -> dict:
    tomorrow = stockholm_naive().date() + timedelta(days=1)
    return {
        "today": stockholm_naive().date().isoformat(),
        "season": {"start": rules.SEASON_START.isoformat(), "end": rules.SEASON_END.isoformat()},
        "high_zone_start": rules.HIGH_ZONE_START.isoformat(),
        "default_date": min(max(tomorrow, rules.SEASON_START), rules.SEASON_END).isoformat(),
        "assumptions": [
            {"name": f.name, "value": f.default, **f.metadata} for f in fields(demand.DemandAssumptions)
        ],
        "wind_stop_ms": rules.WindLimits().wind_stop_ms,
        "zones": [{k: z[k] for k in ("id", "en", "sv")} for z in mobility.load_data()["zones"]],
    }


def week() -> dict:
    """How busy the next seven days look, today included, with the lifts the wind may stop.
    Uses Skistar's saved status for today when there is one."""
    today = stockholm_naive().date()
    try:
        winds = {d["date"]: d["summit_gust_ms"] for d in smhi.forecast()["days"]}
    except OSError:
        winds = {}
    status = live.saved_today(today)
    days = []
    for offset in range(7):
        day = today + timedelta(days=offset)
        if not rules.SEASON_START <= day <= rules.SEASON_END:
            continue
        real = status if offset == 0 else None
        gust = real["gust_ms"] if real else winds.get(day.isoformat())
        result = build_scenario(day, gust or 0, tuple(real["closed"]) if real else ())
        days.append(
            {
                "date": day.isoformat(),
                "live": bool(real),
                "summit_gust_ms": real["observed_gust_ms"] if real else gust,
                "stopped": [
                    x["name"]
                    for a in result["areas"]
                    for x in a["lifts"]
                    if x["status"] != Status.OPEN.value and x["reason"] in ("wind", "other")
                ],
                "zones": {
                    z["zone"]: max(h["index"] for h in z["hours"]) for z in result["mobility"]["zones"]
                },
            }
        )
    return {"days": days}
