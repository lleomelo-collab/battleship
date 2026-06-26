# Battleship — End-to-End Test Report

**Result: ALL TESTS PASSED.** The game was exercised in-browser against the AI, covering ship placement, firing, hit/sink detection, AI offense, and game reset. Unit tests (19) also pass, lint is clean, and `npm audit` reports 0 vulnerabilities.

Tested at `http://127.0.0.1:5173/` (Vite dev server) on Chrome.

---

## 1. Setup phase loads cleanly

The app opens in the ship-placement phase with the fleet tray, action buttons (Rotate / Randomize / Reset / Start Battle), and a labelled 10×10 board.

![Setup phase](/home/ubuntu/screenshots/ss_64ca1806.png)

## 2. Manual placement with hover preview

Hovering the board shows a live placement preview (Carrier spanning A1–E1). Pressing **R** rotates the next ship (button toggled to "Rotate (V)").

![Hover preview](/home/ubuntu/screenshots/ss_53963060.png)

## 3. Randomize fills a valid fleet

After placing the Carrier manually, **Randomize** placed the full 5-ship fleet (17 cells) without overlaps and enabled **Start Battle** ("Fleet ready").

![Fleet ready](/home/ubuntu/screenshots/ss_ec748e12.png)

## 4. Battle: hits, sinks, and AI offense

Firing at enemy waters registers hits/misses. The player sank the enemy **Battleship** (D1–G1, ✕). The AI hunts on a diagonal lattice, then locked onto and **sank the player's Carrier** (G column). Both fleet panels and the battle log update correctly.

![Battle with hits and sinks](/home/ubuntu/screenshots/ss_77b677c6.png)

## 5. New Game resets to setup

**New Game** clears both boards and returns to a clean placement phase.

![Reset to setup](/home/ubuntu/screenshots/ss_10f1b445.png)

---

## Automated checks

| Check | Command | Result |
|-------|---------|--------|
| Unit tests | `npm test` | 19 passing, 0 failing |
| Lint | `npm run lint` | clean |
| Build | `npm run build` | success |
| Security | `npm audit` | 0 vulnerabilities |

---

# Premium UI redesign — verification pass

Re-tested on the **live Vercel deployment** (https://battleship-nine-omega.vercel.app)
after the dark-theme redesign and edge-case hardening. **All checks passed.**

## 6. Premium setup phase

Refined dark theme: deeper navy gradient background, glass panels, gradient
title, glowing primary button, cleaner spacing and type hierarchy.

![Premium setup phase](/home/ubuntu/screenshots/ss_b998fb52.png)

## 7. Distinct hit / miss visuals

Hits render as a red gradient tile with a ✕ and an impact animation; misses
render as dim splash dots. The battle log now records each shot exactly once
(see bug #6 below).

![Hits and misses](/home/ubuntu/screenshots/ss_b9948620.png)

## 8. Edge cases verified

- **Re-clicking an already-fired cell is a no-op** — no extra log entry, no
  wasted turn, no state corruption.
- **New Game** resets fully to a clean setup phase.
- Enemy board is disabled during the AI's turn (no out-of-turn / rapid-click
  shots).

![Reset to setup](/home/ubuntu/screenshots/ss_99d886c5.png)

## Bug fixed this pass

**#6 — AI turn ran inside a `setState` updater, double-invoked under StrictMode.**
Every enemy move was processed twice (the battle log showed each enemy shot
twice, e.g. "Enemy sank your Battleship!" ×2) and the AI's memory advanced twice
per shot. Fixed by moving the AI turn out of the updater so each setter runs
once. Verified in-browser: the log now alternates one line per shot. Full
write-up in `BUGFIXES.md`.
