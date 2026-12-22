import { wallPoint } from './plan'
import type { Floor } from './plan'

export function PlanView({ floor }: { floor: Floor }) {
  const xs = floor.rooms.flatMap(room => [room.x, room.x + room.width]).concat(floor.walls.flatMap(wall => [wall.start[0], wall.end[0]]))
  const zs = floor.rooms.flatMap(room => [room.z, room.z + room.depth]).concat(floor.walls.flatMap(wall => [wall.start[1], wall.end[1]]))
  const minX = Math.min(...xs) - 1, minZ = Math.min(...zs) - 1
  const width = Math.max(...xs) - minX + 1, depth = Math.max(...zs) - minZ + 1
  return <svg className="plan" viewBox={`${minX} ${minZ} ${width} ${depth}`} role="img" aria-label={`Dimensioned plan of ${floor.name}, measurements in metres`}>
    {floor.rooms.map(room => <g key={room.id}>
      <rect x={room.x} y={room.z} width={room.width} height={room.depth} fill="#f1ede4" stroke="#ded8ca" strokeWidth="0.03" />
      <text x={room.x + room.width / 2} y={room.z + room.depth / 2} textAnchor="middle" fontSize="0.25">{room.name}</text>
      <text x={room.x + room.width / 2} y={room.z + room.depth / 2 + 0.35} textAnchor="middle" fontSize="0.18">{room.width.toFixed(2)} × {room.depth.toFixed(2)} m</text>
    </g>)}
    {floor.walls.map(wall => {
      const length = Math.hypot(wall.end[0] - wall.start[0], wall.end[1] - wall.start[1])
      const mx = (wall.start[0] + wall.end[0]) / 2, mz = (wall.start[1] + wall.end[1]) / 2
      return <g key={wall.id}>
        <line x1={wall.start[0]} y1={wall.start[1]} x2={wall.end[0]} y2={wall.end[1]} stroke="#344241" strokeWidth={wall.thickness} />
        {wall.openings.map(opening => {
          const a = wallPoint(wall, opening.offset), b = wallPoint(wall, opening.offset + opening.width)
          return <line key={opening.id} x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} stroke={opening.type === 'window' ? '#69a8b6' : '#fff'} strokeWidth={wall.thickness + 0.04} />
        })}
        <text x={mx - (wall.end[1] - wall.start[1]) / length * 0.25} y={mz + (wall.end[0] - wall.start[0]) / length * 0.25} fontSize="0.18" textAnchor="middle" fill="#435653">{length.toFixed(2)} m</text>
      </g>
    })}
  </svg>
}
