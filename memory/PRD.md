# Tether — PRD

## Original Problem Statement
Mobile-first dystopian dating web app (Black Mirror aesthetic). The System assigns one match at a time. Strict dark theme. Latest expansion (v2) adds: full account system, AI-generated psychological calibration (untimed, written answers), 5 bottom tabs (Match / Dossier / Freedom / Profile / System AI chat), profile photo uploads to object storage, mocked social-graph connections, and a Freedom-of-Choice paywall.

## Architecture
- **Backend**: FastAPI + Motor (MongoDB async). JWT auth with httpOnly cookies. Emergent Object Storage for photos. Claude Sonnet 4.5 (via Emergent Universal Key + `emergentintegrations`) powers (1) calibration question generation and (2) the System chat persona.
- **Frontend**: React 19 + react-router-dom 7, framer-motion fade transitions, axios with credentials, JetBrains Mono / Courier monospace, dark dystopian theme with hairline borders.
- **Database collections**: `users`, `matches`, `calibration_answers`, `chat_messages`.

## Implementation Status (Feb 2026 — Iteration 4: v2 COMPLETE)

### Onboarding flow
- `/` Splash with HOLD-TO-BEGIN orb (1.4s hold)
- `/register` and `/login` (JWT email/password, bcrypt, httpOnly cookies)
- `/welcome` 4-rule briefing (calibration, assignment, verification, the system) + warning about compliance
- `/calibration` — **untimed AI-generated open-text questions** powered by Claude Sonnet 4.5. Each answered question persists. Back button retracts last answer. Counter is **optimistic** (race-fix applied iter 4). Finalize button appears after 5 answers.
- `/hold` 10-second mainframe terminal log; on completion, `/api/match/assign` selects from 6 mocked counterparts and sets 6h expiration. VIEW ASSIGNMENT routes to /app/match.

### App tabs (after onboarding)
- `/app/match` — live decrementing 6h countdown + match card with full stats + accept/decline (UI only, action wired stub)
- `/app/messages` (DOSSIER) — full system-generated psychological profile of counterpart (likes/dislikes, occupation, education, physical, system note, apex vectors locked unless apex)
- `/app/freedom` (FREEDOM) — paywall tab with Apex CTA ($24/mo, simulated), blurred candidate grid that unblurs after upgrade
- `/app/profile` — photo upload/delete to Emergent object storage, social connect (LinkedIn/YouTube/Instagram/Spotify/Twitter, all **MOCKED** returning fake insights + data-point counts), link to extend calibration
- `/app/system` — AI chat with The System using Claude Sonnet 4.5. Persistent history. Cold therapist/friend persona with full system prompt drawing on user's calibration + name + phase + tier
- `/app/settings` — account info, tier, compliance index, data & privacy disclosure, reset-calibration, sign out

### Backend endpoints
- Auth: POST `/api/auth/register|login|logout`, GET `/api/auth/me`
- User: PATCH `/api/users/me`
- Calibration: GET `/api/calibration/next-question` (Claude-generated), POST `/api/calibration/answer` (returns answered_count), GET `/api/calibration/answers`, DELETE `/api/calibration/answers/{id}`
- Match: POST `/api/match/assign`, GET `/api/match/current`
- Freedom: GET `/api/freedom/candidates`, POST `/api/billing/upgrade-apex`
- Chat: POST `/api/chat/send` (Claude), GET `/api/chat/history`, DELETE `/api/chat/history`
- Photos: POST `/api/photos/upload`, DELETE `/api/photos/{id}`, GET `/api/photos/{id}/raw?auth=<token>` (Emergent object storage)
- Social (MOCKED): POST `/api/social/connect`, DELETE `/api/social/{platform}`

### Verified (iteration 4)
- 24/24 backend pytest tests pass (auth, calibration, match, freedom/billing, social, chat, photos)
- E2E onboarding + 5-tab nav verified live via playwright
- Calibration race condition fixed (optimistic counter increments 0→1→2→3→4→5 reliably)
- Claude Sonnet 4.5 producing real psychological questions and in-character system chat replies

## Backlog / Next Steps (P0 → P2)

### P0 — Next iteration
- Real two-user pairing (websocket/realtime, replace mocked counterparts)
- Real Stripe billing for Apex (currently simulated)
- GPS date verification ("CO-PRESENCE DETECTED" geofence flow)
- Date scheduling + time-window expiration enforcement
- Post-date evaluation form (compatibility/comfort/trust/interest)

### P1
- Real OAuth for LinkedIn/YouTube/Instagram/Spotify/Twitter (currently MOCKED — replaces fake insights with real ingestion)
- Push notifications using the 20-event `system_notifications` JSON
- Real ID upload + face/liveness verification
- Admin / System operator dashboard
- Brute-force protection on /auth/login
- Token refresh endpoint

### P2
- Tether match history / "validated connection" archive
- Compliance score panel with violation tracking
- "Subject presence" indicator (online/idle/offline) on /app/match
- Corner crosshair / SYSTEM TIME clock atmospherics

## Files
- `/app/backend/server.py` — all endpoints + Claude integration
- `/app/backend/.env` — EMERGENT_LLM_KEY, JWT_SECRET, MONGO_URL, DB_NAME
- `/app/frontend/src/App.js` — routes (auth-gated + fade transitions)
- `/app/frontend/src/context/AuthContext.jsx` — JWT cookie auth state
- `/app/frontend/src/lib/api.js` — axios client (withCredentials:true)
- `/app/frontend/src/pages/Mandate.jsx, Auth.jsx, Welcome.jsx, Calibration.jsx, Hold.jsx, AppLayout.jsx`
- `/app/frontend/src/pages/tabs/{MatchTab, MessagesTab, FreedomTab, ProfileTab, SystemTab, SettingsTab}.jsx`
- `/app/frontend/src/components/{Shell, BottomNav}.jsx`
- `/app/frontend/src/index.css` — full theme + all component CSS
