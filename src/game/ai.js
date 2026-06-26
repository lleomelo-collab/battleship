import { BOARD_SIZE, SHIPS } from './constants.js'
import { key } from './board.js'

// Smart Battleship AI based on a probability-density heatmap — the strongest
// classic approach, and how expert players reason:
//
// For every ship that is still afloat, the AI counts every legal position it
// could occupy on the board given what it knows (misses and sunk cells block a
// position). Each unknown cell scores one point per legal placement covering it,
// so the AI naturally fires at the densest, most-likely cells instead of a fixed
// checkerboard.
//
// Once there are unresolved hits ("active hits"), the AI switches focus: it only
// rewards placements that overlap a known hit, and weights them heavily, so it
// chases and finishes wounded ships — extending along a confirmed line first.

export function createAI() {
  return {
    activeHits: [], // hits belonging to ships not yet sunk: {r, c}
    misses: [], // confirmed water: {r, c}
    sunk: [], // cells of ships already destroyed: {r, c}
    remaining: SHIPS.map((s) => s.length), // lengths of ships still afloat
  }
}

function toSet(cells) {
  return new Set(cells.map((c) => key(c.r, c.c)))
}

// Score one candidate placement against the known board, mutating `scores`.
// `line` is the list of [r, c] cells of the placement.
function scorePlacement(line, blocked, hitSet, haveHits, scores) {
  let hitsCovered = 0
  const emptyCells = []
  for (const [r, c] of line) {
    if (blocked.has(key(r, c))) return // placement impossible
    if (hitSet.has(key(r, c))) hitsCovered += 1
    else emptyCells.push([r, c])
  }
  // While chasing a wounded ship, only placements that overlap a hit matter.
  const weight = haveHits ? hitsCovered * 50 : 1
  if (weight === 0) return
  for (const [r, c] of emptyCells) scores[r][c] += weight
}

// Pick the AI's next shot. Pure function of the AI's own memory.
export function chooseTarget(ai) {
  const blocked = new Set([
    ...ai.misses.map((c) => key(c.r, c.c)),
    ...ai.sunk.map((c) => key(c.r, c.c)),
  ])
  const hitSet = toSet(ai.activeHits)
  const fired = new Set([...blocked, ...hitSet])
  const haveHits = ai.activeHits.length > 0

  // When hunting blind, restrict to a diagonal lattice with the spacing of the
  // smallest remaining ship: any ship of length L must cover a cell where
  // (r + c) % L === 0, so this lattice still finds every ship while skipping
  // cells that cannot possibly be the first hit. This keeps the search tight,
  // especially late game when only large ships remain.
  const minLen = ai.remaining.length > 0 ? Math.min(...ai.remaining) : 1
  const onLattice = (r, c) => haveHits || (r + c) % minLen === 0

  const scores = Array.from({ length: BOARD_SIZE }, () =>
    new Array(BOARD_SIZE).fill(0),
  )

  for (const len of ai.remaining) {
    for (let r = 0; r < BOARD_SIZE; r += 1) {
      for (let c = 0; c <= BOARD_SIZE - len; c += 1) {
        const line = []
        for (let k = 0; k < len; k += 1) line.push([r, c + k])
        scorePlacement(line, blocked, hitSet, haveHits, scores)
      }
    }
    for (let c = 0; c < BOARD_SIZE; c += 1) {
      for (let r = 0; r <= BOARD_SIZE - len; r += 1) {
        const line = []
        for (let k = 0; k < len; k += 1) line.push([r + k, c])
        scorePlacement(line, blocked, hitSet, haveHits, scores)
      }
    }
  }

  // Choose the highest-scoring cell that has not been fired at.
  let best = null
  let bestScore = -1
  const fallback = []
  for (let r = 0; r < BOARD_SIZE; r += 1) {
    for (let c = 0; c < BOARD_SIZE; c += 1) {
      if (fired.has(key(r, c))) continue
      fallback.push({ r, c })
      if (onLattice(r, c) && scores[r][c] > bestScore) {
        bestScore = scores[r][c]
        best = { r, c }
      }
    }
  }

  if (best && bestScore > 0) return best
  if (fallback.length === 0) return null
  // No scored cell (defensive): fire anywhere still unknown.
  return fallback[Math.floor(Math.random() * fallback.length)]
}

// Update AI memory after a shot resolves. Returns a new AI state.
//
// On a sink, `ship` is the destroyed ship ({ cells, length }). In real
// Battleship the defender announces which ship was sunk, so its length and cells
// are known — this lets the AI retire exactly the right ship without having to
// guess (which is ambiguous when ships sit adjacent and in line).
export function updateAI(ai, target, result, ship = null) {
  if (result === 'invalid') return ai
  if (result === 'miss') {
    return { ...ai, misses: [...ai.misses, target] }
  }
  if (result === 'hit') {
    return { ...ai, activeHits: [...ai.activeHits, target] }
  }

  // result === 'sunk'
  const allHits = [...ai.activeHits, target]
  const shipKeys = ship ? toSet(ship.cells) : toSet([target])
  const activeHits = allHits.filter((c) => !shipKeys.has(key(c.r, c.c)))
  const sunkCells = ship ? ship.cells : [target]
  const shipLen = ship ? ship.length : 1

  const remaining = [...ai.remaining]
  const idx = remaining.indexOf(shipLen)
  if (idx !== -1) remaining.splice(idx, 1)

  return {
    ...ai,
    activeHits,
    sunk: [...ai.sunk, ...sunkCells],
    remaining,
  }
}
