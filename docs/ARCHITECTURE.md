# How it works

```mermaid
flowchart LR
  S[SkiStar] --> L[lifts]
  W[SMHI] --> L
  H[School holidays] --> Y[days]
  Y --> C[mobility: how busy]
  Y --> D
  L --> C
  L --> D[demand: lunch and staff]
  C --> N[scenario: one answer per day]
  D --> N
  N --> A[API] --> P[React pages]
  P -. signed in, optional .-> B[Berget AI]
```

## Backend

All in `backend/peakpilot`:

| File | Job |
|---|---|
| `lifts/skistar.py` | Reads lift status from SkiStar's public pages |
| `lifts/rules.py` | Season, opening hours and wind limits for each lift |
| `lifts/synthetic.py` | Makes up a season of lift status, for trying out forecasts. The app does not use it |
| `live.py` | Today's lift status, saved in case SkiStar is down |
| `smhi.py` | Wind forecast by day |
| `days.py` | School holidays, public holidays and travel days, and how busy they make each area |
| `mobility.py` | How busy each hour is |
| `demand.py` | Lunch guests, food and staff |
| `scenario.py` | Puts it all together for one day or the next seven |

`python -m backend.peakpilot.lifts --help` lists the lift tools.

## Rules

- **Visitors per hour** = area × hour × type of day × weather × event.
- **Type of day:** a weekday is 80, a weekend day 100 and a full school holiday 130. Smaller holidays land in between. New Year and travel days move people between the areas.
- **Parking** may be full from the first hour the village or the slopes reach 100, the busiest hour of a normal weekend day.
- **Wind:** the summit is counted as 1.8 times SMHI's gust. A lift may stop when the gust that reaches it passes the limit for its type.
- **Stopped lifts:** the ski area loses visitors when lifts in Åre By and Högzon stop, and the village gains some of them. Lunch guests move the same way.
- **Today** always follows SkiStar. The app never changes a lift's status.

The numbers behind the rules are our estimates. They are marked in the code, and the lunch ones can be changed on the page.

## API

| Method | Path | Returns |
|---|---|---|
| GET | `/api/config` | Areas, season dates and the estimates |
| GET | `/api/scenario` | All numbers for a date, wind and closed lifts |
| GET | `/api/week` | How busy the next seven days look |
| GET | `/api/forecast` | SMHI's wind by day, loaded at most once an hour |
| GET | `/api/live` | SkiStar's lift status. `refresh=true` loads it again, at most every 10 minutes |
| POST | `/api/chat` | An answer to a question, for signed in users |
| POST | `/api/auth/register`, `/login`, `/logout` | Accounts |
| GET | `/api/auth/me` | Who is signed in |

Passwords are stored as salted scrypt hashes in SQLite.

## Frontend

`useScenario.js` loads the data and holds the choices. `App.jsx` puts the page together from `components`. `advice.js`, `forecast.js`, `parking.js`, `municipality.js`, `venues.js` and `assistant.js` turn numbers into sentences in English and Swedish, and have no React in them, so they are easy to test.
