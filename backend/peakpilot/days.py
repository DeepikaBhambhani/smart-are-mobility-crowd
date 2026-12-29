"""What kind of day it is in Åre: school holidays, public holidays and the days people travel.

The dates come from school and public calendars. How much each one matters is our estimate, since
nobody publishes daily visitor numbers for Åre.
"""

from __future__ import annotations

from dataclasses import dataclass
from datetime import date, timedelta

# ESTIMATE: how busy a day is, where 100 is a normal weekend day.
WEEKDAY, WEEKEND, HOLIDAY = 80, 100, 130


@dataclass(frozen=True)
class Holiday:
    start: date
    end: date
    strength: int  # ESTIMATE: 100 fills Åre as much as New Year week
    en: str
    sv: str


@dataclass(frozen=True)
class SpecialDay:
    en: str
    sv: str
    # ESTIMATE: percent of what the day would otherwise be, for each area
    station: int = 100
    village: int = 100
    slopes: int = 100
    travel: bool = False  # many people arrive or go home


# Winter 2026/27. Sweden: Stockholm, Göteborg and Malmö school years, and the winter break week of
# each municipality. Norway: Trøndelag, the nearest county, and Akershus.
HOLIDAYS = (
    Holiday(date(2026, 12, 19), date(2026, 12, 25), 50, "Christmas holiday", "jullov"),
    Holiday(
        date(2026, 12, 26),
        date(2027, 1, 3),
        100,
        "Christmas holiday in Sweden and Norway",
        "jullov i Sverige och Norge",
    ),
    Holiday(date(2027, 1, 4), date(2027, 1, 6), 70, "Christmas holiday in Sweden", "jullov i Sverige"),
    Holiday(
        date(2027, 1, 7),
        date(2027, 1, 10),
        40,
        "Christmas holiday in Stockholm",
        "jullov i Stockholm",
    ),
    Holiday(
        date(2027, 2, 15),
        date(2027, 2, 21),
        60,
        "winter break in Göteborg and Jönköping",
        "sportlov i Göteborg och Jönköping",
    ),
    Holiday(
        date(2027, 2, 22),
        date(2027, 2, 28),
        100,
        "winter break in southern Sweden and Trøndelag",
        "sportlov i södra Sverige och Trøndelag",
    ),
    Holiday(date(2027, 3, 1), date(2027, 3, 7), 100, "winter break in Stockholm", "sportlov i Stockholm"),
    Holiday(
        date(2027, 3, 8),
        date(2027, 3, 14),
        50,
        "winter break in northern Sweden",
        "sportlov i norra Sverige",
    ),
    Holiday(date(2027, 3, 22), date(2027, 3, 24), 60, "Easter holiday in Norway", "påsklov i Norge"),
    Holiday(date(2027, 3, 25), date(2027, 3, 29), 100, "Easter", "påsk"),
    Holiday(date(2027, 3, 30), date(2027, 4, 2), 60, "Easter holiday in Sweden", "påsklov i Sverige"),
)
# New Year's Day, Epiphany, Good Friday and Easter Monday count as weekend days.
PUBLIC_HOLIDAYS = {date(2027, 1, 1), date(2027, 1, 6), date(2027, 3, 26), date(2027, 3, 29)}

ARRIVE = SpecialDay("Many arrive", "Många kommer", station=115, village=95, slopes=85, travel=True)
LEAVE = SpecialDay("Many go home", "Många åker hem", station=115, village=95, slopes=85, travel=True)
CHANGE = SpecialDay("Guests change", "Gästbyte", station=115, village=95, slopes=85, travel=True)
SPECIAL_DAYS = {
    date(2026, 12, 24): SpecialDay("Christmas Eve", "Julafton", station=80, village=85, slopes=75),
    date(2026, 12, 26): ARRIVE,
    date(2026, 12, 31): SpecialDay("New Year's Eve", "Nyårsafton", village=110, slopes=90),
    date(2027, 1, 1): SpecialDay("New Year's Day", "Nyårsdagen", station=90, village=90, slopes=80),
    date(2027, 1, 3): LEAVE,
    date(2027, 2, 14): ARRIVE,
    date(2027, 2, 21): CHANGE,
    date(2027, 2, 28): CHANGE,
    date(2027, 3, 7): CHANGE,
    date(2027, 3, 14): LEAVE,
    date(2027, 3, 25): ARRIVE,
    date(2027, 3, 29): LEAVE,
}
NORMAL_DAY = SpecialDay("", "")


def describe(day: date) -> dict:
    """The kind of day, how busy each area gets, and the reasons in both languages."""
    weekend = day.isoweekday() >= 6 or day in PUBLIC_HOLIDAYS
    holiday = next((h for h in HOLIDAYS if h.start <= day <= h.end), None)
    special = SPECIAL_DAYS.get(day)
    strength = holiday.strength if holiday else 0
    base = WEEKEND if weekend else WEEKDAY
    level = base + strength * (HOLIDAY - base) // 100
    effect = special or NORMAL_DAY
    effects = {"station": effect.station, "village": effect.village, "slopes": effect.slopes}
    if holiday:
        reason = {"en": holiday.en, "sv": holiday.sv}
    else:
        reason = {"en": "weekend", "sv": "helg"} if weekend else {"en": "weekday", "sv": "vardag"}
    return {
        "weekend": weekend,
        "holiday_strength": strength,
        "effects": effects,
        "levels": {area: (level * pct + 50) // 100 for area, pct in effects.items()},
        "reason": reason,
        "special": {"en": special.en, "sv": special.sv} if special else None,
        "travel": effect.travel,
    }


def coming_holidays(today: date) -> list[dict]:
    """The holidays that are not over, with the range of levels and the busiest day in each area."""
    result = []
    for h in HOLIDAYS:
        first = max(h.start, today)
        levels = {
            day: describe(day)["levels"]
            for day in (first + timedelta(days=i) for i in range((h.end - first).days + 1))
        }
        if not levels:
            continue
        areas = {}
        for area in ("station", "village", "slopes"):
            busiest = max(levels, key=lambda day: levels[day][area])
            areas[area] = {
                "low": min(x[area] for x in levels.values()),
                "high": levels[busiest][area],
                "busiest": busiest.isoformat(),
            }
        result.append(
            {
                "start": h.start.isoformat(),
                "end": h.end.isoformat(),
                "en": h.en,
                "sv": h.sv,
                "areas": areas,
            }
        )
    return result
