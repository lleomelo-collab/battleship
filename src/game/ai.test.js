import { describe, it, expect } from 'vitest'
import { createAI, chooseTarget, updateAI } from './ai.js'
import { randomBoard, fireAt, allShipsSunk, key } from './board.js'
import { SHIPS } from './constants.js'

describe('AI targeting', () => {
  it('only ever fires at unknown cells over a full game', () => {
    let board = randomBoard()
    let ai = createAI()
    const fired = new Set()
    let moves = 0
    while (!allShipsSunk(board) && moves < 200) {
      const t = chooseTarget(ai)
      expect(t).not.toBeNull()
      expect(fired.has(key(t.r, t.c))).toBe(false)
      fired.add(key(t.r, t.c))
      const res = fireAt(board, t.r, t.c)
      board = res.board
      ai = updateAI(ai, t, res.result, res.ship)
      moves += 1
    }
    expect(allShipsSunk(board)).toBe(true)
  })

  it('prefers central, higher-density cells when hunting blind', () => {
    // With no information, the centre has more legal placements than a corner.
    const target = chooseTarget(createAI())
    expect(target.r).toBeGreaterThan(0)
    expect(target.r).toBeLessThan(9)
    expect(target.c).toBeGreaterThan(0)
    expect(target.c).toBeLessThan(9)
  })

  it('targets a cell adjacent to a fresh hit', () => {
    const ai = updateAI(createAI(), { r: 4, c: 4 }, 'hit')
    const t = chooseTarget(ai)
    const dr = Math.abs(t.r - 4)
    const dc = Math.abs(t.c - 4)
    expect(dr + dc).toBe(1)
  })

  it('extends along the line once two hits are aligned', () => {
    let ai = createAI()
    ai = updateAI(ai, { r: 4, c: 4 }, 'hit')
    ai = updateAI(ai, { r: 4, c: 5 }, 'hit')
    const t = chooseTarget(ai)
    // Must continue the row at one of the two open ends.
    expect(t.r).toBe(4)
    expect([3, 6]).toContain(t.c)
  })

  it('returns to blind hunting after a ship is sunk', () => {
    let ai = createAI()
    ai = updateAI(ai, { r: 4, c: 4 }, 'hit')
    const sunkShip = { length: 2, cells: [{ r: 4, c: 4 }, { r: 4, c: 5 }] }
    ai = updateAI(ai, { r: 4, c: 5 }, 'sunk', sunkShip)
    expect(ai.activeHits).toHaveLength(0)
    // The length-2 ship should have been removed from the remaining fleet.
    expect(ai.remaining).toHaveLength(SHIPS.length - 1)
    expect(ai.remaining).not.toContain(2)
    expect(ai.sunk).toHaveLength(2)
  })

  it('records misses so it never repeats them', () => {
    const ai = updateAI(createAI(), { r: 0, c: 0 }, 'miss')
    expect(ai.misses).toEqual([{ r: 0, c: 0 }])
  })

  it('sinks the entire fleet far faster than firing every cell', () => {
    let worst = 0
    let totalMoves = 0
    const trials = 100
    for (let trial = 0; trial < trials; trial += 1) {
      let board = randomBoard()
      let ai = createAI()
      let moves = 0
      while (!allShipsSunk(board) && moves < 100) {
        const t = chooseTarget(ai)
        const res = fireAt(board, t.r, t.c)
        board = res.board
        ai = updateAI(ai, t, res.result, res.ship)
        moves += 1
      }
      expect(allShipsSunk(board)).toBe(true)
      worst = Math.max(worst, moves)
      totalMoves += moves
    }
    // A probability-density AI should comfortably beat naive full-board search.
    expect(worst).toBeLessThan(95)
    expect(totalMoves / trials).toBeLessThan(70)
  })
})
