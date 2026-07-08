# Battleship — Technical Report: Bugs & Challenges

**Project:** Battleship (Play vs AI) — React + Vite
**Live app:** https://battleship-nine-omega.vercel.app
**Repository:** https://github.com/lleomelo-collab/battleship

This report documents the most significant technical bugs and engineering
challenges encountered while building the game, and how each was diagnosed and
resolved. They span the three areas that drove most of the development effort:
**AI logic**, **React state management**, and **deployment**.

A more granular, chronological log of every fix lives in
[`BUGFIXES.md`](./BUGFIXES.md); this document is the curated, narrative summary.

---

## Summary table

| # | Area | Bug / Challenge | Severity | Status |
|---|------|-----------------|----------|--------|
| 1 | AI logic | AI state desync with adjacent in-line ships | Critical | Fixed |
| 2 | State management (React) | AI turn ran inside a `setState` updater → double-invoked under StrictMode | Critical | Fixed |
| 3 | AI logic / performance | Weak worst case — AI could fire at nearly every cell | Major | Fixed |
| 4 | Deployment | Deploy command appeared to "hang" with no output | Minor | Resolved |
| 5 | Security (supply chain) | Dev-toolchain vulnerabilities via outdated `esbuild` | Moderate | Fixed |

---

## 1. AI state desync when ships are placed adjacent and in line

**Area:** AI logic — game-state tracking
**Severity:** Critical

### Symptom
In automated simulation across thousands of games, ~7–8% of games showed the AI
performing far worse than its average — a bimodal "tail" of 80–100-shot games.
Instrumentation revealed the root signature: after some games the player board
was *fully sunk*, yet the AI still believed large ships were afloat
(its internal model held `remaining = [5, 4]` when nothing remained).

### Root cause
When a ship sank, the AI *inferred* which cells belonged to it by walking the
contiguous run of hits around the killing shot. When two ships sat **adjacent and
collinear** (e.g. a 5-cell and a 4-cell ship in the same row with no gap), that
contiguous run "absorbed" the neighbouring ship's hits. The AI then retired the
**wrong ship length** from its model and lost the trail on the still-wounded
neighbour, forcing a slow, blind re-hunt.

### Resolution
Rather than have the AI guess, the game now reports **exactly which ship was
destroyed** (its cells and length) on each sink. This is faithful to real
Battleship, where the defender announces "you sank my Battleship!". The AI
retires precisely that ship and keeps hunting the survivor.

### Result
Desync eliminated — **0 desyncs across 20,000 simulated games** — and the slow
tail of pathological games disappeared.

---

## 2. AI turn executed inside a React state updater (StrictMode double-invoke)

**Area:** State management (React) — surfaced during the UI polish pass
**Severity:** Critical

### Symptom
Every AI move was processed **twice**. The clearest tell was the battle log:
each enemy shot appeared as two identical lines (e.g. "Enemy fired: HIT" twice,
"Enemy sank your Battleship!" twice). The AI's internal memory was also advancing
twice per shot, risking target desync.

### Root cause
The entire AI turn — `fireAt`, `setAi`, `addLog`, and the turn/phase transitions —
was being executed **inside a `setPlayerBoard(prev => …)` updater function**.
React requires updater functions to be **pure**; React 18's StrictMode
intentionally invokes them twice in development specifically to surface hidden
side effects like these. Because the side effects lived inside the updater, every
setter fired twice.

```diff
- // ❌ side effects hidden inside a state updater (runs twice in StrictMode)
- setPlayerBoard(prev => {
-   const result = fireAt(prev, aiMove)
-   setAi(updateAi(...))
-   addLog(...)
-   setTurn('player')
-   return result.board
- })

+ // ✅ pure updater; side effects run once in the effect callback
+ const result = fireAt(playerBoard, aiMove)   // read from effect closure
+ setPlayerBoard(result.board)
+ setAi(updateAi(...))
+ addLog(...)
+ setTurn('player')
```

