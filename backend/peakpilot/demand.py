"""Lunch-demand scenario model: how lift closures move guests between slope-side and village venues.

This is a transparent rule-based model, not a trained one. The venues are illustrative and every
number in `DemandAssumptions` is an unverified estimate, to be replaced by figures from restaurant
interviews and real sales history.
"""

from __future__ import annotations

import math
from dataclasses import dataclass, field
from datetime import date

from .lifts.models import ASSUMED_CAPACITY_PPH, PLANNED, LiftStatus, Status

# Forecast changes smaller than this are treated as "plan as normal".
ACT_THRESHOLD = 0.10


def _estimate(default: float, label: str, unit: str, low: float, high: float, step: float):
    return field(
        default=default, metadata={"label": label, "unit": unit, "min": low, "max": high, "step": step}
    )


@dataclass(frozen=True)
class DemandAssumptions:
    """Unverified estimates. None of these numbers come from a restaurant or an operator."""

    # 0.75 is the ratio in the challenge report's illustration (+30 % village for −40 % mountain);
    # it is not measured.
    village_uplift: float = _estimate(
        0.75, "Village demand gain per share of lift capacity lost", "×", 0, 3, 0.05
    )
    weekend_factor: float = _estimate(1.15, "Weekend demand factor", "×", 0, 3, 0.05)
    peak_week_factor: float = _estimate(1.35, "School-holiday week demand factor", "×", 0, 3, 0.05)
    avg_spend_sek: float = _estimate(195, "Average lunch spend per cover", "SEK", 0, 2000, 5)
    food_cost_share: float = _estimate(0.30, "Food cost as share of spend", "share", 0, 1, 0.01)
    perishable_share: float = _estimate(0.50, "Share of prepared food lost if unsold", "share", 0, 1, 0.05)
    covers_per_staff: float = _estimate(35, "Lunch covers per staff member", "covers", 1, 500, 1)
    staff_shift_cost_sek: float = _estimate(1560, "Cost of one lunch shift", "SEK", 0, 20000, 10)


@dataclass(frozen=True)
class Venue:
    """An illustrative venue; neither the venue nor its numbers describe a real business."""

    venue_id: str
    name: str
    kind: str  # "slope": guests arrive by lift. "village": gains guests when lifts stop.
    location: str
    baseline_covers: int  # lunch covers on a normal in-season weekday
    max_covers: int
    catchment: tuple[str, ...]  # lift codes and/or area keys


VENUES = (
    Venue(
        "summit",
        "High-zone restaurant",
        "slope",
        "High zone, reached by Kabinbanan or Gondolen",
        120,
        220,
        ("Å29", "H23"),
    ),
    Venue(
        "midmountain",
        "Mid-mountain restaurant",
        "slope",
        "Slopes above Åre village (VM8, VM6, Hummelliften)",
        200,
        320,
        ("Å22", "Å31", "Å32"),
    ),
    Venue("village", "Village restaurant", "village", "Åre village centre", 150, 210, ("areby", "hogzon")),
    Venue("bjornen", "Björnen family café", "slope", "Slope-side in Åre Björnen", 140, 200, ("bjornen",)),
    Venue("duved", "Duved village café", "village", "Duved village", 80, 120, ("duved",)),
)

# School-holiday weeks of winter 2026/27 as (ISO year, ISO week). Sportlov falls in weeks 7 to 10
# depending on region; the Christmas and Easter weeks are approximate.
PEAK_WEEKS = {
    (2026, 52): "Christmas week",
    (2026, 53): "New Year week",
    (2027, 1): "New Year week",
    (2027, 7): "Sportlov week 7",
    (2027, 8): "Sportlov week 8",
    (2027, 9): "Sportlov week 9",
    (2027, 10): "Sportlov week 10",
    (2027, 12): "Easter week",
    (2027, 13): "Easter holiday week",
}


def day_profile(day: date, a: DemandAssumptions) -> dict:
    iso = day.isocalendar()
    weekday = day.strftime("%A")
    peak = PEAK_WEEKS.get((iso[0], iso[1]))
    if peak:
        return {"label": f"{weekday}, {peak}", "kind": "peak", "factor": a.peak_week_factor}
    if iso[2] >= 6:
        return {"label": f"{weekday}, weekend", "kind": "weekend", "factor": a.weekend_factor}
    return {"label": f"{weekday}, regular week", "kind": "weekday", "factor": 1.0}


