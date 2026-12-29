"""Canonical lift-status schema shared by every source: Skistar public pages, operator feeds, synthetic data."""
from __future__ import annotations

import json
import os
from dataclasses import dataclass, field
from datetime import datetime, timedelta, timezone
from enum import Enum
from pathlib import Path

DATA_DIR = Path(__file__).resolve().parents[2] / "data"
CATALOG_PATH = DATA_DIR / "are_lifts.json"
BUNDLED_SNAPSHOT_DIR = DATA_DIR / "snapshots"
# New snapshots are written here; set PEAKPILOT_SNAPSHOT_DIR when the repo folder is read-only.
SNAPSHOT_DIR = Path(os.getenv("PEAKPILOT_SNAPSHOT_DIR") or BUNDLED_SNAPSHOT_DIR)

AREAS = {
    "areby": "Åre By",
    "bjornen": "Åre Björnen",
    "duved": "Duved/Tegefjäll",
    "hogzon": "Högzon",
}

# ASSUMPTION: rough uphill capacity (persons/hour) per lift type, used only to weight
# how much of an area's capacity is running. Replace with operator figures per lift.
ASSUMED_CAPACITY_PPH = {
    "chairlift": 2400,
    "gondola": 2400,
    "cable_car": 600,
    "t_bar": 1200,
    "button": 700,
    "funicular": 500,
    "magic_carpet": 400,
}


class Status(str, Enum):
    OPEN = "open"
    CLOSED = "closed"
    ON_HOLD = "on_hold"


class Reason(str, Enum):
    NONE = ""
    WIND = "wind"
    TECHNICAL = "technical"
    NOT_IN_SEASON = "not_in_season"
    OUTSIDE_HOURS = "outside_hours"
    OTHER = "other"
    UNKNOWN = "unknown"


# Closed for these reasons is planned, not a disruption.
PLANNED = (Reason.NOT_IN_SEASON, Reason.OUTSIDE_HOURS)


def _last_sunday(year: int, month: int) -> datetime:
    d = datetime(year, month, 31)
    return d - timedelta(days=(d.weekday() + 1) % 7)


def to_stockholm(naive: datetime) -> datetime:
    """Attach the Europe/Stockholm offset to a naive local time (EU DST rule, no tzdata needed)."""
    start = _last_sunday(naive.year, 3).replace(hour=2)
    end = _last_sunday(naive.year, 10).replace(hour=3)
    return naive.replace(tzinfo=timezone(timedelta(hours=2 if start <= naive < end else 1)))


def stockholm_naive(dt: datetime | None = None) -> datetime:
    """Convert an aware datetime (default: now) to naive Europe/Stockholm local time."""
    if dt is not None and dt.tzinfo is None:
        return dt
    utc = (dt or datetime.now(timezone.utc)).astimezone(timezone.utc).replace(tzinfo=None)
    start = _last_sunday(utc.year, 3).replace(hour=1)
    end = _last_sunday(utc.year, 10).replace(hour=1)
    return utc + timedelta(hours=2 if start <= utc < end else 1)


@dataclass(frozen=True)
class Lift:
    lift_id: str  # Skistar item id, e.g. "l-232" (lift codes such as Å14 are not unique)
    code: str
    name: str
    area: str
    lift_type: str
    hours: tuple[tuple[str, str], ...] = ()

    def to_dict(self) -> dict:
        return {**self.__dict__, "hours": [list(h) for h in self.hours]}

    @classmethod
    def from_dict(cls, d: dict) -> "Lift":
        return cls(**{**d, "hours": tuple(tuple(h) for h in d.get("hours", []))})


@dataclass(frozen=True)
class LiftStatus:
    timestamp: str  # ISO 8601 with UTC offset
    lift_id: str
    code: str
    name: str
    area: str
    lift_type: str
    status: Status
    reason: Reason = Reason.NONE
    status_text: str = ""  # wording as published by the source
    hours: tuple[tuple[str, str], ...] = ()
    queue: str | None = None
    source: str = ""

    def to_dict(self) -> dict:
        return {
            **self.__dict__,
            "status": self.status.value,
            "reason": self.reason.value,
            "hours": [list(h) for h in self.hours],
        }

    @classmethod
    def from_dict(cls, d: dict) -> "LiftStatus":
        return cls(
            **{
                **d,
                "status": Status(d["status"]),
                "reason": Reason(d.get("reason", "")),
                "hours": tuple(tuple(h) for h in d.get("hours", [])),
            }
        )


