# Verification — Mobility & PeakPilot

- Backend and PeakPilot tests (`python -m pytest -q` from the repository root): 53 passed. They cover the API, login and sessions, account roles and scoping, the zone planner, the lift-status reader, the lunch-demand model and the visitor-flow model.
- Frontend scenario unit tests: 6 passed (baseline, uplift, shuttle gap, route ranking, zones, lift-status scaling).
- Authenticated and public static Vite production builds succeeded.
- Browser check with Playwright against local FastAPI and Vite dev servers: signed in as the seeded municipality and business accounts and as a newly registered visitor; exercised wind presets, closing a lift, changing an assumption, Swedish, the stored Skistar status, and Smart Mobility with the latest lift status. No page errors, and no horizontal overflow at 390 px width.
- The Python zone planner with a lift factor was cross-checked against the PeakPilot zone flows for a 30 m/s scenario; they matched. The earlier cross-check of the JavaScript and Python planners over 729 combinations was not repeated; the JavaScript preview now has one unit test for lift-status scaling.
- Not done: fetching a new status from Skistar through the app (only the stored snapshots were used), building the Docker Compose images, running the GitHub Actions workflow, and calling the real Berget endpoint (only mocked inference is tested). `docs/browser-smoke.py` and `docs/browser-auth-smoke.py` were updated or left as they were but not executed.
- No real credentials, datasets or accounts were used.