def lift_capacity(lifts: list[LiftStatus], catchment: tuple[str, ...]) -> tuple[list, list, float | None]:
    """Lifts in the catchment (codes or area keys) expected to run, those running, and the share
    of their capacity that is running (None when no lift is expected to run)."""
    expected = [s for s in lifts if (s.code in catchment or s.area in catchment) and s.reason not in PLANNED]
    running = [s for s in expected if s.status is Status.OPEN]
    capacity = sum(ASSUMED_CAPACITY_PPH[s.lift_type] for s in expected)
    share = sum(ASSUMED_CAPACITY_PPH[s.lift_type] for s in running) / capacity if capacity else None
    return expected, running, share


def _forecast(
    venue: Venue, lifts: list[LiftStatus], factor: float, a: DemandAssumptions, visitors: float
) -> dict:
    expected, running, share = lift_capacity(lifts, venue.catchment)

    base = venue.baseline_covers * factor
    if venue.kind == "slope":
        demand = base * share * visitors if share is not None else 0.0
        normal = min(round(base), venue.max_covers) if share is not None else 0
    else:
        share = 1.0 if share is None else share
        demand = base * (1 + a.village_uplift * (1 - share)) * visitors
        normal = min(round(base), venue.max_covers)
    predicted = min(round(demand), venue.max_covers)
    unserved = max(round(demand) - venue.max_covers, 0)
    change = round(predicted / normal - 1, 4) if normal else 0.0  # an exact 10 % must count as 10 %

    if normal == 0:
        action = "seasonal"
    elif predicted == 0:
        action = "close"
    elif change <= -ACT_THRESHOLD:
        action = "reduce"
    elif change >= ACT_THRESHOLD or (unserved and predicted > normal):
        action = "increase"
    else:
        action = "steady"

    def staff(covers: int) -> int:
        return math.ceil(covers / a.covers_per_staff) if covers else 0

    plan_covers = predicted if action in ("close", "reduce", "increase") else normal
    normal_staff, plan_staff = staff(normal), staff(plan_covers)
    food_cost = a.avg_spend_sek * a.food_cost_share
    if plan_covers < normal:
        value = (normal - plan_covers) * food_cost * a.perishable_share
        value += (normal_staff - plan_staff) * a.staff_shift_cost_sek
    else:
        value = (plan_covers - normal) * (a.avg_spend_sek - food_cost)
        value -= (plan_staff - normal_staff) * a.staff_shift_cost_sek

    return {
        "venue_id": venue.venue_id,
        "kind": venue.kind,
        "normal_covers": normal,
        "predicted_covers": predicted,
        "unserved_covers": unserved,
        "expected_covers": round(base * visitors) if normal else 0,
        "change_pct": round(change * 100, 1),
        "lifts_running": len(running),
        "lifts_expected": len(expected),
        "capacity_running": share,
        "normal_staff": normal_staff,
        "plan_staff": plan_staff,
        "plan_covers": plan_covers,
        "value_sek": round(value),
        "action": action,
    }


def predict(
    lifts: list[LiftStatus],
    day: date,
    assumptions: DemandAssumptions | None = None,
    venues: tuple[Venue, ...] = VENUES,
    visitors: float = 1.0,
) -> dict:
    """Lunch forecast and plan per venue for the given lift status. `visitors` is the share of a
    normal day's visitors that weather and events bring."""
    a = assumptions or DemandAssumptions()
    profile = day_profile(day, a)
    rows = [_forecast(v, lifts, profile["factor"], a, visitors) for v in venues]
    predicted = sum(r["predicted_covers"] for r in rows)
    unserved = sum(r["unserved_covers"] for r in rows)
    # Everyone who would normally eat here is either served or counted as needing another place.
    elsewhere = max(unserved, sum(r["expected_covers"] for r in rows) - predicted)
    deltas = [r["predicted_covers"] - r["normal_covers"] for r in rows]
    return {
        "day": profile,
        "venues": rows,
        "totals": {
            "normal_covers": sum(r["normal_covers"] for r in rows),
            "predicted_covers": predicted,
            "covers_lost": -sum(d for d in deltas if d < 0),
            "covers_gained": sum(d for d in deltas if d > 0),
            "unserved_covers": unserved,
            "elsewhere_covers": elsewhere,
            "value_sek": sum(r["value_sek"] for r in rows),
        },
    }
