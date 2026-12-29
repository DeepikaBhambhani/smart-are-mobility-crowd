# Smart Åre — Mobility & Crowd v1.0

A standalone, bilingual prototype focused exclusively on two modules: Smart Mobility and Crowd Planning. Independent demonstration, not an official municipal or transport service. The earlier five-module project is not part of this package.

## Team

| Who | What they built |
|---|---|
| [Deepika Bhambhani](https://github.com/DeepikaBhambhani) | The original Smart Åre app: design, mobility and crowd modules, scenario model, backend and accounts |
| [Vijay](https://github.com/Vijaykumaruba) | PeakPilot: SkiStar lift data, wind and lift closure model, lunch and staffing plans (`peakpilot-for-are/`) |
| [Kshyatisekhar Panda](https://github.com/kshyatisekhar-panda) | "When to go" advice for visitors, residents and businesses, opening without login, frontend structure |

## Start quickly

Install Docker with Compose. From this directory:

```bash
cp .env.example .env
docker compose up --build
```

Open http://localhost:8080. The app opens straight away, with no account needed. Use the language button to switch between English and Swedish. Signing in is optional and adds the server calculation and the chat endpoint. Docker stores accounts in a persistent named volume, so users can return after restarts.

### When to go

The panel at the top answers one question: when is it busy, and when should I go instead? Pick visitor, resident or business to get advice for that role. An hour counts as calm under 75% of the planning threshold, busy from there, and packed at or over it.

`frontend/src/forecast.js` shapes the sample scenario like the planned `GET /api/forecast` response, and `frontend/src/advice.js` turns that into advice. When the prediction engine is ready, replace `sampleForecast` with a call to it.

### Two modules

| Module | Functions |
|---|---|
| Smart Mobility | Shared area/day/weather/event scenario, hourly transport demand vs seats, peak seat gap, hypothetical additional shuttle departures, sortable fictional journey options by time, cost and emissions. |
| Crowd Planning | Shared area/day/weather/event scenario, hourly modeled visitor flow, illustrative threshold comparison, peak time, hours at or above the threshold, scenario insights. |

Every number is synthetic. The labels refer to generic areas around Åre, not validated route or venue locations. The thresholds are illustrative planning parameters, **not operational crowd capacity, safety limits, emergency guidance or actual forecasts**. No real-time sensors, driver tracking, public transport APIs, bookings or alerts are integrated. The planning assistant is rule-based by default.

## Direct local development (without Docker)

Node.js 22+ and Python 3.12+.

```bash
python -m venv .venv
source .venv/bin/activate
pip install -r backend/requirements-dev.txt
AUTH_COOKIE_SECURE=false python -m uvicorn backend.main:app --host 127.0.0.1 --port 8000
```

Windows PowerShell: activate with `.venv\Scripts\Activate.ps1`, set `$env:AUTH_COOKIE_SECURE='false'` and then run uvicorn. Only disable Secure cookies on local loopback.

In a second terminal:

```bash
cd frontend
npm ci
npm run dev
```

Open http://localhost:5173. Vite proxies /api to FastAPI. Use same-origin paths; leave VITE_API_BASE_URL unset. The frontend instantly computes a local scenario preview; **Calculate on server** submits the same settings to the authenticated FastAPI planner and displays its result. Both use the same synthetic dataset and integer rounding convention. The planning assistant calls the authenticated chat endpoint. 

## Scenario model

Data sources are the fictional inputs in data/demo.json (hourly profiles, baseline flows, thresholds, transit seats and travel options). Model assumptions:

- Each hourly flow = zone baseline × hourly profile × day factor × weather factor × (1 + event uplift). Each factor is represented as a percent and final values are rounded to the nearest positive integer.
- Estimated transit passenger demand is 45% of modeled visitors (rounded up).
- Each additional shuttle departure adds 45 seats/hour; a remaining seat gap is max(0, estimated demand − seats). Extra departures needed = ceiling(maximum gap / 45).
- Crowd utilization = modeled hourly flow / illustrative hourly planning threshold × 100. This is a **flow ratio, not occupancy or density**.
- Peak time is the earliest maximum; hours above threshold include equality.
- Journey comparison is a separate fictional example; it is not linked to the selected zone and contains no route geometry or current schedules.

No real capacity assessment, predictive AI, safety analysis or optimization is claimed.

## API

| Method | Path | Purpose |
|---|---|---|
| GET | /health | Application and optional inference configuration status |
| POST | /api/auth/register | Create account and session |
| POST | /api/auth/login | Authenticate |
| GET | /api/auth/me | Session identity |
| POST | /api/auth/logout | Revoke session |
| GET | /api/demo-data | Authenticated synthetic inputs |
| POST | /api/mobility-crowd/plan | Authenticated scenario calculation |
| POST | /api/chat | Authenticated module assistant |

Planner accepts `zone`: station/village/slopes; `day`: weekday/weekend/holiday; `weather`: normal/snow/mild; integer `event`: 0–100; integer `extra`: 0–10; `priority`: time/cost/carbon. Chat accepts domain mobility or crowd only, and language en or sv. API docs are available on localhost at http://localhost:8000/docs.

## Login and account storage

- Unique case-insensitive ASCII login ID (3–40 letters, digits, dots, underscores or hyphens).
- Salted scrypt password hashes; no plaintext passwords.
- SQLite database `runtime-data/auth.sqlite3` or Docker volume `auth-data`; not included in Git.
- Random eight-hour HttpOnly SameSite=Strict cookie, only token hash stored, revocable logout. Set AUTH_COOKIE_SECURE=true for HTTPS hosting.
- Basic per-peer login rate limiting and browser origin checks. Set exact trusted origins and disable new registration with AUTH_ALLOW_REGISTRATION=false as appropriate.
- This is prototype authentication; no account recovery, email verification, roles, MFA, production audit or penetration testing. Use HTTPS and a trusted production gateway, stronger per-user rate limits, privacy policy, recovery and retention controls before public use. Never put secrets into frontend environment settings. Deleting the volume deletes account data.

## Berget AI scaffold

Demo mode is default. The optional server-only OpenAI-compatible inference scaffold is not a verified live integration. Obtain provider credentials and verify the actual HTTPS API base and model in Berget documentation. Configure AI_MODE=berget, BERGET_API_BASE_URL, BERGET_MODEL, BERGET_API_KEY and INTERNAL_GATEWAY_TOKEN only on the backend, alongside a trusted authenticated gateway injecting the server-only header and rate/cost limiting. The included nginx deliberately strips the internal header; live inference remains blocked unless an appropriately configured trusted gateway is deployed. The assistant must not invent live information or be used for operational crowd safety. No secrets are supplied.

## GitHub and hosting

Create a new private repository, suggested name `smart-are-mobility-crowd`:

```bash
git init
git add .
git commit -m "Smart Åre Mobility & Crowd v1.0"
git branch -M main
git remote add origin https://github.com/YOUR-USERNAME/smart-are-mobility-crowd.git
git push -u origin main
```

The existing Actions workflow tests both builds and backend. GitHub Pages cannot host the login backend or database. It is disabled unless repository variable ENABLE_PAGES_DEMO=true is set. That optional static build intentionally bypasses authentication and only runs synthetic data. For real accounts, deploy Docker on an HTTPS-capable host with persistent storage, exact allowed origins, Secure cookies, restricted backend access, and backups. No actual GitHub upload or hosted deployment has been performed.

## Test

```bash
python -m pytest -q
cd frontend
npm test
npm run build
VITE_PUBLIC_DEMO=true npm run build
```

See docs/ARCHITECTURE.md and docs/TEST-RESULTS.md. Optional Playwright smoke tests require a Chromium executable. All test users are fictional. Do not enter real private data.
