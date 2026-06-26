import { isShipSunk } from '../game/board.js'

// Shows the fleet for one side and which ships have been sunk.
export default function FleetStatus({ title, board }) {
  return (
    <div className="fleet">
      <div className="fleet-title">{title}</div>
      <ul className="fleet-list">
        {board.ships.map((ship) => {
          const sunk = isShipSunk(ship)
          return (
            <li key={ship.id} className={sunk ? 'fleet-item sunk' : 'fleet-item'}>
              <span className="fleet-name">{ship.name}</span>
              <span className="fleet-pips">
                {Array.from({ length: ship.length }).map((_, i) => (
                  <span
                    key={i}
                    className={i < ship.hits.size ? 'pip pip-hit' : 'pip'}
                  />
                ))}
              </span>
            </li>
          )
        })}
      </ul>
    </div>
  )
}
