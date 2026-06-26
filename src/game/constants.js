// Standard Battleship board is 10x10.
export const BOARD_SIZE = 10

// Classic fleet: name, length, and how many of each.
export const SHIPS = [
  { id: 'carrier', name: 'Carrier', length: 5 },
  { id: 'battleship', name: 'Battleship', length: 4 },
  { id: 'cruiser', name: 'Cruiser', length: 3 },
  { id: 'submarine', name: 'Submarine', length: 3 },
  { id: 'destroyer', name: 'Destroyer', length: 2 },
]

// Total number of cells occupied by the full fleet (used for win detection).
export const TOTAL_SHIP_CELLS = SHIPS.reduce((sum, s) => sum + s.length, 0)

export const ORIENTATION = {
  HORIZONTAL: 'horizontal',
  VERTICAL: 'vertical',
}

export const CELL_STATE = {
  EMPTY: 'empty',
  SHIP: 'ship',
  HIT: 'hit',
  MISS: 'miss',
}
