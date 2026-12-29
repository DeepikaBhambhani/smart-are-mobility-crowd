"""Synthetic lift-status history and what-if scenarios for Åre.

Real inputs (Skistar public pages, winter 2026/27): the lift catalogue, daily operating hours
and the season dates below. Everything in `Assumptions` is an estimate made without operator
data and must be replaced or calibrated once operators share real status history.
"""
from __future__ import annotations

import csv
import random
from dataclasses import dataclass, field
from datetime import date, datetime, time, timedelta
from pathlib import Path

from .models import (
    AREAS, Lift, LiftStatus, Reason, Snapshot, Status, area_availability, to_stockholm,
)

SOURCE = "synthetic"

# Published by Skistar for winter 2026/27.
SEASON_START = date(2026, 12, 18)
SEASON_END = date(2027, 4, 25)
HIGH_ZONE_START = date(2027, 2, 8)  # "Högzon 8 februari–25 april, alla öppna liftar 09:00–16:30"
HIGH_ZONE_HOURS = (("09:00", "16:30"),)
DEFAULT_HOURS = (("09:30", "15:00"),)  # "Övriga öppna liftar 09:30–15:00"
RUNS_BEFORE_HIGH_ZONE_START = {"l-253"}  # Gondolen (H23), observed running 2026-12-28
OPENS_WITH_HIGH_ZONE = {"l-245"}  # Fjällvallsliften (D10), "beräknas öppna 8 februari"

FIRST_STEP, LAST_STEP = time(8, 0), time(21, 30)


@dataclass(frozen=True)
class Assumptions:
    """Unverified estimates. None of these numbers come from Skistar or any operator."""

    # Gust at the lift (m/s) at which each lift type stops; None = not wind sensitive.
    wind_stop_ms: dict = field(default_factory=lambda: {
        "cable_car": 15.0, "chairlift": 17.0, "gondola": 14.0,  # Gondolen was closed for wind at 14 m/s on 2026-12-29
        "t_bar": 22.0, "button": 22.0, "magic_carpet": 22.0, "funicular": None,
    })
    # A stopped lift restarts only once gusts fall this far below its stop threshold.
    reopen_margin_ms: float = 2.0
    # Share of the summit gust that reaches lifts in each area.
    exposure: dict = field(default_factory=lambda: {
        "hogzon": 1.0, "areby": 0.6, "duved": 0.5, "bjornen": 0.45,
    })
    # Summit wind climate (hourly, mean-reverting) used when no weather series is supplied.
    summit_wind_mean_ms: float = 9.0
    summit_wind_sd_ms: float = 4.5
    wind_persistence: float = 0.93
    gust_factor: float = 1.3
    # Technical faults.
    fault_prob_per_lift_day: float = 0.015
    fault_hours: tuple = (1.0, 6.0)


def _clock(hhmm: str) -> time:
    h, m = hhmm.split(":")
    return time(int(h), int(m))


def hours_for(lift: Lift, day: date) -> tuple:
    if lift.area == "hogzon" and day >= HIGH_ZONE_START:
        return HIGH_ZONE_HOURS
    return lift.hours or DEFAULT_HOURS


def in_season(lift: Lift, day: date) -> bool:
    if not SEASON_START <= day <= SEASON_END:
        return False
    late = lift.lift_id in OPENS_WITH_HIGH_ZONE or (
        lift.area == "hogzon" and lift.lift_id not in RUNS_BEFORE_HIGH_ZONE_START
    )
    return day >= HIGH_ZONE_START or not late


def within_hours(lift: Lift, when: datetime) -> bool:
    return any(_clock(a) <= when.time() < _clock(b) for a, b in hours_for(lift, when.date()))


def wind_stops(lift: Lift, top_gust_ms: float, a: Assumptions, already_stopped: bool = False) -> bool:
    limit = a.wind_stop_ms.get(lift.lift_type)
    if limit is None:
        return False
    if already_stopped:
        limit -= a.reopen_margin_ms
    return top_gust_ms * a.exposure[lift.area] >= limit


