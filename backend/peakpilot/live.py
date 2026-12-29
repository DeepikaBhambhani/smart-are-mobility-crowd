"""Today's lift status from SkiStar, saved so the app still works when their site is down."""

from __future__ import annotations

import threading
from datetime import UTC, date, datetime, timedelta

from .lifts import rules, skistar
from .lifts.models import Status, latest_snapshot, lift_catalog, store_snapshot

MIN_REFETCH = timedelta(minutes=10)
_fetch_lock = threading.Lock()


def saved_today(today: date) -> dict | None:
    """The saved status when it is from today, without asking SkiStar for a new one."""
    snapshot = latest_snapshot()
    return live_state() if snapshot and snapshot.fetched_at[:10] == today.isoformat() else None


def live_state(refresh: bool = False) -> dict:
    """Controls matching the latest Skistar snapshot; fetches a new one at most every 10 minutes.
    When Skistar cannot be read, the last saved snapshot is used and marked as saved."""
    saved = False
    with _fetch_lock:
        snapshot = latest_snapshot()
        age = datetime.now(UTC) - datetime.fromisoformat(snapshot.fetched_at) if snapshot else None
        if snapshot is None or (refresh and age > MIN_REFETCH):
            try:
                snapshot = skistar.fetch_snapshot()
                store_snapshot(snapshot)
            except OSError:
                if snapshot is None:
                    raise
                saved = True
    day = date.fromisoformat(snapshot.fetched_at[:10])
    by_id = {x.lift_id: x for x in lift_catalog()}
    closed = [
        s.lift_id
        for s in snapshot.lifts
        if s.status is not Status.OPEN and (s.lift_id not in by_id or rules.in_season(by_id[s.lift_id], day))
    ]
    gust = snapshot.weather.get("hogzon", {}).get("top_gust_ms")
    running = {s.lift_id for s in snapshot.lifts if s.status is Status.OPEN}
    wind = rules.WindLimits()
    # Lifts the wind estimates would stop at the observed gust although Skistar reports them running.
    conflicts = [
        x.code
        for x in lift_catalog()
        if gust is not None
        and x.lift_id in running
        and rules.in_season(x, day)
        and rules.wind_stops(x, gust, wind)
    ]
    return {
        "fetched_at": snapshot.fetched_at,
        "saved": saved,
        "date": day.isoformat(),
        "observed_gust_ms": gust,
        "gust_ms": 0 if gust is None or conflicts else gust,
        "wind_conflicts": conflicts,
        "closed": closed,
        "summary": snapshot.summary,
        "notices": snapshot.notices,
    }
