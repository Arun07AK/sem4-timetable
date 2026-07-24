# SEM5 Timetable — "Full Banger" UI Upgrade (approved 2026-07-24)

Three phases on top of the shipped Marker Edition. Single-file `index.html`, no frameworks,
no build step. Data pipeline (`resolveEntry`, `dayBlocks`, `3q1_timetable.json`) untouched.
All work verified locally (localhost + Chrome) before any deploy — deploy only on Arun's go.

## Phase 1 — Motion + juice (this phase)
- Screen transitions: View Transitions API (Chromium) with CSS fallback; landing ↔ app, today ↔ week.
- Timeline stagger on day switch; day rail gets a sliding ink indicator (persistent DOM, no re-render flicker).
- NOW card: progress bar fills continuously in real time (linear transition sized to remaining minutes), subtle sheen on live card.
- Bruno: blink loop, corner-buddy idle bob, walk-in on section load. All behind `prefers-reduced-motion`.
- Story share card: 9:16 PNG export of the selected day (marker styling + Bruno) for WhatsApp/Insta.
- Perf/cleanup: remove unused Firebase scripts + init, lazy-load html2canvas on demand, delete dead CSS (form/star-rating leftovers).

## Phase 2 — PWA + personalization
- `manifest.json` + Bruno icon + `sw.js` (app shell cache, timetable JSON stale-while-revalidate).
- Remembered section (skip landing, topbar switcher), optional name greeting, MST/EST countdown chip.
- Opt-in "class in 10 min" notification — fires only while app/PWA is open (no push server; UI says so).

## Phase 3 — Blackboard neon night theme
- `[data-theme=dark]` token overrides: chalkboard slate, glowing lime/pink chalk strokes, grain texture, WCAG-AA.
- 3-state toggle (Auto/Light/Dark) persisted; theme-color meta + PNG exports follow theme.

## Risks / notes
- View Transitions API Chromium-only → graceful CSS fallback.
- Firebase removal is the only live-code deletion (init-only, no reads/writes anywhere).
