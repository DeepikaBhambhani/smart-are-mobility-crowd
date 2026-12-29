"""PeakPilot dashboard server: python -m peakpilot [--port 8000]"""
from __future__ import annotations

import argparse
import json
import threading
from dataclasses import fields, replace
from datetime import date, datetime, time, timedelta, timezone
from functools import lru_cache
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import parse_qs, urlsplit

from . import demand, mobility
from .lifts import skistar, synthetic
from .lifts.models import (
    AREAS, Lift, Status, area_availability, latest_snapshot, load_catalog, stockholm_naive,
    store_snapshot,
)

WEB_DIR = Path(__file__).parent / "web"
STATIC = {
    "/": ("index.html", "text/html; charset=utf-8"),
    "/app.js": ("app.js", "text/javascript; charset=utf-8"),
    "/styles.css": ("styles.css", "text/css; charset=utf-8"),
}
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
        day, gust, closed, parse_assumptions(query),
        weather=_choice(query, "weather", mobility.WEATHER_PCT, "normal"),
        event=_whole(query, "event", mobility.MAX_EVENT_PCT),
        extra=_whole(query, "extra", mobility.MAX_EXTRA_DEPARTURES),
        priority=_choice(query, "priority", mobility.PRIORITY_KEYS, "time"),
    )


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


class Handler(BaseHTTPRequestHandler):
    server_version = "PeakPilot/0.1"

    def do_GET(self) -> None:
        url = urlsplit(self.path)
        query = {k: v[-1] for k, v in parse_qs(url.query).items()}
        try:
            if url.path in STATIC:
                name, content_type = STATIC[url.path]
                self._send(200, (WEB_DIR / name).read_bytes(), content_type)
            elif url.path == "/api/config":
                self._json(config())
            elif url.path == "/api/scenario":
                self._json(scenario_from_query(query))
            elif url.path == "/api/live":
                try:
                    self._json(live_state(query.get("refresh") == "1"))
                except OSError as error:
                    self._json({"error": f"Could not read Skistar's pages: {error}"}, 502)
            else:
                self._json({"error": "Not found"}, 404)
        except ValueError as error:
            self._json({"error": str(error)}, 400)

    def _json(self, body: dict, status: int = 200) -> None:
        payload = json.dumps(body, ensure_ascii=False).encode("utf-8")
        self._send(status, payload, "application/json; charset=utf-8")

    def _send(self, status: int, payload: bytes, content_type: str) -> None:
        self.send_response(status)
        self.send_header("Content-Type", content_type)
        self.send_header("Content-Length", str(len(payload)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(payload)


def main() -> None:
    parser = argparse.ArgumentParser(prog="python -m peakpilot", description=__doc__)
    parser.add_argument("--host", default="127.0.0.1")
    parser.add_argument("--port", type=int, default=8000)
    args = parser.parse_args()
    server = ThreadingHTTPServer((args.host, args.port), Handler)
    print(f"PeakPilot running at http://{args.host}:{args.port}  (Ctrl+C to stop)", flush=True)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        server.server_close()
