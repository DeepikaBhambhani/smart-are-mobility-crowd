"""Makes up a season of lift status, for trying out forecasts before operators share real history."""

from __future__ import annotations

import csv
import random
from dataclasses import dataclass, field
from datetime import date, datetime, time, timedelta
from pathlib import Path

from . import rules
from .models import AREAS, Lift, area_availability

FIRST_STEP, LAST_STEP = time(8, 0), time(21, 30)


@dataclass(frozen=True)
class Climate:
    """Unverified estimates. None of these numbers come from SkiStar or any operator."""

    limits: rules.WindLimits = field(default_factory=rules.WindLimits)
    # Summit wind climate (hourly, mean-reverting) used when no weather series is supplied.
    summit_wind_mean_ms: float = 9.0
    summit_wind_sd_ms: float = 4.5
    wind_persistence: float = 0.93
    gust_factor: float = 1.3
    # Technical faults.
    fault_prob_per_lift_day: float = 0.015
    fault_hours: tuple = (1.0, 6.0)


def assumed_summit_wind(start: date, end: date, rng: random.Random, a: Climate) -> dict:
    """Hourly {datetime: (wind_ms, gust_ms)} drawn from the assumed summit wind climate."""
    out = {}
    x = rng.gauss(0, 1)
    when = datetime.combine(start, time(0))
    stop = datetime.combine(end + timedelta(days=1), time(0))
    phi = a.wind_persistence
    while when < stop:
        x = phi * x + (1 - phi * phi) ** 0.5 * rng.gauss(0, 1)
        wind = max(0.0, a.summit_wind_mean_ms + a.summit_wind_sd_ms * x)
        out[when] = (round(wind, 1), round(wind * a.gust_factor + abs(rng.gauss(0, 1)), 1))
        when += timedelta(hours=1)
    return out


def _draw_faults(catalog: list[Lift], day: date, rng: random.Random, a: Climate) -> dict:
    faults = {}
    for lift in catalog:
        if not rules.in_season(lift, day) or rng.random() >= a.fault_prob_per_lift_day:
            continue
        first, last = rules.hours_for(lift, day)[0][0], rules.hours_for(lift, day)[-1][1]
        opening = datetime.combine(day, rules.clock_time(first))
        span = (datetime.combine(day, rules.clock_time(last)) - opening).total_seconds()
        begin = opening + timedelta(seconds=rng.uniform(0, span))
        faults[lift.lift_id] = (begin, begin + timedelta(hours=rng.uniform(*a.fault_hours)))
    return faults


def generate(
    catalog: list[Lift],
    start: date = rules.SEASON_START,
    end: date = rules.SEASON_END,
    seed: int = 7,
    climate: Climate | None = None,
    wind: dict | None = None,
    step_minutes: int = 30,
) -> dict:
    """Simulate lift status from `start` to `end`.

    `wind` may be an hourly {naive local datetime: (wind_ms, gust_ms)} summit series (observed or
    forecast); without it the assumed wind climate is used.
    Returns {"events": status changes per lift, "availability": per-area rows per time step}.
    """
    a = climate or Climate()
    rng = random.Random(seed)
    wind = wind or assumed_summit_wind(start, end, rng, a)
    events, availability = [], []
    previous: dict[str, tuple] = {}
    stopped: set[str] = set()
    day = start
    while day <= end:
        faults = _draw_faults(catalog, day, rng, a)
        when = datetime.combine(day, FIRST_STEP)
        while when.time() <= LAST_STEP and when.date() == day:
            wind_ms, gust_ms = wind[when.replace(minute=0)]
            statuses = []
            for lift in catalog:
                if rules.wind_stops(lift, gust_ms, a.limits, lift.lift_id in stopped):
                    stopped.add(lift.lift_id)
                else:
                    stopped.discard(lift.lift_id)
                begin, finish = faults.get(lift.lift_id, (None, None))
                status = rules.status_at(
                    lift, when, bool(begin and begin <= when < finish), lift.lift_id in stopped
                )
                statuses.append(status)
                state = (status.status, status.reason)
                if previous.get(lift.lift_id) != state:
                    previous[lift.lift_id] = state
                    events.append(
                        {
                            "timestamp": status.timestamp,
                            "lift_id": lift.lift_id,
                            "code": lift.code,
                            "name": lift.name,
                            "area": lift.area,
                            "lift_type": lift.lift_type,
                            "status": status.status.value,
                            "reason": status.reason.value,
                        }
                    )
            for area, row in area_availability(statuses).items():
                if row["lifts_expected"]:
                    reasons = row.pop("not_running_by_reason")
                    availability.append(
                        {
                            "timestamp": statuses[0].timestamp,
                            "area": area,
                            **row,
                            "closed_wind": reasons.get("wind", 0),
                            "closed_technical": reasons.get("technical", 0),
                            "top_wind_ms": wind_ms,
                            "top_gust_ms": gust_ms,
                        }
                    )
            when += timedelta(minutes=step_minutes)
        day += timedelta(days=1)
    return {"events": events, "availability": availability}


def write_csv(result: dict, out_dir: Path) -> list[Path]:
    out_dir.mkdir(parents=True, exist_ok=True)
    paths = []
    for name, rows in (("lift_events", result["events"]), ("area_availability", result["availability"])):
        path = out_dir / f"{name}.csv"
        with path.open("w", newline="", encoding="utf-8") as f:
            writer = csv.DictWriter(f, fieldnames=list(rows[0]))
            writer.writeheader()
            writer.writerows(rows)
        paths.append(path)
    return paths


def summarize(result: dict) -> dict:
    """Per area: mean share of expected lifts running, and share of days with a wind closure."""
    out = {}
    for area in [*AREAS, "all"]:
        rows = [r for r in result["availability"] if r["area"] == area]
        days = {r["timestamp"][:10] for r in rows}
        windy = {r["timestamp"][:10] for r in rows if r["closed_wind"]}
        out[area] = {
            "mean_open_share": round(sum(r["open_share"] for r in rows) / len(rows), 3) if rows else None,
            "days": len(days),
            "days_with_wind_closure": len(windy),
        }
    return out
