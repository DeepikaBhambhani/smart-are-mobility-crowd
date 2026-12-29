# Smart Åre

Smart Åre helps all of Åre see the peak coming. It is a crowd forecast for businesses, residents and visitors: how busy each hour gets, how many staff and lunches a restaurant needs, whether there are enough shuttle seats, and what changes when wind stops the lifts.

It answers Åre kommun's challenge High-season planning, and adds a page for getting around in Åre.

Made by Deepika Bhambhani, Vijay and Kshyatisekhar Panda at the Smart Åre Hackathon.

## Pages

| Page | What it shows |
|---|---|
| High-season planning | Pick visitor, resident or business and get the busiest hours and what to do. Businesses also see lunch guests, food and staff for five example restaurants |
| Getting around | Seats needed and seats available each hour, how many extra shuttles would help, and ways to travel |

Pick one of the next 7 days or any date in the season, and every page updates. SkiStar runs the lifts, so today's lift status always comes from them and nobody can change it in the app. For later days the app only says which lifts may stop, based on SMHI's wind. "What if" shows a strong wind or a storm as an example. The app is in English and Swedish.

## What is real

- **Real:** the 48 lifts, their opening hours and season dates, and the lift status, all from SkiStar's public pages. The wind forecast for the next ten days or so, from [SMHI's open data](https://www.smhi.se/data).
- **Made up:** seats, travel times and prices, and the restaurants.
- **Guessed:** how much windier the summit is than SMHI's forecast (we count with 1.8 times), how lifts react to wind and how guests move when lifts stop. You can change the lunch guesses on the page.

How busy it gets is an estimate, not a count. 100% is the busiest hour of a normal weekend day, and holidays, weather, events and stopped lifts move it up or down. The base numbers behind it are made up, so replace them when real counts are available, such as lift pass scans.

## Run it

With Docker:

```bash
cp .env.example .env
docker compose up --build
```

Open http://localhost:8080.

Without Docker you need Python 3.12 and Node.js 22:

```bash
python -m venv .venv
source .venv/bin/activate        # Windows: .venv\Scripts\Activate.ps1
pip install -r backend/requirements-dev.txt
python -m uvicorn backend.main:app --port 8000
```

In a second terminal:

```bash
cd frontend
npm ci
npm run dev
```

Open http://localhost:5173. To try sign in without HTTPS, set `AUTH_COOKIE_SECURE=false` before you start the backend.

## Test

```bash
python -m pytest -q
cd frontend && npm test && npm run build
```

`docs/browser-smoke.py` and `docs/browser-auth-smoke.py` click through the running app with Playwright.

## How the numbers work

- Visitors per hour = area baseline × hour × day × weather × event.
- 45% of visitors need a shuttle seat. Each extra shuttle adds 45 seats.
- On later days, a lift may stop when the gust that reaches it passes the limit for its type.
- When lifts in Åre By and Högzon stop, the ski area loses visitors and the village gains some of them.

The code is in `backend/peakpilot`. Lift tools: `python -m backend.peakpilot.lifts --help`.

## API

| Method | Path | What it does |
|---|---|---|
| GET | /api/config | Areas, season dates and the guesses |
| GET | /api/scenario | All numbers for a date, wind and closed lifts |
| GET | /api/week | How busy the next seven days look and which lifts may stop |
| GET | /api/forecast | SMHI's wind forecast by day, loaded at most once an hour |
| GET | /api/live | Latest SkiStar status. `refresh=true` loads a new one, at most every 10 minutes |
| POST | /api/chat | Assistant for signed in users |
| POST | /api/auth/register, login, logout | Accounts |

## Accounts and Berget AI

Nobody has to sign in. Accounts exist for the Berget AI assistant, which is off by default. Without it, the assistant answers from the numbers on the page.

To turn Berget on, set `AI_MODE=berget`, `BERGET_API_BASE_URL`, `BERGET_MODEL`, `BERGET_API_KEY` and `INTERNAL_GATEWAY_TOKEN` on the backend. The backend only accepts chat calls with the header `X-Internal-Gateway-Token`, and the included nginx removes that header, so a gateway in front has to add it. This has only been tested with a fake Berget reply.

Passwords are stored as salted scrypt hashes in SQLite. Before real use, the app needs HTTPS, password recovery and a privacy policy.
