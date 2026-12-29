# Verification — Mobility & Crowd v1.0

- Frontend scenario unit tests: 5 passed (baseline, uplift, shuttle gap, route ranking, zones).
- Backend API, login/session and scenario tests: 21 passed.
- Authenticated and public static Vite production builds succeeded.
- JavaScript and Python planners cross-checked against the same 729 scenario combinations; results matched.
- Browser smoke checks are included; not executed because installed Chromium launcher lacks its binary. Docker CLI not available, so Compose was not built.
- GitHub Actions workflow not run on GitHub; real Berget endpoint not called (only mocked inference tested).
- No real credentials, datasets or accounts were used.
