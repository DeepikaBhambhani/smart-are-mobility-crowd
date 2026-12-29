"""Wind forecast for Åre from SMHI's open data, by day."""
from __future__ import annotations

import json
import ssl
import threading
from datetime import datetime, timedelta, timezone
from urllib.request import Request, urlopen

import certifi

from .lifts.models import stockholm_naive

URL = (
    "https://opendata-download-metfcst.smhi.se/api/category/snow1g/version/1"
    "/geotype/point/lon/13.09/lat/63.43/data.json"
)
# Lift hours, local time.
FIRST_HOUR, LAST_HOUR = 9, 16
# ESTIMATE: SMHI's gusts are for lower ground. On 2026-12-29 SkiStar measured 14 and 16 m/s at the
# summit when SMHI had about 9 and 8, so the summit is counted as 1.8 times SMHI's value.
SUMMIT_FACTOR = 1.8
MAX_AGE = timedelta(hours=1)
_lock = threading.Lock()
_cached: tuple[datetime, dict] | None = None


def daily(raw: dict) -> dict:
    """The strongest gust and the temperatures during lift hours for each day."""
    days: dict[str, list[dict]] = {}
    for step in raw["timeSeries"]:
        local = stockholm_naive(datetime.fromisoformat(step["time"].replace("Z", "+00:00")))
        if FIRST_HOUR <= local.hour <= LAST_HOUR:
            days.setdefault(local.date().isoformat(), []).append(step["data"])
    result = []
    for day, steps in sorted(days.items()):
        gust = max(s["wind_speed_of_gust"] for s in steps)
        result.append({
            "date": day,
            "gust_ms": round(gust),
            "summit_gust_ms": round(gust * SUMMIT_FACTOR),
            "low_c": round(min(s["air_temperature"] for s in steps)),
            "high_c": round(max(s["air_temperature"] for s in steps)),
        })
    return {"issued": raw["referenceTime"], "days": result}


def _fetch() -> dict:
    request = Request(URL, headers={"User-Agent": "Smart-Are-prototype/1.0"})
    # Python on Windows does not always find the system certificates.
    context = ssl.create_default_context(cafile=certifi.where())
    with urlopen(request, timeout=10, context=context) as response:
        return json.load(response)


def forecast() -> dict:
    """SMHI's forecast, fetched at most once an hour. Raises OSError when it cannot be read."""
    global _cached
    with _lock:
        now = datetime.now(timezone.utc)
        if _cached is None or now - _cached[0] > MAX_AGE:
            try:
                _cached = (now, daily(_fetch()))
            except (KeyError, TypeError, ValueError) as error:
                raise OSError("Unexpected answer from SMHI") from error
        return _cached[1]
