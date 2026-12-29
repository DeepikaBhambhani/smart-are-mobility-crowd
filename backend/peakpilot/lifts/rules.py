"""Which lifts run on a given day and in a given wind.

Real inputs (SkiStar's public pages, winter 2026/27): the lift catalogue, daily opening hours and
the season dates below. Everything in `WindLimits` is an estimate made without operator data, to be
replaced once operators share real status history.
"""

from __future__ import annotations

from dataclasses import dataclass, field
from datetime import date, datetime, time

from ..clock import to_stockholm
from .models import Lift, LiftStatus, Reason, Snapshot, Status

SOURCE = "synthetic"

# Published by Skistar for winter 2026/27.
SEASON_START = date(2026, 12, 18)
SEASON_END = date(2027, 4, 25)
HIGH_ZONE_START = date(2027, 2, 8)  # "Högzon 8 februari–25 april, alla öppna liftar 09:00–16:30"
HIGH_ZONE_HOURS = (("09:00", "16:30"),)
DEFAULT_HOURS = (("09:30", "15:00"),)  # "Övriga öppna liftar 09:30–15:00"
RUNS_BEFORE_HIGH_ZONE_START = {"l-253"}  # Gondolen (H23), observed running 2026-12-28
OPENS_WITH_HIGH_ZONE = {"l-245"}  # Fjällvallsliften (D10), "beräknas öppna 8 februari"


@dataclass(frozen=True)
class WindLimits:
    """Unverified estimates. None of these numbers come from Skistar or any operator."""

    # Gust at the lift (m/s) at which each lift type stops; None = not wind sensitive.
    wind_stop_ms: dict = field(
        default_factory=lambda: {
            "cable_car": 15.0,
            "chairlift": 17.0,
            "gondola": 14.0,  # Gondolen was closed for wind at 14 m/s on 2026-12-29
            "t_bar": 22.0,
            "button": 22.0,
            "magic_carpet": 22.0,
            "funicular": None,
        }
    )
    # A stopped lift restarts only once gusts fall this far below its stop threshold.
    reopen_margin_ms: float = 2.0
    # Share of the summit gust that reaches lifts in each area.
    exposure: dict = field(
        default_factory=lambda: {
            "hogzon": 1.0,
            "areby": 0.6,
            "duved": 0.5,
            "bjornen": 0.45,
        }
    )


def clock_time(hhmm: str) -> time:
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
    return any(clock_time(a) <= when.time() < clock_time(b) for a, b in hours_for(lift, when.date()))


def wind_stops(lift: Lift, top_gust_ms: float, limits: WindLimits, already_stopped: bool = False) -> bool:
    limit = limits.wind_stop_ms.get(lift.lift_type)
    if limit is None:
        return False
    if already_stopped:
        limit -= limits.reopen_margin_ms
    return top_gust_ms * limits.exposure[lift.area] >= limit


def status_at(lift: Lift, when: datetime, fault: bool, wind: bool, forced: bool = False) -> LiftStatus:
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
        lift_id=lift.lift_id,
        code=lift.code,
        name=lift.name,
        area=lift.area,
        lift_type=lift.lift_type,
        status=state[0],
        reason=state[1],
        status_text=state[2],
        hours=hours_for(lift, when.date()),
        source=SOURCE,
    )


def simulate(
    catalog: list[Lift],
    when: datetime,
    top_gust_ms: float,
    closed: tuple[str, ...] = (),
    limits: WindLimits | None = None,
) -> Snapshot:
    """What-if snapshot: lift status at `when` for a given summit gust, with `closed`
    (lift ids or codes) taken out of service."""
    limits = limits or WindLimits()
    lifts = [
        status_at(x, when, False, wind_stops(x, top_gust_ms, limits), x.lift_id in closed or x.code in closed)
        for x in catalog
    ]
    return Snapshot(
        SOURCE,
        to_stockholm(when).isoformat(),
        lifts,
        weather={"hogzon": {"top_gust_ms": top_gust_ms}},
        summary={"open_lifts": sum(s.status is Status.OPEN for s in lifts), "total_lifts": len(lifts)},
    )
