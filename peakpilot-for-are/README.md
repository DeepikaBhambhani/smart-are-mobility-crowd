# PeakPilot for Åre

A prototype for the Smart Åre Hackathon "High-season planning" challenge. It shows restaurants and
cafés in Åre how lunch demand shifts between slope-side and village venues when ski lifts stop, and
turns that into food preparation and staffing advice.

## Run it

Requires Python 3.10 or later. There is nothing to install.

```
python -m peakpilot
```

Open http://127.0.0.1:8000, pick a date, then set the summit wind or select lifts to close.

## Visitor flow and shuttle seats

A second section of the dashboard shows hourly visitors from 08:00 to 17:00 in three zones (Åre
station area, village centre and ski access area), the shuttle seats they need, and how many extra
departures would cover any shortfall. It follows the same date and lift status as the lunch
forecast, and adds its own controls: weather, event uplift, extra shuttle departures per hour, and
how to rank an illustrative journey comparison (time, cost or emissions).

The zone data and formulas are ported from the Smart Åre Mobility & Crowd prototype
([DeepikaBhambhani/smart-are-mobility-crowd](https://github.com/DeepikaBhambhani/smart-are-mobility-crowd),
commit b287255). With no lift disruption the numbers match that prototype. The link to lift status
is an addition made here:

- The ski access area follows the share of lift capacity running in Åre By and Högzon.
- The village centre gains visitors as that capacity is lost, using the same village demand gain
  as the lunch model.
- The station area is not linked to lift status.

Other commands:

| Command | What it does |
| --- | --- |
| `python -m peakpilot.lifts fetch` | Read today's lift status from Skistar's public pages |
| `python -m peakpilot.lifts generate` | Rewrite the synthetic season in `data/synthetic` |
| `python -m peakpilot.lifts simulate --gust 24 --close Å22` | Lift status for a given summit gust and forced closures |
| `python -m unittest discover -s tests` | Run the tests |

## What is real and what is estimated

**Real**, read from Skistar's public "Väder och backar" pages for winter 2026/27: the 48 lifts with
their names, types, areas, opening hours and season dates ([data/are_lifts.json](data/are_lifts.json)),
and the lift status with wind and snow readings saved in [data/snapshots](data/snapshots), one file
per fetch. Only the public pages are read; `/api/lpv/`, which Skistar's robots.txt disallows, is not
used.

**Estimated**, not checked against any restaurant or operator data:

- The five venues, their baseline covers and seating are illustrative, not real businesses.
- Demand effects, spend, food cost and staffing figures (`DemandAssumptions` in
  [peakpilot/demand.py](peakpilot/demand.py)). They can be changed in the dashboard.
- Wind limits per lift type, area exposure, wind climate and fault rates (`Assumptions` in
  [peakpilot/lifts/synthetic.py](peakpilot/lifts/synthetic.py)).
- The season in [data/synthetic](data/synthetic) is generated from those estimates. Its closure
  frequencies are not evidence of how often lifts really stop.
- Everything in the visitor-flow section: zone baselines, the hourly profile, planning thresholds,
  shuttle seats and the journey options in [data/mobility_demo.json](data/mobility_demo.json), and
  the day, weather and seat factors in [peakpilot/mobility.py](peakpilot/mobility.py). These are
  fictional planning values. The thresholds are not crowd-safety or capacity limits.
- The visitor-flow section applies the lift status at lunch to every hour of the day, and visitors
  are not conserved between zones: the village gain is not capped by what the ski access area loses.

## Layout

- [peakpilot/lifts](peakpilot/lifts): lift-status schema, Skistar reader and synthetic generator.
  The snapshot JSON is the format an operator feed would deliver.
- [peakpilot/demand.py](peakpilot/demand.py): the rule-based lunch-demand model.
- [peakpilot/mobility.py](peakpilot/mobility.py): the visitor-flow and shuttle-seat model.
- [peakpilot/app.py](peakpilot/app.py) and [peakpilot/web](peakpilot/web): the server and dashboard.
