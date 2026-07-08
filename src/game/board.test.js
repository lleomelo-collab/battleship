import { describe, it, expect } from 'vitest'
import {
  createEmptyBoard,
  shipCells,
  canPlace,
  placeShip,
  randomBoard,
  fireAt,
  allShipsSunk,
  inBounds,
  key,
} from './board.js'
import { SHIPS, ORIENTATION, TOTAL_SHIP_CELLS, BOARD_SIZE } from './constants.js'

const carrier = SHIPS[0] // length 5
const destroyer = SHIPS[4] // length 2

describe('geometry helpers', () => {
  it('inBounds respects the 10x10 grid', () => {
    expect(inBounds(0, 0)).toBe(true)
    expect(inBounds(9, 9)).toBe(true)
    expect(inBounds(-1, 0)).toBe(false)
    expect(inBounds(0, 10)).toBe(false)
  })

  it('shipCells returns null when off the board', () => {
    expect(shipCells(0, 8, 5, ORIENTATION.HORIZONTAL)).toBeNull()
    expect(shipCells(0, 5, 5, ORIENTATION.HORIZONTAL)).toHaveLength(5)
  })

  it('shipCells lays out horizontal and vertical ships', () => {
    expect(shipCells(2, 3, 3, ORIENTATION.HORIZONTAL)).toEqual([
      { r: 2, c: 3 },
      { r: 2, c: 4 },
      { r: 2, c: 5 },
    ])
    expect(shipCells(2, 3, 3, ORIENTATION.VERTICAL)).toEqual([
      { r: 2, c: 3 },
      { r: 3, c: 3 },
      { r: 4, c: 3 },
    ])
  })
})

describe('placement', () => {
  it('places a ship and rejects overlap', () => {
    let board = createEmptyBoard()
    board = placeShip(board, carrier, 0, 0, ORIENTATION.HORIZONTAL)
    expect(board.ships).toHaveLength(1)
    // Overlapping placement is rejected.
    const overlap = placeShip(board, destroyer, 0, 0, ORIENTATION.VERTICAL)
    expect(overlap).toBeNull()
  })

  it('rejects out-of-bounds placement', () => {
    const board = createEmptyBoard()
    expect(placeShip(board, carrier, 0, 8, ORIENTATION.HORIZONTAL)).toBeNull()
  })

  it('canPlace returns false for null cells', () => {
    expect(canPlace(createEmptyBoard(), null)).toBe(false)
  })
})

describe('randomBoard', () => {
  it('places the full fleet without overlaps', () => {
    for (let trial = 0; trial < 50; trial += 1) {
      const board = randomBoard()
      expect(board.ships).toHaveLength(SHIPS.length)
      const occupied = new Set()
      let count = 0
      for (const ship of board.ships) {
        for (const cell of ship.cells) {
          expect(inBounds(cell.r, cell.c)).toBe(true)
          const k = key(cell.r, cell.c)
          expect(occupied.has(k)).toBe(false)
          occupied.add(k)
          count += 1
        }
      }
      expect(count).toBe(TOTAL_SHIP_CELLS)
    }
  })
})

describe('firing', () => {
  it('reports miss, hit and sunk correctly', () => {
    let board = createEmptyBoard()
    board = placeShip(board, destroyer, 0, 0, ORIENTATION.HORIZONTAL)

    const miss = fireAt(board, 5, 5)
    expect(miss.result).toBe('miss')
    board = miss.board

    const hit = fireAt(board, 0, 0)
    expect(hit.result).toBe('hit')
    board = hit.board

    const sunk = fireAt(board, 0, 1)
    expect(sunk.result).toBe('sunk')
    board = sunk.board

    expect(allShipsSunk(board)).toBe(true)
  })

  it('treats firing the same cell twice as invalid', () => {
    let board = createEmptyBoard()
    board = placeShip(board, destroyer, 0, 0, ORIENTATION.HORIZONTAL)
    const first = fireAt(board, 5, 5)
    const second = fireAt(first.board, 5, 5)
    expect(second.result).toBe('invalid')
  })

  it('does not mutate the original board (immutability)', () => {
    let board = createEmptyBoard()
    board = placeShip(board, destroyer, 0, 0, ORIENTATION.HORIZONTAL)
    const before = board.shots.size
    fireAt(board, 0, 0)
    expect(board.shots.size).toBe(before)
  })

  it('allShipsSunk is false for an empty board', () => {
    expect(allShipsSunk(createEmptyBoard())).toBe(false)
  })

  it('BOARD_SIZE is 10', () => {
    expect(BOARD_SIZE).toBe(10)
  })
})
