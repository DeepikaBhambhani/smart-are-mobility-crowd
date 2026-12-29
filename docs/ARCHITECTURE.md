# Architecture — Smart Åre Mobility & Crowd

```mermaid
flowchart TD
 U[User] -. Optional .-> A[Login / Register]
 A --> F[FastAPI Auth]
 F --> DB[(SQLite accounts and revocable session hashes)]
 U --> M[React Smart Mobility]
 U --> C[React Crowd Planning]
 M --> S[Shared scenario state and preview model]
 C --> S
 S --> D[Fictional data JSON]
 S -->|Authenticated calculate| P[FastAPI scenario planner]
 P --> D
 M -->|Authenticated assistant| R[Two-domain rule-based assistant]
 C --> R
 R -. Optional protected gateway .-> B[Berget inference scaffold]
```

React/Vite/Tailwind runs both modules. The same scenario is shared while switching between modules so the effects of day, area, weather and event assumptions are directly comparable. The planner provides reproducible hourly flow, demand, seats and gap calculations; the server endpoint requires a valid session. Accounts alone are persisted, not scenario or chat history. Bundled scenario values are public synthetic inputs.

The app opens without login and calculates scenarios in the browser. Signing in is optional and enables the server calculation and chat endpoints, which still require a session. Optional GitHub Pages mode hides sign in completely. Production requires HTTPS and secure hosting, a real validated data pipeline, privacy governance, identity hardening, monitoring and independent validation. No real-world crowd safety or transport service guarantee is made.
