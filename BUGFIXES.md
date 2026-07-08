# Bug & Fix Log

A running log of every technical bug, compilation error, edge case, and security
issue found and fixed during development of the Battleship game. Newest first.

---

## 1. AI could occasionally fire at every cell (weak worst case)

- **Type:** Logic / performance bug in the AI opponent.
- **Symptom:** The first AI used a simple "hunt + target" strategy. Automated
  simulation over thousands of games showed an average of ~63 shots to win, but
  a **worst case of 100 shots** — i.e. in some games the AI essentially fired at
  the entire board, which feels unintelligent to a human player.
- **Root cause:** The hunt phase only used fixed checkerboard parity with no
  notion of which cells were *most likely* to hold a ship.
- **Fix:** Replaced it with a **probability-density AI** that, for every ship
  still afloat, counts every legal position it could occupy and fires at the
  densest cell. Added a diagonal-lattice restriction (spacing = smallest
  remaining ship) during blind hunting.
- **Result:** Average dropped to **~45 shots, worst case ~66** over 20,000
  simulated games.

## 2. AI state desync when ships were placed adjacent and in line

- **Type:** Critical logic bug (incorrect game-state tracking).
- **Symptom:** In ~7–8% of simulated games the AI performed far worse than
  expected (a bimodal "tail" of 80–100 shot games). Instrumentation showed that
  after some games the board was fully sunk, yet the AI still believed large
  ships were afloat (`remaining = [5, 4]` when everything was actually sunk).
- **Root cause:** When a ship sank, the AI *guessed* which cells belonged to it
  by walking the contiguous run of hits. When two ships sat adjacent and
  collinear, that run "absorbed" the neighbouring ship's hits — removing the
  wrong ship length from its model and losing the trail on the still-wounded
  neighbour, forcing a slow blind re-hunt.
- **Fix:** On a sink, the game now tells the AI exactly which ship was destroyed
  (its cells and length) — legitimate, since real Battleship announces "you sank
  my Battleship!". The AI retires precisely that ship.
- **Result:** Desync eliminated (0 desyncs over 20,000 games), and the slow tail
  disappeared.

## 3. Invalid board grid layout (CSS/JSX structure)

- **Type:** Rendering bug.
- **Symptom:** Coordinate labels (A–J, 1–10) and cells would not align into a
  proper grid.
- **Root cause:** Each row of cells was wrapped in a `div.board-row`, which broke
  the single CSS grid that also contains the column headers.
- **Fix:** Flattened the grid — the header row and every cell are direct children
  of one `display: grid` container (rows emitted via `React.Fragment`), so the
  `grid-template-columns` lines everything up.

## 4. Dev-toolchain security vulnerabilities (esbuild advisory)

- **Type:** Security (supply chain), dev-only.
- **Symptom:** `npm audit` reported 5 vulnerabilities (1 critical, 1 high, 3
  moderate) via an old `esbuild` pulled in by Vite 5 / Vitest 2.
- **Fix:** Upgraded to **Vite 7**, **Vitest 3**, and `@vitejs/plugin-react` 5.
- **Result:** `npm audit` reports **0 vulnerabilities**; build and tests still
  pass.

## 5. Double-fire / replay edge cases (handled defensively)

- **Type:** Edge cases (covered by tests).
- Firing at an already-targeted cell returns `invalid` and is ignored rather than
  corrupting state or wasting a turn.
- The game state is immutable: `fireAt` never mutates the board passed in
  (verified by a unit test), preventing subtle React state bugs.
- Random ship placement is guaranteed to terminate and never overlaps (verified
  over many trials).
- The AI never fires at a cell it has already fired at (verified over full-game
  simulations).

## 6. AI turn ran inside a setState updater → double-invoked under StrictMode

- **Type:** Critical logic bug (React anti-pattern), surfaced during the UI
  polish pass.
- **Symptom:** Every AI move was processed twice. The clearest tell was the
  battle log: each enemy shot appeared as two identical lines (e.g. "Enemy
  fired: HIT" twice, "Enemy sank your Battleship!" twice). The AI's internal
  memory (`setAi`) was also being advanced twice per shot, risking target
  desync.
- **Root cause:** The whole AI turn — `fireAt`, `setAi`, `addLog`,
  `setTurn`/`setPhase` — was executed **inside a `setPlayerBoard(prev => …)`
  updater**. React updater functions must be pure; React 18 StrictMode
  intentionally invokes them twice in development to flush out exactly this kind
  of hidden side effect, so all of those setters fired twice.
- **Fix:** Moved the AI turn out of the updater. The `setTimeout` callback now
  reads `playerBoard` from the effect closure (added to the dependency array)
  and calls each setter **once** with a plain value. Updaters stay pure.
- **Result:** Each AI shot is logged exactly once and the AI state advances once
  per move. Verified in-browser (clean alternating log) with no behavioural
  regression; all 19 unit tests still pass.

## 7. Edge-case audit during the premium UI redesign

- **Type:** Verification pass (no further defects found).
- Confirmed the enemy board is fully disabled during the AI's turn, so rapid or
  repeated clicks cannot queue extra shots or fire out of turn.
- Confirmed out-of-bounds ship previews resolve to "invalid" (no placement, no
  crash) and the keyboard rotate shortcut is bound only during setup.
- Confirmed win/lose detection fires on the sinking shot and the pending AI
  timer is cleared on "New Game"/unmount (no stray shot after a reset).
- Added `prefers-reduced-motion` handling so the new animations respect
  accessibility settings.