@dataclass
class Snapshot:
    """Point-in-time status of all lifts. Its JSON form is the feed format operators would deliver."""

    source: str
    fetched_at: str
    lifts: list[LiftStatus]
    weather: dict[str, dict] = field(default_factory=dict)
    notices: list[dict] = field(default_factory=list)
    summary: dict = field(default_factory=dict)

    def to_dict(self) -> dict:
        return {
            "resort": "are",
            "source": self.source,
            "fetched_at": self.fetched_at,
            "summary": self.summary,
            "notices": self.notices,
            "weather": self.weather,
            "lifts": [s.to_dict() for s in self.lifts],
        }

    @classmethod
    def from_dict(cls, d: dict) -> "Snapshot":
        return cls(
            source=d.get("source", ""),
            fetched_at=d.get("fetched_at", ""),
            lifts=[LiftStatus.from_dict(x) for x in d["lifts"]],
            weather=d.get("weather", {}),
            notices=d.get("notices", []),
            summary=d.get("summary", {}),
        )

    def save(self, path: Path) -> None:
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(json.dumps(self.to_dict(), ensure_ascii=False, indent=1), encoding="utf-8")

    @classmethod
    def load(cls, path: Path) -> "Snapshot":
        return cls.from_dict(json.loads(Path(path).read_text(encoding="utf-8")))


def store_snapshot(snapshot: Snapshot) -> Path:
    path = SNAPSHOT_DIR / f"skistar_{snapshot.fetched_at[:19].replace(':', '')}.json"
    snapshot.save(path)
    return path


def latest_snapshot() -> Snapshot | None:
    paths = sorted(
        {*SNAPSHOT_DIR.glob("skistar_*.json"), *BUNDLED_SNAPSHOT_DIR.glob("skistar_*.json")},
        key=lambda p: p.name,
    )
    return Snapshot.load(paths[-1]) if paths else None


def load_catalog(path: Path = CATALOG_PATH) -> list[Lift]:
    return [Lift.from_dict(x) for x in json.loads(Path(path).read_text(encoding="utf-8"))["lifts"]]


def save_catalog(snapshot: Snapshot, path: Path = CATALOG_PATH) -> None:
    lifts = [Lift(s.lift_id, s.code, s.name, s.area, s.lift_type, s.hours) for s in snapshot.lifts]
    doc = {
        "resort": "are",
        "source": snapshot.source,
        "captured_at": snapshot.fetched_at,
        "lifts": [x.to_dict() for x in lifts],
    }
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(doc, ensure_ascii=False, indent=1), encoding="utf-8")


def area_availability(statuses: list[LiftStatus]) -> dict[str, dict]:
    """Per area (plus "all"): how much of the lift system expected to run is actually running."""
    out: dict[str, dict] = {}
    for key in [*AREAS, "all"]:
        rows = [s for s in statuses if key == "all" or s.area == key]
        expected = [s for s in rows if s.reason not in PLANNED]
        running = [s for s in expected if s.status is Status.OPEN]
        cap = sum(ASSUMED_CAPACITY_PPH.get(s.lift_type, 0) for s in expected)
        cap_open = sum(ASSUMED_CAPACITY_PPH.get(s.lift_type, 0) for s in running)
        reasons: dict[str, int] = {}
        for s in expected:
            if s.status is not Status.OPEN:
                reasons[s.reason.value] = reasons.get(s.reason.value, 0) + 1
        out[key] = {
            "lifts_total": len(rows),
            "lifts_expected": len(expected),
            "lifts_open": len(running),
            "open_share": round(len(running) / len(expected), 3) if expected else None,
            "capacity_open_share": round(cap_open / cap, 3) if cap else None,
            "not_running_by_reason": reasons,
        }
    return out
