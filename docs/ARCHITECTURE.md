# Architecture — Smart Åre Mobility & PeakPilot

```mermaid
flowchart TD
 U[User] --> A[Login / Register]
 A --> F[FastAPI Auth with roles]
 F --> DB[(SQLite accounts, roles, venue links and revocable session hashes)]
 U -->|visitor, business, municipality| M[React Smart Mobility]
 U -->|business, municipality| PP[React PeakPilot views]
 M --> S[Local preview model]
 S --> D[Fictional zone data JSON]
 M -->|Authenticated calculate| P[FastAPI zone planner]
 PP -->|Authenticated, scoped by role| PA[FastAPI PeakPilot API]
 P --> E[peakpilot package: lift status, lunch demand, zone flow]
 PA --> E
 E --> D
 E --> L[Lift catalogue and Skistar snapshots]
 M -->|Authenticated assistant| R[Rule-based assistant]
 R -. Optional protected gateway .-> B[Berget inference scaffold]
```

React/Vite/Tailwind runs both modules. Visitors get Smart Mobility. Business and municipality accounts also get PeakPilot: a business sees the venues linked to its account and the zones they are in, the municipality sees every venue and zone. The role check is on the server; the frontend only decides which pages to show.

One Python package, `peakpilot`, does the calculations for both modules. The zone planner behind Smart Mobility and the zone flows in PeakPilot run the same code, and the JavaScript preview in the frontend mirrors its integer arithmetic. Smart Mobility can scale a zone's flow by the latest Skistar lift status; PeakPilot lets the user set the date, summit wind and closed lifts.

Accounts alone are persisted, not scenarios or chat history. Bundled scenario values are public synthetic inputs. Lift names, hours and the stored status snapshots come from Skistar's public pages; everything else is fictional or estimated (see PEAKPILOT.md).

The functional app defaults to login. Optional GitHub Pages mode explicitly bypasses login, shows only Smart Mobility with local calculations and the demo assistant, and is not a security boundary. Production requires HTTPS and secure hosting, a real validated data pipeline, privacy governance, identity hardening, monitoring and independent validation. No real-world crowd safety or transport service guarantee is made.
