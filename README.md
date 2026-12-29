# Smart Åre

A crowd forecast for Åre. It shows how busy the next days will be, which lifts the wind may stop, and how many staff and lunches a restaurant should plan for.

Built at the [Smart Åre Hackathon](https://2hero.dev/hackathons/smart-are-hackathon) for Åre kommun's challenge High-season planning: "How might we help all of Åre see the peak coming?"

[![First slide of our presentation](docs/presentation-cover.png)](https://kshyatisekhar-panda.github.io/smart-are-presentation/)

[Open the presentation](https://kshyatisekhar-panda.github.io/smart-are-presentation/)

## The app

![The High-season planning page](docs/screenshot.png)

### What it does

**High-season planning.** Choose who you are and a day. You get the busiest hours and what to do about them.

- **Visitors and residents** see when to go and where to park.
- **My business** gets a lunch plan for one restaurant: guests, staff and food. There are five examples to choose from, and the crowd forecast follows the area the restaurant is in.
- **Municipality** sees all areas and all restaurants at once, with a short list of things to do, such as when to plan extra ski buses.

"What if" shows the same day with strong wind or a storm, or with lifts you stop yourself. This is what the municipality sees when a storm may stop the big lifts:

![The municipality view in a storm](docs/municipality.png)

**The next 7 days.** How busy each day gets, the wind, and why a day stands out, such as New Year's Eve.

**Lifts.** Today's status comes from SkiStar, and the page asks again every 10 minutes. For other days it shows which lifts the wind may stop, and what is stopped right now.

**How we count.** The busy weeks this winter, the rules behind the numbers, and what is real and what is a guess.

**Parking and roads.** When parking in Åre village may be full, where it is free, which ski bus to take and when the last one goes back. It also points out the days when many people arrive or go home.

The app is in English and Swedish. You do not need an account.

## Where the numbers come from

| Number | Source |
|---|---|
| Lifts, opening hours, season dates, lift status today | SkiStar's public pages |
| Wind and temperature, about ten days ahead | [SMHI's open data](https://www.smhi.se/data) |
| Which lifts may stop on later days | Our estimate from SMHI's wind |
| School holidays | Swedish and Norwegian school calendars for winter 2026/27 |
| Parking rules and ski bus times | [SkiStar](https://skistar.com/en/ski-destinations/are/winter-in-are/services/ski-bus/). Bus times cover 18 December to 13 March |
| How busy it gets, and when parking is full | Our estimate. 100% is the busiest hour of a normal weekend day |
| Restaurants | Made up for the demo |

The estimates are simple rules, not a trained model. [How it works](docs/ARCHITECTURE.md) explains them.

## Run it

With Docker:

```bash
cp .env.example .env
docker compose up --build
```

Open http://localhost:8080.

Without Docker, you need Python 3.12 and Node.js 22.13 or later. Start the backend:

```bash
python -m venv .venv
source .venv/bin/activate        # Windows: .venv\Scripts\Activate.ps1
pip install -r backend/requirements-dev.txt
python -m uvicorn backend.main:app --port 8000
```

Then the frontend, in a second terminal:

```bash
cd frontend
npm ci
npm run dev
```

Open http://localhost:5173.

## Check your changes

```bash
ruff check . && ruff format --check . && pytest
cd frontend && npm run lint && npm test && npm run build
```

`ruff format .` and `npm run format` fix the formatting. The scripts in `e2e` click through the running app, and `sign_in.py` needs `VITE_QUESTIONS=on`. They need `pip install playwright` and `playwright install chromium`.

## Project layout

```text
backend/
  main.py          API routes
  auth.py          accounts and sessions
  assistant.py     topic and tips for the chat
  berget.py        calls Berget AI
  peakpilot/       the forecast: lifts, crowds, lunch and wind
  tests/
frontend/src/
  App.jsx          the page
  useScenario.js   loads the data
  components/
data/              lift catalogue, demo numbers, saved lift status
docs/              how it works
e2e/               browser checks
```

## Berget AI

The page has a question box that is switched off. Run the frontend with `VITE_QUESTIONS=on` to show it, together with sign in. Signing in over plain HTTP also needs `AUTH_COOKIE_SECURE=false` on the backend. The box answers from the numbers on the page, and for signed in users it can use Berget AI instead. Set `AI_MODE=berget` and the other values in [.env.example](.env.example).

The backend only accepts these calls through a gateway that adds the header `X-Internal-Gateway-Token`. The included nginx removes that header, so you need your own gateway in front. We have only tested this with a fake reply.

## Before real use

- Replace the made-up numbers with real counts, such as lift pass scans and restaurant sales. A restaurant could start by typing in its own.
- Add HTTPS, password recovery and a privacy policy.

## Team

Deepika Bhambhani, Vijay and Kshyatisekhar Panda.