def _status(lift: Lift, when: datetime, fault: bool, wind: bool, forced: bool = False) -> LiftStatus:
    if not in_season(lift, when.date()):
        state = (Status.CLOSED, Reason.NOT_IN_SEASON, "Stängd")
    elif not within_hours(lift, when):
        state = (Status.CLOSED, Reason.OUTSIDE_HOURS, "Stängd")
    elif forced:
        state = (Status.CLOSED, Reason.OTHER, "Stängd")
    elif fault:
        state = (Status.CLOSED, Reason.TECHNICAL, "Stängd pga tekniskt fel")
    elif wind:
        state = (Status.CLOSED, Reason.WIND, "Stängd pga vind")
    else:
        state = (Status.OPEN, Reason.NONE, "Öppen")
    return LiftStatus(
        timestamp=to_stockholm(when).isoformat(),
        lift_id=lift.lift_id, code=lift.code, name=lift.name, area=lift.area,
        lift_type=lift.lift_type, status=state[0], reason=state[1], status_text=state[2],
        hours=hours_for(lift, when.date()), source=SOURCE,
    )


def simulate(
    catalog: list[Lift],
    when: datetime,
    top_gust_ms: float,
    closed: tuple[str, ...] = (),
    assumptions: Assumptions | None = None,
) -> Snapshot:
    """What-if snapshot: lift status at `when` for a given summit gust, with `closed`
    (lift ids or codes) taken out of service."""
    a = assumptions or Assumptions()
    lifts = [
        _status(x, when, False, wind_stops(x, top_gust_ms, a), x.lift_id in closed or x.code in closed)
        for x in catalog
    ]
    return Snapshot(
        SOURCE, to_stockholm(when).isoformat(), lifts,
        weather={"hogzon": {"top_gust_ms": top_gust_ms}},
        summary={"open_lifts": sum(s.status is Status.OPEN for s in lifts), "total_lifts": len(lifts)},
    )


def assumed_summit_wind(start: date, end: date, rng: random.Random, a: Assumptions) -> dict:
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


def _draw_faults(catalog: list[Lift], day: date, rng: random.Random, a: Assumptions) -> dict:
    faults = {}
    for lift in catalog:
        if not in_season(lift, day) or rng.random() >= a.fault_prob_per_lift_day:
            continue
        first, last = hours_for(lift, day)[0][0], hours_for(lift, day)[-1][1]
        opening = datetime.combine(day, _clock(first))
        span = (datetime.combine(day, _clock(last)) - opening).total_seconds()
        begin = opening + timedelta(seconds=rng.uniform(0, span))
        faults[lift.lift_id] = (begin, begin + timedelta(hours=rng.uniform(*a.fault_hours)))
    return faults


def generate(
    catalog: list[Lift],
    start: date = SEASON_START,
    end: date = SEASON_END,
    seed: int = 7,
    assumptions: Assumptions | None = None,
    wind: dict | None = None,
    step_minutes: int = 30,
) -> dict:
    """Simulate lift status from `start` to `end`.

    `wind` may be an hourly {naive local datetime: (wind_ms, gust_ms)} summit series (observed or
    forecast); without it the assumed wind climate is used.
    Returns {"events": status changes per lift, "availability": per-area rows per time step}.
    """
    a = assumptions or Assumptions()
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
                if wind_stops(lift, gust_ms, a, lift.lift_id in stopped):
                    stopped.add(lift.lift_id)
                else:
                    stopped.discard(lift.lift_id)
                begin, finish = faults.get(lift.lift_id, (None, None))
                status = _status(lift, when, bool(begin and begin <= when < finish), lift.lift_id in stopped)
                statuses.append(status)
                state = (status.status, status.reason)
                if previous.get(lift.lift_id) != state:
                    previous[lift.lift_id] = state
                    events.append({
                        "timestamp": status.timestamp, "lift_id": lift.lift_id, "code": lift.code,
                        "name": lift.name, "area": lift.area, "lift_type": lift.lift_type,
                        "status": status.status.value, "reason": status.reason.value,
                    })
            for area, row in area_availability(statuses).items():
                if row["lifts_expected"]:
                    reasons = row.pop("not_running_by_reason")
                    availability.append({
                        "timestamp": statuses[0].timestamp, "area": area, **row,
                        "closed_wind": reasons.get("wind", 0),
                        "closed_technical": reasons.get("technical", 0),
                        "top_wind_ms": wind_ms, "top_gust_ms": gust_ms,
                    })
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