### Resolution
Moved the AI turn **out of the updater**. The `setTimeout` callback now reads
`playerBoard` from the effect closure (added to the dependency array) and calls
each setter once with a plain value. Updaters are kept pure.

### Result
Each AI shot is logged exactly once and the AI state advances once per move.
Verified in-browser (clean, alternating battle log) with no behavioural
regression; all 19 unit tests still pass.

---

## 3. Weak worst case — the AI could fire at nearly every cell

**Area:** AI logic / performance
**Severity:** Major (feel/quality)

### Symptom
The initial AI used a simple "hunt + target" strategy. Simulation showed a
reasonable average (~63 shots to win) but a **worst case of 100 shots** — i.e.
in some games it effectively fired at the whole board, which feels unintelligent
to a human opponent.

### Root cause
The hunt phase relied on a fixed checkerboard parity with **no notion of which
cells were most likely to contain a ship**. It had no model of the remaining
fleet's geometry.

### Resolution
Replaced it with a **probability-density AI**. For every ship still afloat, it
counts every legal position that ship could occupy on the current board and fires
at the **densest** (most-likely) cell. During blind hunting it also restricts
candidates to a diagonal lattice spaced to the smallest remaining ship, so no
shots are wasted on cells too small to ever hold a survivor.

### Result
Average dropped to **~45 shots, worst case ~66** across 20,000 simulated games —
a noticeably sharper, more "human-smart" opponent.

---

## 4. Deployment command appeared to hang with no output

**Area:** Deployment (Vercel CLI)
**Severity:** Minor (operational)

### Symptom
The first production redeploy via `npx vercel --prod` produced **zero output for
2+ minutes** — not even the CLI banner — making it look frozen.

### Root cause
The `vercel` CLI was **not installed** in the environment, so `npx` was silently
downloading and installing the package on first use before any command output
appeared. The lack of streamed progress made a normal (if slow) install look like
a hang.

### Resolution
Re-ran with an explicit, non-interactive invocation
(`CI=1 npx --yes vercel@latest --prod --yes --token "$VERCEL_TOKEN"`). With the
package cached, the deploy completed in ~10s. I verified success by confirming the
**live site served the same hashed JS bundle as the local production build**
(`index-<hash>.js`), proving the new code was actually shipped — not just that the
command exited 0.

### Result
Reliable, repeatable production deploys aliased to the stable public URL
(`battleship-nine-omega.vercel.app`).

---

## 5. Dev-toolchain security vulnerabilities (supply chain)

**Area:** Security — development dependencies only
**Severity:** Moderate

### Symptom
`npm audit` reported 5 vulnerabilities (1 critical, 1 high, 3 moderate) via an
outdated `esbuild` transitively pulled in by Vite 5 / Vitest 2.

### Resolution
Upgraded the toolchain to **Vite 7**, **Vitest 3**, and
`@vitejs/plugin-react` 5, then re-ran the full build and test suite to confirm no
regressions from the major-version bumps.

### Result
`npm audit` reports **0 vulnerabilities**; build and all 19 tests still pass.

---

## Engineering practices that caught these

- **Automated simulation at scale** — running the AI across 20,000 games turned
  rare, hard-to-reproduce bugs (#1, #3) into measurable, reproducible signals
  (average/worst-case shot counts, desync counts).
- **React StrictMode in development** — surfaced the impure-updater bug (#2)
  before it could cause intermittent production glitches.
- **Immutable game core + unit tests** — `fireAt` never mutates its input
  (enforced by a test), which kept state bugs contained and the React layer
  predictable.
- **Deploy verification by artifact, not exit code** — comparing the live bundle
  hash to the local build (#4) confirms the right code actually shipped.

---

*Quality gates at time of writing: ESLint clean · 19/19 unit tests passing ·
production build succeeds · `npm audit` 0 vulnerabilities.*
