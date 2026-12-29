# How Smart Åre fits together

```mermaid
flowchart LR
  S[SkiStar public pages] --> L[Lift status]
  L --> M[Model: lifts, visitors, lunch]
  D[data/demo.json] --> M
  W[SMHI wind forecast] --> P
  M --> A[FastAPI /api/scenario]
  A --> P[React pages]
  P --> Q[Assistant]
  Q -. signed in, optional .-> B[Berget AI]
```

- `backend/peakpilot/lifts` reads SkiStar and works out which lifts run in a given wind.
- `backend/peakpilot/smhi.py` reads SMHI's forecast. The page uses its wind for the chosen date unless someone sets the wind by hand.
- `backend/peakpilot/mobility.py` works out how busy each hour is and the shuttle seats needed.
- `backend/peakpilot/demand.py` works out lunch guests, food and staff.
- `backend/peakpilot/scenario.py` puts these together into one answer for a date.
- `frontend/src` shows the answer. All text lives here, in English and Swedish.
