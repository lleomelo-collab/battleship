import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import './App.css'
import Board from './components/Board.jsx'
import FleetStatus from './components/FleetStatus.jsx'
import { SHIPS, ORIENTATION } from './game/constants.js'
import {
  createEmptyBoard,
  randomBoard,
  placeShip,
  shipCells,
  canPlace,
  fireAt,
  allShipsSunk,
} from './game/board.js'
import { createAI, chooseTarget, updateAI } from './game/ai.js'

const PHASE = { SETUP: 'setup', PLAYING: 'playing', GAME_OVER: 'game_over' }
const AI_DELAY_MS = 650

export default function App() {
  const [phase, setPhase] = useState(PHASE.SETUP)
  const [playerBoard, setPlayerBoard] = useState(createEmptyBoard())
  const [aiBoard, setAiBoard] = useState(createEmptyBoard())
  const [ai, setAi] = useState(createAI())
  const [orientation, setOrientation] = useState(ORIENTATION.HORIZONTAL)
  const [placedCount, setPlacedCount] = useState(0)
  const [preview, setPreview] = useState(null) // { cells, valid }
  const [turn, setTurn] = useState('player') // 'player' | 'ai'
  const [winner, setWinner] = useState(null) // 'player' | 'ai'
  const [log, setLog] = useState([])

  // Holds the timer so we can clear it if the component unmounts mid-turn.
  const aiTimer = useRef(null)

  const nextShip = SHIPS[placedCount] || null

  const addLog = useCallback((entry) => {
    setLog((prev) => [entry, ...prev].slice(0, 8))
  }, [])

  // --- Setup phase ----------------------------------------------------------

  const handleSetupHover = useCallback(
    (r, c) => {
      if (!nextShip) return
      const cells = shipCells(r, c, nextShip.length, orientation)
      setPreview({ cells: cells || [], valid: canPlace(playerBoard, cells) })
    },
    [nextShip, orientation, playerBoard],
  )

  const handleSetupClick = useCallback(
    (r, c) => {
      if (!nextShip) return
      const updated = placeShip(playerBoard, nextShip, r, c, orientation)
      if (!updated) return // invalid placement; ignore the click
      setPlayerBoard(updated)
      setPlacedCount((n) => n + 1)
      setPreview(null)
    },
    [nextShip, orientation, playerBoard],
  )

  const rotate = useCallback(() => {
    setOrientation((o) =>
      o === ORIENTATION.HORIZONTAL
        ? ORIENTATION.VERTICAL
        : ORIENTATION.HORIZONTAL,
    )
    setPreview(null)
  }, [])

  const randomizePlayer = useCallback(() => {
    setPlayerBoard(randomBoard())
    setPlacedCount(SHIPS.length)
    setPreview(null)
  }, [])

  const resetPlacement = useCallback(() => {
    setPlayerBoard(createEmptyBoard())
    setPlacedCount(0)
    setPreview(null)
  }, [])

  // Rotate ships with the keyboard during setup ("R").
  useEffect(() => {
    if (phase !== PHASE.SETUP) return undefined
    const onKey = (e) => {
      if (e.key === 'r' || e.key === 'R') rotate()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [phase, rotate])

  const startGame = useCallback(() => {
    if (placedCount < SHIPS.length) return
    setAiBoard(randomBoard())
    setAi(createAI())
    setTurn('player')
    setWinner(null)
    setLog([])
    setPhase(PHASE.PLAYING)
  }, [placedCount])

  // --- Play phase -----------------------------------------------------------

  const handlePlayerShot = useCallback(
    (r, c) => {
      if (phase !== PHASE.PLAYING || turn !== 'player') return
      const { board, result, ship } = fireAt(aiBoard, r, c)
      if (result === 'invalid') return
      setAiBoard(board)

      if (result === 'sunk') addLog(`You sank the enemy ${ship.name}!`)
      else addLog(`You fired: ${result.toUpperCase()}`)

      if (allShipsSunk(board)) {
        setWinner('player')
        setPhase(PHASE.GAME_OVER)
        return
      }
      setTurn('ai')
    },
    [phase, turn, aiBoard, addLog],
  )

  // Drive the AI's turn whenever it becomes the AI's move.
  //
  // All state changes happen via direct setters here (not inside a setState
  // updater), so the side effects run exactly once — even under StrictMode,
  // which intentionally double-invokes updater functions.
  useEffect(() => {
    if (phase !== PHASE.PLAYING || turn !== 'ai') return undefined

    aiTimer.current = setTimeout(() => {
      const target = chooseTarget(ai)
      if (!target) return
      const { board, result, ship } = fireAt(playerBoard, target.r, target.c)

      setPlayerBoard(board)
      setAi(updateAI(ai, target, result, ship))

      if (result === 'sunk') addLog(`Enemy sank your ${ship.name}!`)
      else addLog(`Enemy fired: ${result.toUpperCase()}`)

      if (allShipsSunk(board)) {
        setWinner('ai')
        setPhase(PHASE.GAME_OVER)
      } else {
        setTurn('player')
      }
    }, AI_DELAY_MS)

    return () => clearTimeout(aiTimer.current)
  }, [phase, turn, ai, playerBoard, addLog])

  const newGame = useCallback(() => {
    if (aiTimer.current) clearTimeout(aiTimer.current)
    setPhase(PHASE.SETUP)
    setPlayerBoard(createEmptyBoard())
    setAiBoard(createEmptyBoard())
    setAi(createAI())
    setPlacedCount(0)
    setOrientation(ORIENTATION.HORIZONTAL)
    setPreview(null)
    setTurn('player')
    setWinner(null)
    setLog([])
  }, [])

  const statusText = useMemo(() => {
    if (phase === PHASE.SETUP) {
      if (nextShip) return `Place your ${nextShip.name} (${nextShip.length})`
      return 'Fleet ready — press Start Battle!'
    }
    if (phase === PHASE.GAME_OVER) {
      return winner === 'player' ? 'Victory! 🎉' : 'Defeat — better luck next time.'
    }
    return turn === 'player' ? 'Your turn — fire at enemy waters' : 'Enemy is firing…'
  }, [phase, nextShip, turn, winner])

  return (
    <div className="app">
      <header className="header">
        <h1>
          <span className="logo">⚓</span> Battleship
        </h1>
        <p className="tagline">Outwit the AI fleet commander.</p>
      </header>

      <div className={`status status-${phase}`}>{statusText}</div>

      {phase === PHASE.SETUP && (
        <div className="setup-bar">
          <div className="ship-tray">
            {SHIPS.map((ship, i) => (
              <div
                key={ship.id}
                className={
                  i < placedCount
                    ? 'tray-ship placed'
                    : i === placedCount
                      ? 'tray-ship active'
                      : 'tray-ship'
                }
              >
                <span className="tray-name">{ship.name}</span>
                <span className="tray-cells">
                  {Array.from({ length: ship.length }).map((_, k) => (
                    <span key={k} className="tray-cell" />
                  ))}
                </span>
              </div>
            ))}
          </div>
          <div className="setup-actions">
            <button type="button" onClick={rotate}>
              Rotate ({orientation === ORIENTATION.HORIZONTAL ? 'H' : 'V'})
            </button>
            <button type="button" onClick={randomizePlayer}>
              Randomize
            </button>
            <button type="button" onClick={resetPlacement}>
              Reset
            </button>
            <button
              type="button"
              className="primary"
              disabled={placedCount < SHIPS.length}
              onClick={startGame}
            >
              Start Battle
            </button>
          </div>
        </div>
      )}

      {phase !== PHASE.SETUP && (
        <div className="play-actions">
          <button type="button" onClick={newGame}>
            New Game
          </button>
        </div>
      )}

      <main className="boards">
        {phase === PHASE.SETUP ? (
          <Board
            label="Your Waters"
            board={playerBoard}
            reveal
            interactive={!!nextShip}
            onCellClick={handleSetupClick}
            onCellHover={handleSetupHover}
            onLeave={() => setPreview(null)}
            previewCells={preview ? preview.cells : []}
            previewValid={preview ? preview.valid : true}
          />
        ) : (
          <>
            <Board
              label="Your Waters"
              board={playerBoard}
              reveal
            />
            <Board
              label="Enemy Waters"
              board={aiBoard}
              reveal={phase === PHASE.GAME_OVER}
              interactive={phase === PHASE.PLAYING && turn === 'player'}
              disabled={turn !== 'player'}
              onCellClick={handlePlayerShot}
            />
          </>
        )}
      </main>

      {phase !== PHASE.SETUP && (
        <section className="info">
          <FleetStatus title="Your Fleet" board={playerBoard} />
          <div className="log">
            <div className="log-title">Battle Log</div>
            <ul>
              {log.length === 0 && <li className="log-empty">No shots yet.</li>}
              {log.map((entry, i) => (
                <li key={i}>{entry}</li>
              ))}
            </ul>
          </div>
          <FleetStatus title="Enemy Fleet" board={aiBoard} />
        </section>
      )}

      {phase === PHASE.GAME_OVER && (
        <div className="overlay">
          <div className={`overlay-card ${winner === 'player' ? 'win' : 'lose'}`}>
            <h2>{winner === 'player' ? 'You Win! 🏆' : 'You Lose'}</h2>
            <p>
              {winner === 'player'
                ? 'You sank the entire enemy fleet.'
                : 'The AI sank your entire fleet.'}
            </p>
            <button type="button" className="primary" onClick={newGame}>
              Play Again
            </button>
          </div>
        </div>
      )}

      <footer className="footer">
        Tip: press <kbd>R</kbd> to rotate ships during setup.
      </footer>
    </div>
  )
}
