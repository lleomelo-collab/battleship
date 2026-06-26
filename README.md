# Battleship — Play vs AI

A clean, modern, single-page Battleship game where you play online against a
smart AI opponent. Built with React + Vite.

## Features

- **Classic 10×10 Battleship** with the standard 5-ship fleet (Carrier,
  Battleship, Cruiser, Submarine, Destroyer).
- **Manual or random ship placement** — drag-free click-to-place with a live
  preview, rotate with the **R** key or the Rotate button, or hit **Randomize**.
- **Smart AI opponent** using a probability-density targeting strategy (the
  approach expert players use). It hunts efficiently and finishes off wounded
  ships — averaging ~45 shots to win across 20,000 simulated games.
- **Polished UI**: hit/miss/sunk feedback, per-ship fleet status, a live battle
  log, and a win/lose overlay.
- **Fully unit-tested** game logic and AI (Vitest).

## Getting started

```bash
npm install
npm run dev      # start the dev server (http://localhost:5173)
```

## Scripts

| Command            | What it does                          |
| ------------------ | ------------------------------------- |
| `npm run dev`      | Start the Vite dev server             |
| `npm run build`    | Production build into `dist/`         |
| `npm run preview`  | Preview the production build locally   |
| `npm test`         | Run the unit test suite (Vitest)      |
| `npm run lint`     | Lint with ESLint                      |

## How to play

1. Place your five ships on **Your Waters** (click to place, `R` to rotate), or
   press **Randomize**. Then press **Start Battle**.
2. Click cells on **Enemy Waters** to fire. Red ✕ = hit, dot = miss.
3. You and the AI alternate shots. Sink the entire enemy fleet before it sinks
   yours.

## Project structure

```
src/
  game/
    constants.js   # board size, fleet definition
    board.js       # board model: placement, firing, win detection (pure logic)
    ai.js          # probability-density AI opponent (pure logic)
    *.test.js      # unit tests for game logic and AI
  components/
    Board.jsx      # renders a 10x10 board
    FleetStatus.jsx
  App.jsx          # game flow / state machine (setup → playing → game over)
```

The game logic in `src/game/` is pure and framework-agnostic, which keeps it
easy to test and reason about.

## Deployment

This is a static site. It deploys to any static host. A `vercel.json` is included
for one-command Vercel deploys (`vercel --prod`), with an SPA rewrite so refreshes
work.

See [`BUGFIXES.md`](./BUGFIXES.md) for the log of bugs found and fixed during
development.
