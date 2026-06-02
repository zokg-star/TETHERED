# Tether — PRD

## Original Problem Statement
Mobile-first dystopian dating web app (Black Mirror aesthetic). One match at a time, assigned by The System. v3 expands onboarding to be comprehensive (preferences, AI calibration, mini-games, photos, face scan) and reorganizes the app into 4 bottom tabs.

## Architecture
- **Backend**: FastAPI + Motor (MongoDB). JWT (httpOnly cookies) + bcrypt. Emergent Object Storage for photos. Claude Sonnet 4.5 (via Emergent LLM key) for calibration question generation, the System chat, and proactive opener generation.
- **Frontend**: React 19 + react-router-dom 7 + framer-motion fade transitions. JetBrains Mono / Courier monospace. Dark theme with hairline borders and CRT scanline.
- **Collections**: `users`, `matches`, `calibration_answers`, `chat_messages`.

## Implementation Status (Feb 2026 — Iteration 6: v3.1)

### What's new in this iteration
- **Distance unit**: `distance_km` → `distance_mi` across backend MOCK_MATCHES, freedom/match endpoints, and all frontend renders (Match tab, APEX tab, near-you teasers)
- **Media rights clause**: Section 14 added to splash Terms sheet — perpetual worldwide license to use likeness, biometric, calibration, chat, photos, and social-graph data in motion pictures, TV series, documentary, streaming, books, with right to license/sell to third parties (Netflix-style)
- **Socials hint**: Profile tab — explainer line above social-signal list: "Connecting your accounts helps the System learn more about you — your taste, rhythms, and patterns. Better data, better matches."
- **DATE SCHEDULING + SYSTEM GUIDANCE** (the meaty new feature):
  - Once a match is assigned, Match tab shows a "Schedule a meeting within 72 hours" directive
  - User proposes 3 time slots + location → mocked match auto-accepts one
  - Scheduled state: pre-date countdown + checklist + Claude-generated SYSTEM TIP referencing the match's profile (e.g. "Subject 03-K exhibits low tolerance for ambiguity. Confirm exact arrival time twenty minutes before.")
  - "I'M HERE" check-in (enabled 30 min before slot) → user_arrived_at set
  - Counterpart "arrives" 60s later (mocked) → 60-min interaction window timer begins
  - End-date button → if window met → evaluation form; if short → status=FAILED + compliance penalty (-8)
  - Evaluation form: 4 ratings (emotional/trust/comfort/interest) + reflection → mocked counterpart eval + Claude-free verdict: VALIDATED CONNECTION (+4 compliance) or TERMINATED
- **Onboarding resume**: RouteByPhase already handles this (user resumes at the page matching their `phase`)

### Backend endpoints added in v3.1
- `POST /api/date/propose` — propose 3 slots, mocked match auto-confirms one
- `GET /api/date/current` — fetches user's active date; auto-progresses to IN_PROGRESS after counterpart "arrives"
- `POST /api/date/checkin` — user's GPS arrival
- `POST /api/date/end` — ends date; computes if 60-min window met
- `POST /api/date/evaluate` — submits ratings, generates verdict
- `GET /api/date/guidance` — Claude-generated pre/in-date tip

### Verified
- All v3 endpoints still pass (26/26 backend tests from iter 5)
- New date flow tested end-to-end via curl: propose → schedule → guidance LLM response
- UI smoke-tested: Match tab shows date card (DATE LOCKED · SUN, FEB 15, 7:00 PM · CAFE), distance in miles, 4-tab bottom nav intact

## Backlog / Next Steps (P0 → P2) — deferred from this iter

### P0 — explicitly deferred (need keys / large scope)
- Real Stripe billing for APEX (test key exists in pod env — straightforward swap-in)
- Real face-match API (AWS Rekognition / Face++) — needs API key from user
- Real OAuth for socials — needs platform developer credentials
- Real two-user pairing via websockets — currently mocked
- Server-side refactor (server.py is now ~1080 lines)

### P1
- Pre-date confirmation notification (4h prior reminder)
- "Confirm meeting place" button that locks the location
- Post-date free-form chat between the two users (currently no in-app messaging)
- Real second-cycle scheduling after a VALIDATED CONNECTION

### P2
- Compliance score visualization & history
- Subject presence indicator (online/idle)
- Push notifications using the 20-event `system_notifications` JSON

## Files

