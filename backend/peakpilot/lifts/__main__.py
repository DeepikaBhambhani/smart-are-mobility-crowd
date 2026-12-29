"""Lift-status tools: python -m backend.peakpilot.lifts {fetch,generate,simulate}"""

from __future__ import annotations

import argparse
from datetime import date, datetime
from pathlib import Path

from . import rules, skistar, synthetic
from .models import (
    AREAS,
    CATALOG_PATH,
    DATA_DIR,
    Snapshot,
    Status,
    area_availability,
    load_catalog,
    save_catalog,
    store_snapshot,
)


def _print_availability(snapshot: Snapshot) -> None:
    print(f"{'area':<18}{'running':>9}{'expected':>10}{'capacity':>10}  not running")
    for key, row in area_availability(snapshot.lifts).items():
        capacity = "-" if row["capacity_open_share"] is None else f"{row['capacity_open_share']:.0%}"
        reasons = ", ".join(f"{n} {r or 'none'}" for r, n in row["not_running_by_reason"].items())
        name = AREAS.get(key, "All areas")
        print(f"{name:<18}{row['lifts_open']:>9}{row['lifts_expected']:>10}{capacity:>10}  {reasons}")


def _fetch(args: argparse.Namespace) -> None:
    snapshot = skistar.fetch_snapshot()
    path = store_snapshot(snapshot)
    if args.update_catalog:
        save_catalog(snapshot)
    print(f"Saved {len(snapshot.lifts)} lifts to {path}")
    print(f"Skistar headline: {snapshot.summary}  notices: {snapshot.notices}")
    _print_availability(snapshot)


def _generate(args: argparse.Namespace) -> None:
    result = synthetic.generate(load_catalog(), args.start, args.end, args.seed)
    for path in synthetic.write_csv(result, DATA_DIR / "synthetic"):
        print(f"Wrote {path}")
    print(f"{len(result['events'])} status changes, {len(result['availability'])} availability rows")
    for area, row in synthetic.summarize(result).items():
        print(f"  {AREAS.get(area, 'All areas'):<18}{row}")


def _simulate(args: argparse.Namespace) -> None:
    snapshot = rules.simulate(load_catalog(), args.at, args.gust, tuple(args.close))
    print(
        f"Scenario {args.at:%Y-%m-%d %H:%M}, summit gust {args.gust} m/s, forced closed: {args.close or '-'}"
    )
    _print_availability(snapshot)
    for s in snapshot.lifts:
        if s.status is not Status.OPEN and s.reason.value in ("wind", "technical", "other"):
            print(f"  {s.code:<5}{s.name:<28}{AREAS[s.area]:<18}{s.reason.value}")
    if args.out:
        snapshot.save(args.out)


def main() -> None:
    parser = argparse.ArgumentParser(prog="python -m backend.peakpilot.lifts", description=__doc__)
    sub = parser.add_subparsers(dest="command", required=True)

    fetch = sub.add_parser("fetch", help="read today's status from Skistar's public pages")
    fetch.add_argument("--update-catalog", action="store_true", help=f"rewrite {CATALOG_PATH.name}")
    fetch.set_defaults(func=_fetch)

    generate = sub.add_parser("generate", help="write a synthetic season to data/synthetic")
    generate.add_argument("--start", type=date.fromisoformat, default=rules.SEASON_START)
    generate.add_argument("--end", type=date.fromisoformat, default=rules.SEASON_END)
    generate.add_argument("--seed", type=int, default=7)
    generate.set_defaults(func=_generate)

    simulate = sub.add_parser("simulate", help="what-if: lift status for a given summit gust")
    simulate.add_argument("--gust", type=float, required=True, help="summit gust in m/s")
    simulate.add_argument("--at", type=datetime.fromisoformat, default=datetime(2027, 2, 20, 12, 0))
    simulate.add_argument("--close", nargs="*", default=[], help="lift codes or ids to take out of service")
    simulate.add_argument("--out", type=Path, help="save the scenario snapshot as JSON")
    simulate.set_defaults(func=_simulate)

    args = parser.parse_args()
    args.func(args)


if __name__ == "__main__":
    main()
