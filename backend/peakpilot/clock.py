"""Åre local time without needing a time zone database."""

from __future__ import annotations

from datetime import UTC, datetime, timedelta, timezone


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
    utc = (dt or datetime.now(UTC)).astimezone(UTC).replace(tzinfo=None)
    start = _last_sunday(utc.year, 3).replace(hour=1)
    end = _last_sunday(utc.year, 10).replace(hour=1)
    return utc + timedelta(hours=2 if start <= utc < end else 1)
