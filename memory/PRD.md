# Tether — PRD

## Original Problem Statement
Mobile-first dystopian dating web app (Black Mirror aesthetic). Strict dark theme: #000 background, #FFF text, #333 borders, #FF3333 warnings, monospace font. Authoritative "System" voice. Sequential 6-screen flow with mocked match, simulated paywall, simulated identity verification. Session-based state (no auth in v1).

## Architecture
- **Backend**: FastAPI + Motor (MongoDB async). Collections: `tether_sessions`, `tether_matches`. All routes prefixed with `/api`.
- **Frontend**: React 19 + react-router-dom 7, axios, JetBrains Mono / Courier monospace. Black Mirror dystopian theme with CRT scanline, dual-thumb biometric pad, terminal log animations.
- **Session state**: stored server-side in MongoDB, client tracks `tether_session_id` in localStorage. `SessionContext` (useCallback + useMemo) provides session/match state and mutations.

## Core Requirements (static)
- Strict aesthetic compliance (no rounded corners except biometric pad, no emojis, monospace everywhere)
- Single-direction flow — users cannot skip / browse / swipe
- Authoritative "System" voice in all copy

## User Persona
A user who wants to experience the dystopian satire of algorithm-assigned matchmaking — a single-user demo where The System guides them through psychological intake, calculation, biometric synchronization, and a Black-Mirror paywall.

## Implementation Status (Feb 2026 — Iteration 1: MVP COMPLETE)

### Screens Implemented (all 6)
1. **/ — The Mandate**: pulsing vertical white line, consent checkbox, [BEGIN INTERACTION] (disabled until checkbox checked).
2. **/identity — Absolute Identity Intake**: Legal Designation + Civil Ledger Index inputs, browser geolocation handshake button, 2.2s biometric scan loader on Validate.
3. **/calibration — Psychological Calibration**: 4 modules sequentially, 7-second per-module countdown with auto-random submit at 0, ALPHA/BETA trajectory buttons, "SYSTEM ANALYZING BEHAVIORAL TRAJECTORY" overlay between modules. Profile signature (NODE-CLASS-X) computed server-side.
4. **/hold — Algorithmic Calculation**: 12-second hardcoded terminal log (16 lines) + mainframe progress bar. Triggers `/api/session/{id}/assign-match` at completion which randomly selects from 3 mock counterparts.
5. **/sync — Synchronization Hub**: dual-node status header (ALPHA / BETA), biometric pad — must hold mouse/touch for 3 consecutive seconds; mock counterpart "pulses" 600ms after user starts. Early release triggers "COMPLIANCE BREAK DETECTED" desync overlay. Full hold → verifying overlay → success → /tethered. Sets `expiration_timestamp` = now + 6 hours.
6. **/tethered — Tethered Hub**: live decrementing countdown (DAYS:HH:MM:SS, ticks every second), assigned counterpart card (designation, compatibility, stability, risk, system note), 3 LOCKED paywall fields (Height / Financial Generation / Behavioral Volatility), [UPGRADE TO TETHER APEX] crimson pulsing button which simulates 1.4s payment → unlocks all 3 decrypted standard fields + 3 APEX-only psychological vectors. Terminate session button to purge and restart.

### Backend Endpoints
- `POST /api/session` — create new session (requires accord_accepted)
- `GET /api/session/{id}` / `PATCH /api/session/{id}` — read/update session
- `POST /api/session/{id}/assign-match` — assigns random mock counterpart, phase → SYNC
- `GET /api/session/{id}/match` — get assigned counterpart
- `POST /api/session/{id}/synchronize` — phase → TETHERED, sets 6h expiration
- `POST /api/session/{id}/upgrade-apex` — is_apex_tier = true

### Verified
- 17/17 backend pytest tests pass
- Full E2E flow Mandate → Tethered verified by testing agent (iteration 3)
- StrictMode compatibility confirmed (Hold timers tick correctly)
- localStorage persistence across hard refresh
- Auth-style redirect: direct /tethered without session → /

## Backlog / Next Steps (P0 → P2)

### P0 — Critical for v2
- Real two-user pairing (websocket/realtime presence + actual simultaneous biometric press)
- JWT or Emergent Google Auth login (so sessions survive across devices)

### P1 — Next features
- GPS date verification ("CO-PRESENCE DETECTED" geofence flow)
- Post-date evaluation form (compatibility/comfort/trust/interest sliders)
- Second-cycle expiration window (after first tether expires)
- Compliance score panel & violation tracking
- Stripe integration for real Apex tier billing

### P2 — Enhancements
- Push notifications using the provided `system_notifications` JSON (FCM/web push)
- Real ID upload + face/liveness verification
- Tether match history / "validated connection" archive
- Admin / System operator dashboard

## Files
- `/app/backend/server.py` — all endpoints + models
- `/app/frontend/src/App.js` — routes + RequireSession guard
- `/app/frontend/src/index.css` — theme tokens, biometric pad, scanline, paywall, decrypted fields
- `/app/frontend/src/context/SessionContext.jsx` — memoized state provider
- `/app/frontend/src/pages/{Mandate,Identity,Calibration,Hold,Sync,Tethered}.jsx`
- `/app/frontend/src/components/Shell.jsx` — Shell + Overlay components
