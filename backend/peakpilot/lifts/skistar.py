"""Reads lift status from Skistar's public "Väder och backar" pages for Åre.

Only the public HTML pages are used; /api/lpv/ is disallowed by robots.txt and is not touched.
Skistar reports status per operating day ("Öppen 9:30 – 15:00"), so OPEN means "running today
within these hours", not "running at this instant".
"""
from __future__ import annotations

import html
import re
import ssl
import time
from urllib.request import Request, urlopen

import certifi

from .models import LiftStatus, Reason, Snapshot, Status, stockholm_naive, to_stockholm

SOURCE = "skistar-public"
BASE_URL = "https://www.skistar.com/sv/vara-skidorter/are/vinter-i-are/vader-och-backar/"
AREA_PAGES = {
    "areby": "are-by",
    "bjornen": "bjornen",
    "duved": "duved-tegefjall",
    "hogzon": "hogzon",
}
LIFT_TYPES = {
    "Stolliftar": "chairlift",
    "Bygelliftar": "t_bar",
    "Knappliftar": "button",
    "Bergbanor": "funicular",
    "Rullband": "magic_carpet",
    "Kabinbanor": "cable_car",
    "Gondolliftar": "gondola",
}
USER_AGENT = "PeakPilot-prototype/0.1 (Smart Are Hackathon; lift status research)"

_TOKEN = re.compile(
    r'c-lpv-list__group-toggle-text">(?P<group>.*?)</span>'
    r'|<li class="c-lpv-list__item\b(?P<item>.*?)</li>',
    re.S,
)
_STATUS = re.compile(r'c-lpv-list__item-status--is-(?!info)([a-z-]+)"\s*>(.*?)</div>', re.S)
_HOURS = re.compile(r"(\d{1,2}):(\d{2})\s*[–-]\s*(\d{1,2}):(\d{2})")
_NUM = r"([-−]?\d+)"
_WEATHER = re.compile(
    rf"Topp\s+{_NUM}\s*°C\s+(\d+)\s*m/s\s+Vindbyar\s+(\d+)\s*m/s\s+"
    rf"Dal\s+{_NUM}\s*°C\s+(\d+)\s*m/s\s+Vindbyar\s+(\d+)"
)


def _text(fragment: str) -> str:
    fragment = re.sub(r"(?s)<script.*?</script>|<style.*?</style>|<svg.*?</svg>", " ", fragment)
    return re.sub(r"\s+", " ", html.unescape(re.sub(r"<[^>]+>", " ", fragment))).strip()


def _first(pattern: str, chunk: str) -> str:
    m = re.search(pattern, chunk, re.S)
    return _text(m.group(1)) if m else ""


def _reason(status: Status, text: str) -> Reason:
    if status is Status.OPEN:
        return Reason.NONE
    low = text.lower()
    if "pga" not in low:
        return Reason.UNKNOWN
    cause = low.split("pga", 1)[1]
    if "vind" in cause:
        return Reason.WIND
    if "tekn" in cause:
        return Reason.TECHNICAL
    return Reason.OTHER


def parse_lifts(page: str, area: str, timestamp: str) -> list[LiftStatus]:
    lifts: dict[str, LiftStatus] = {}
    lift_type = None
    for m in _TOKEN.finditer(page):
        if m.group("group") is not None:
            # Piste groups and the "Avvikelser" (deviations) group, which repeats lifts, map to None.
            lift_type = LIFT_TYPES.get(re.sub(r"\s*\(.*", "", _text(m.group("group"))))
            continue
        chunk = m.group("item")
        item = re.search(r"item=(l-\d+)", chunk)
        status_m = _STATUS.search(chunk)
        if not (lift_type and item and status_m):
            continue
        name = _first(r'c-lpv-list__item-name"[^>]*>(.*?)</div>', chunk)
        code = _first(r'lift-icon-text">(.*?)</div>', chunk)
        if not code:
            code_m = re.match(r"([A-ZÅÄÖ]+\d+)\b", name)
            code = code_m.group(1) if code_m else ""
        status_text = _text(status_m.group(2))
        hours = tuple(
            (f"{int(a):02d}:{b}", f"{int(c):02d}:{d}") for a, b, c, d in _HOURS.findall(status_text)
        )
        status = {"open": Status.OPEN, "closed": Status.CLOSED}.get(status_m.group(1), Status.ON_HOLD)
        label = _HOURS.split(status_text)[0].strip()
        lifts[item.group(1)] = LiftStatus(
            timestamp=timestamp,
            lift_id=item.group(1),
            code=code,
            name=name,
            area=area,
            lift_type=lift_type,
            status=status,
            reason=_reason(status, label),
            status_text=label,
            hours=hours,
            queue=_first(r'item-queue-status--[a-z]+">(.*?)</div>', chunk) or None,
            source=SOURCE,
        )
    return list(lifts.values())


def parse_weather(page: str) -> dict:
    text = _text(page)
    out: dict = {}
    w = _WEATHER.search(text)
    if w:
        v = [int(x.replace("−", "-")) for x in w.groups()]
        out = {
            "top_temp_c": v[0], "top_wind_ms": v[1], "top_gust_ms": v[2],
            "valley_temp_c": v[3], "valley_wind_ms": v[4], "valley_gust_ms": v[5],
        }
    condition = _first(r'c-lpv-info-weather__text">(.*?)</h5>', page)
    if condition:
        out["condition"] = condition
    for key, pattern in {
        "snow_depth_terrain_cm": r"Terräng\s+(\d+)\s*cm",
        "snow_depth_piste_cm": r"Pist\s+(\d+)\s*cm",
        "snow_24h_cm": r"Snö senaste 24h\s+(\d+)",
        "snow_72h_cm": r"Snö senaste 72h\s+(\d+)",
    }.items():
        m = re.search(pattern, text)
        if m:
            out[key] = int(m.group(1))
    return out


def parse_overview(page: str) -> tuple[dict, list[dict]]:
    summary = {}
    m = re.search(r"(\d+)\s*/\s*(\d+)\s*</span>\s*<span[^>]*>\s*Öppna liftar just nu", html.unescape(page))
    if m:
        summary = {"open_lifts": int(m.group(1)), "total_lifts": int(m.group(2))}
    notices = [
        {"text": _text(text), "published": _text(meta)}
        for text, meta in re.findall(
            r'c-alert__description">(.*?)</p>\s*<p class="c-alert__meta">(.*?)</p>', page, re.S
        )
    ]
    return summary, notices


def _get(url: str, timeout: float) -> str:
    request = Request(url, headers={"User-Agent": USER_AGENT, "Accept-Language": "sv"})
    # Python on Windows does not always find the system certificates.
    context = ssl.create_default_context(cafile=certifi.where())
    with urlopen(request, timeout=timeout, context=context) as response:
        return response.read().decode("utf-8", "replace")


def fetch_snapshot(timeout: float = 30, pause: float = 1.0) -> Snapshot:
    """Fetch the overview page and the four area pages (five requests in total)."""
    timestamp = to_stockholm(stockholm_naive().replace(microsecond=0)).isoformat()
    summary, notices = parse_overview(_get(BASE_URL, timeout))
    lifts: list[LiftStatus] = []
    weather: dict[str, dict] = {}
    for area, slug in AREA_PAGES.items():
        time.sleep(pause)
        page = _get(f"{BASE_URL}{slug}/SimpleView/", timeout)
        lifts += parse_lifts(page, area, timestamp)
        weather[area] = parse_weather(page)
    return Snapshot(SOURCE, timestamp, lifts, weather, notices, summary)
