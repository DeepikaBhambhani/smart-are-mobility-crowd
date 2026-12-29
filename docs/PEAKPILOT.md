# PeakPilot for Åre

PeakPilot is the planning engine behind the business and municipality views of Smart Åre. It
started as a prototype for the Smart Åre Hackathon "High-season planning" challenge. It shows how
lunch demand shifts between slope-side and village venues when ski lifts stop, turns that into food
preparation and staffing advice, and estimates hourly visitor flow and shuttle-seat demand per zone.

The Python package is in [peakpilot](../peakpilot). The FastAPI backend exposes it under
`/api/peakpilot` (see the main [README](../README.md)); the React frontend does not show it yet.

## Standalone dashboard

Until the React views exist, the original dashboard still runs on its own. It needs Python 3.10 or
later and nothing installed, and it has no login, so only run it locally. From the repository root:

```
python -m peakpilot --port 8001
```

Open http://127.0.0.1:8001, pick a date, then set the summit wind or select lifts to close. The
port is given because the default, 8000, is the one the FastAPI backend uses.

Other commands:

| Command | What it does |
| --- | --- |
| `python -m peakpilot.lifts fetch` | Read today's lift status from Skistar's public pages |
| `python -m peakpilot.lifts generate` | Rewrite the synthetic season in `data/synthetic` |
| `python -m peakpilot.lifts simulate --gust 24 --close Å22` | Lift status for a given summit gust and forced closures |
| `python -m unittest discover -s tests` | Run the PeakPilot tests without installing anything |

## Visitor flow and shuttle seats

PeakPilot estimates hourly visitors from 08:00 to 17:00 in three zones (Åre station area, village
centre and ski access area), the shuttle seats they need, and how many extra departures would cover
any shortfall. It follows the same date and lift status as the lunch forecast, with its own inputs:
weather, event uplift, extra shuttle departures per hour, and how to rank an illustrative journey
comparison (time, cost or emissions).

The zone data and formulas are those of the Smart Mobility planner in this repository, and the
backend's `/api/mobility-crowd/plan` endpoint now runs the same code
([peakpilot/mobility.py](../peakpilot/mobility.py)). With no lift disruption the two give the same
numbers. The link to lift status is PeakPilot's addition:

- The ski access area follows the share of lift capacity running in Åre By and Högzon.
- The village centre gains visitors as that capacity is lost, using the same village demand gain
  as the lunch model.
- The station area is not linked to lift status.

## What is real and what is estimated

**Real**, read from Skistar's public "Väder och backar" pages for winter 2026/27: the 48 lifts with
their names, types, areas, opening hours and season dates ([data/are_lifts.json](../data/are_lifts.json)),
and the lift status with wind and snow readings saved in [data/snapshots](../data/snapshots), one
file per fetch. Only the public pages are read; `/api/lpv/`, which Skistar's robots.txt disallows,
is not used.

**Estimated**, not checked against any restaurant or operator data:

- The five venues, their baseline covers and seating are illustrative, not real businesses.
- Demand effects, spend, food cost and staffing figures (`DemandAssumptions` in
  [peakpilot/demand.py](../peakpilot/demand.py)).
- Wind limits per lift type, area exposure, wind climate and fault rates (`Assumptions` in
  [peakpilot/lifts/synthetic.py](../peakpilot/lifts/synthetic.py)).
- The season in [data/synthetic](../data/synthetic) is generated from those estimates. Its closure
  frequencies are not evidence of how often lifts really stop.
- Everything in the visitor-flow model: zone baselines, the hourly profile, planning thresholds,
  shuttle seats and the journey options in [data/demo.json](../data/demo.json), and the day, weather
  and seat factors in [peakpilot/mobility.py](../peakpilot/mobility.py). These are fictional
  planning values. The thresholds are not crowd-safety or capacity limits.
- The visitor-flow model applies the lift status at lunch to every hour of the day, and visitors
  are not conserved between zones: the village gain is not capped by what the ski access area loses.
- Which zone a venue belongs to (`zone` on each venue in `peakpilot/demand.py`). Two of the five
  venues, in Björnen and Duved, are in no modelled zone.

## Layout

- [peakpilot/lifts](../peakpilot/lifts): lift-status schema, Skistar reader and synthetic generator.
  The snapshot JSON is the format an operator feed would deliver.
- [peakpilot/demand.py](../peakpilot/demand.py): the rule-based lunch-demand model.
- [peakpilot/mobility.py](../peakpilot/mobility.py): the visitor-flow and shuttle-seat model.
- [peakpilot/app.py](../peakpilot/app.py) and [peakpilot/web](../peakpilot/web): scenario assembly,
  plus the standalone server and dashboard.
- [backend/peakpilot_api.py](../backend/peakpilot_api.py): the authenticated, role-scoped API.
- [tests](../tests): PeakPilot's tests. `tests/fixtures` holds excerpts of Skistar's page HTML.