### Onboarding flow (sequential, gated by `user.phase`)
1. `/` Splash — HOLD-TO-BEGIN orb (1.4s hold)
2. `/register` or `/login` — JWT email/password
3. `/welcome` — 4-rule briefing, location requested as system prompt (not its own page)
4. `/preferences` — 6 steps: gender, interested_in, looking_for, relationship_style, perfect-match description (open text), 3-5 key traits multi-select
5. `/calibration` — untimed AI-generated open-text psychological questions (5+ required, back-button supported)
6. `/games` — 3 mini-games: REACTION SPEED (avg ms over 3 trials), PATTERN MEMORY (level reached), VALUE SORT (drag-rank 6 traits)
7. `/photos` — min 2 photos uploaded to Emergent object storage
8. `/face-scan` — webcam liveness loop (center / blink / turn-head) + MOCKED face-match returning 91-98% confidence
9. `/hold` — 10s mainframe terminal + match assignment
10. `/app/match` — landed in the in-app shell

### App tabs (post-onboarding)
Bottom nav, left→right: **MATCH | APEX | SYSTEM | PROFILE**
- **MATCH** — photo carousel (3 portraits per match), full report (compatibility/stability/risk/education/physical), likes/dislikes, system note, deep vectors locked for non-apex, accept/decline actions, +**3 "OTHER SUBJECTS NEAR YOU" blurred teaser cards** for non-apex users (drives upgrade)
- **APEX** — paywall CTA with $24/mo plan + 6-candidate grid (blurred for standard, unblurred for apex), simulated upgrade
- **SYSTEM** — modern ChatGPT-style chat with Claude. Pill bubbles, suggestion chips, round send button, typing dots, CLEAR. Idle-aware: after 90s of silence the System pushes a **proactive opener** generated via `/api/system/proactive`
- **PROFILE** — account summary, photos grid, social connect/disconnect (mocked), extend-calibration link, DATA & PRIVACY sheet, SIGN OUT (moved here from top bar)

### Top bar (all in-app & onboarding pages)
- Left: `TETHER` + **breathing red compliance pulse** (red=healthy, amber=warning, fast=danger — reflects user.compliance_index)
- Right: phase tag (onboarding) / empty (in-app)
- Settings & logout icons **removed** — logout now lives in Profile tab

### Backend endpoints added in v3
- `POST /api/onboarding/face-verify` — mocked (requires ≥1 photo), 91-98% confidence
- `POST /api/onboarding/game-score` — `{game, score}`, flips `onboarding.games_done` when all 3 recorded
- `POST /api/system/proactive` — Claude-generated re-engagement opener

### User model added fields
`gender`, `interested_in`, `looking_for`, `perfect_match_description`, `key_traits[]`, `values_ranking[]`, `relationship_style`, `is_limited`, `onboarding{ preferences_done, calibration_done, games_done, photos_done, face_verified }`, `game_scores{ reaction, memory, value_sort }`

### Verified (iteration 5)
- **26/26 backend pytest tests pass** (11 new v3 + 15 v2 regression)
- Full E2E onboarding (preferences → calibration → games → photos → face-scan → hold → match) verified live
- 4-tab navigation in new order works
- System chat modernized, proactive opener wired
- Compliance pulse visible across all pages (testid contract restored in iter 5 fix)

## Backlog / Next Steps (P0 → P2)

### P0 — Next iteration
- Real two-user pairing (websocket, replace mock pool)
- Real Stripe billing for APEX (currently simulated)
- GPS date verification + date scheduling + post-date evaluation forms
- Real face-match API (AWS Rekognition/Face++)

### P1
- Real OAuth for LinkedIn/YouTube/Instagram/Spotify/Twitter (currently MOCKED)
- Brute-force protection on /auth/login
- Token refresh endpoint
- Push notifications using the 20-event `system_notifications` JSON
- Onboarding resume: detect partial completion and route user back to correct step
- Server refactor: split `server.py` (currently 802 lines) into routers per domain

### P2
- Compliance score panel + violation tracking
- "Subject presence" indicator (online/idle) on /app/match
- Match history / "validated connection" archive

## Files
- `/app/backend/server.py` — all endpoints + Claude integration
- `/app/backend/.env` — EMERGENT_LLM_KEY, JWT_SECRET, MONGO_URL, DB_NAME, FRONTEND_URL
- `/app/frontend/src/App.js` — routes (auth + phase routing + fade transitions)
- `/app/frontend/src/context/AuthContext.jsx`
- `/app/frontend/src/lib/api.js`
- `/app/frontend/src/pages/{Mandate, Auth, Welcome, Preferences, Calibration, Games, PhotoStep, FaceScan, Hold, AppLayout}.jsx`
- `/app/frontend/src/pages/tabs/{MatchTab, ApexTab, SystemTab, ProfileTab}.jsx`
- `/app/frontend/src/components/{Shell, BottomNav, CompliancePulse}.jsx`
- `/app/frontend/src/index.css` — full theme + all component styles
