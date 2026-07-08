import { BOARD_SIZE, SHIPS, ORIENTATION } from './constants.js'

// A "board" is a model of one player's fleet and the shots taken against it.
// It is intentionally plain data so it is easy to test and serialize.
//
// {
//   ships: [{ id, name, length, cells: [{r, c}], hits: Set<"r,c"> }],
//   shots: Set<"r,c">,        // every cell that has been fired at
// }

export const key = (r, c) => `${r},${c}`

export function inBounds(r, c) {
  return r >= 0 && r < BOARD_SIZE && c >= 0 && c < BOARD_SIZE
}

export function createEmptyBoard() {
  return { ships: [], shots: new Set() }
}

// Returns the list of cells a ship would occupy, or null if out of bounds.
export function shipCells(row, col, length, orientation) {
  const cells = []
  for (let i = 0; i < length; i += 1) {
    const r = orientation === ORIENTATION.VERTICAL ? row + i : row
    const c = orientation === ORIENTATION.HORIZONTAL ? col + i : col
    if (!inBounds(r, c)) return null
    cells.push({ r, c })
  }
  return cells
}

// True if a ship placed at these cells does not overlap or touch existing ships.
// Standard Battleship allows ships to be adjacent, so we only forbid overlap.
export function canPlace(board, cells) {
  if (!cells) return false
  const occupied = new Set()
  for (const ship of board.ships) {
    for (const cell of ship.cells) occupied.add(key(cell.r, cell.c))
  }
  return cells.every((cell) => !occupied.has(key(cell.r, cell.c)))
}

export function placeShip(board, shipDef, row, col, orientation) {
  const cells = shipCells(row, col, shipDef.length, orientation)
  if (!canPlace(board, cells)) return null
  const ship = {
    id: shipDef.id,
    name: shipDef.name,
    length: shipDef.length,
    cells,
    hits: new Set(),
  }
  return { ...board, ships: [...board.ships, ship] }
}

// Randomly place the entire fleet. Guaranteed to terminate because the board
// is large relative to the fleet; we retry placements that don't fit.
export function randomBoard(fleet = SHIPS) {
  let board = createEmptyBoard()
  for (const shipDef of fleet) {
    let placed = null
    let attempts = 0
    while (!placed && attempts < 1000) {
      attempts += 1
      const orientation =
        Math.random() < 0.5 ? ORIENTATION.HORIZONTAL : ORIENTATION.VERTICAL
      const row = Math.floor(Math.random() * BOARD_SIZE)
      const col = Math.floor(Math.random() * BOARD_SIZE)
      placed = placeShip(board, shipDef, row, col, orientation)
    }
    if (!placed) {
      // Extremely unlikely; restart the whole layout to stay correct.
      return randomBoard(fleet)
    }
    board = placed
  }
  return board
}

export function shipAt(board, r, c) {
  return board.ships.find((ship) =>
    ship.cells.some((cell) => cell.r === r && cell.c === c),
  )
}

export function isShipSunk(ship) {
  return ship.hits.size >= ship.length
}

// Fire at a cell. Returns { board, result } where result is one of:
// 'invalid' (already fired), 'miss', 'hit', or 'sunk'.
export function fireAt(board, r, c) {
  const k = key(r, c)
  if (board.shots.has(k)) return { board, result: 'invalid', ship: null }

  const shots = new Set(board.shots)
  shots.add(k)

  const target = shipAt(board, r, c)
  if (!target) {
    return { board: { ...board, shots }, result: 'miss', ship: null }
  }

  const ships = board.ships.map((ship) => {
    if (ship.id !== target.id) return ship
    const hits = new Set(ship.hits)
    hits.add(k)
    return { ...ship, hits }
  })

  const hitShip = ships.find((s) => s.id === target.id)
  const result = isShipSunk(hitShip) ? 'sunk' : 'hit'
  return { board: { ...board, ships, shots }, result, ship: hitShip }
}

export function allShipsSunk(board) {
  return board.ships.length > 0 && board.ships.every(isShipSunk)
}

export function remainingShips(board) {
  return board.ships.filter((ship) => !isShipSunk(ship))
}
