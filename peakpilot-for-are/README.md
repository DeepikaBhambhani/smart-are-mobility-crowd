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

## Layout

- [peakpilot/lifts](peakpilot/lifts): lift-status schema, Skistar reader and synthetic generator.
  The snapshot JSON is the format an operator feed would deliver.
- [peakpilot/demand.py](peakpilot/demand.py): the rule-based lunch-demand model.
- [peakpilot/app.py](peakpilot/app.py) and [peakpilot/web](peakpilot/web): the server and dashboard.
