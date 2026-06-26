import { Fragment } from 'react'
import { BOARD_SIZE } from '../game/constants.js'
import { key, shipAt, isShipSunk } from '../game/board.js'

const COLS = 'ABCDEFGHIJ'.split('')

// Compute the visual state of a single cell for rendering.
function cellInfo(board, r, c, reveal) {
  const fired = board.shots.has(key(r, c))
  const ship = shipAt(board, r, c)
  if (fired && ship) {
    return isShipSunk(ship) ? 'sunk' : 'hit'
  }
  if (fired && !ship) return 'miss'
  if (reveal && ship) return 'ship'
  return 'water'
}

export default function Board({
  board,
  reveal = false,
  interactive = false,
  disabled = false,
  onCellClick,
  onCellHover,
  onLeave,
  previewCells = [],
  previewValid = true,
  label,
}) {
  const previewSet = new Set(previewCells.map((p) => key(p.r, p.c)))

  return (
    <div className="board-wrap">
      {label && <div className="board-label">{label}</div>}
      <div
        className={`board-grid${interactive && !disabled ? ' targetable' : ''}`}
        onMouseLeave={onLeave}
      >
        <div className="corner" />
        {COLS.map((c) => (
          <div key={`col-${c}`} className="coord">
            {c}
          </div>
        ))}
        {Array.from({ length: BOARD_SIZE }).map((_, r) => (
          <Fragment key={`row-${r}`}>
            <div className="coord">{r + 1}</div>
            {Array.from({ length: BOARD_SIZE }).map((_, c) => {
              const state = cellInfo(board, r, c, reveal)
              const inPreview = previewSet.has(key(r, c))
              const classes = ['cell', `cell-${state}`]
              if (interactive && !disabled) classes.push('cell-interactive')
              if (inPreview) {
                classes.push(previewValid ? 'cell-preview' : 'cell-preview-bad')
              }
              return (
                <button
                  type="button"
                  key={`cell-${r}-${c}`}
                  className={classes.join(' ')}
                  disabled={!interactive || disabled}
                  aria-label={`${COLS[c]}${r + 1} ${state}`}
                  onClick={() => onCellClick && onCellClick(r, c)}
                  onMouseEnter={() => onCellHover && onCellHover(r, c)}
                >
                  {state === 'miss' && <span className="dot" />}
                  {(state === 'hit' || state === 'sunk') && (
                    <span className="mark">✕</span>
                  )}
                </button>
              )
            })}
          </Fragment>
        ))}
      </div>
    </div>
  )
}
