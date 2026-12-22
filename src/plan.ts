export type Point = [number, number]
export type Opening = { id: string; type: 'door' | 'window'; offset: number; width: number; sill: number; height: number }
export type Wall = { id: string; start: Point; end: Point; thickness: number; height: number; openings: Opening[] }
export type Room = { id: string; name: string; x: number; z: number; width: number; depth: number }
export type Fixture = { id: string; name: string; x: number; z: number; width: number; depth: number; height: number; color: string; kind: 'furniture' | 'cabinet'; model?: string }
export type Floor = { id: string; name: string; elevation: number; ceilingHeight: number; rooms: Room[]; walls: Wall[]; fixtures: Fixture[] }
export type Plan = { id: string; name: string; units: 'm'; source: string; assumptions: string[]; floors: Floor[] }

const object = (value: unknown): value is Record<string, unknown> => !!value && typeof value === 'object' && !Array.isArray(value)
const number = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value)
const positive = (value: unknown): value is number => number(value) && value > 0
const text = (value: unknown): value is string => typeof value === 'string' && value.trim().length > 0
const point = (value: unknown): value is Point => Array.isArray(value) && value.length === 2 && value.every(number)

export function parsePlan(value: unknown): Plan {
  if (!object(value) || !text(value.id) || !text(value.name) || value.units !== 'm' || !text(value.source) ||
      !Array.isArray(value.assumptions) || !value.assumptions.every(text) || !Array.isArray(value.floors) || !value.floors.length) {
    throw new Error('Invalid plan header: provide an id, name, source, metre units, assumptions and floors.')
  }
  const ids = new Set<string>()
  const unique = (id: unknown) => {
    if (!text(id) || ids.has(id)) throw new Error('Every floor, room, wall, opening and fixture needs a unique id.')
    ids.add(id)
  }
  for (const floor of value.floors) {
    if (!object(floor) || !text(floor.name) || !number(floor.elevation) || !positive(floor.ceilingHeight) ||
        !Array.isArray(floor.rooms) || !floor.rooms.length || !Array.isArray(floor.walls) || !Array.isArray(floor.fixtures)) throw new Error('Invalid floor.')
    unique(floor.id)
    for (const room of floor.rooms) {
      if (!object(room) || !text(room.name) || !number(room.x) || !number(room.z) || !positive(room.width) || !positive(room.depth)) throw new Error('Invalid room.')
      unique(room.id)
    }
    for (const wall of floor.walls) {
      if (!object(wall) || !point(wall.start) || !point(wall.end) || !positive(wall.thickness) || !positive(wall.height) || !Array.isArray(wall.openings)) throw new Error('Invalid wall.')
      unique(wall.id)
      const length = Math.hypot(wall.end[0] - wall.start[0], wall.end[1] - wall.start[1])
      if (!length) throw new Error('A wall cannot have zero length.')
      let end = 0
      const openings = [...wall.openings].sort((a, b) => (object(a) && number(a.offset) ? a.offset : 0) - (object(b) && number(b.offset) ? b.offset : 0))
      for (const opening of openings) {
        if (!object(opening) || (opening.type !== 'door' && opening.type !== 'window') || !number(opening.offset) || opening.offset < end ||
            !positive(opening.width) || opening.offset + opening.width > length + 1e-8 || !number(opening.sill) || opening.sill < 0 ||
            !positive(opening.height) || opening.sill + opening.height > wall.height + 1e-8) throw new Error('Invalid or overlapping wall opening.')
        unique(opening.id)
        end = opening.offset + opening.width
      }
    }
    for (const fixture of floor.fixtures) {
      if (!object(fixture) || !text(fixture.name) || !number(fixture.x) || !number(fixture.z) || !positive(fixture.width) || !positive(fixture.depth) ||
          !positive(fixture.height) || !text(fixture.color) || !/^#[0-9a-f]{6}$/i.test(fixture.color) ||
          (fixture.kind !== 'furniture' && fixture.kind !== 'cabinet') ||
          (fixture.model !== undefined && (typeof fixture.model !== 'string' || !/^\/models\/[a-zA-Z0-9_./-]+\.glb$/.test(fixture.model) || fixture.model.includes('..')))) throw new Error('Invalid fixture.')
      unique(fixture.id)
    }
  }
  return value as Plan
}

export type WallPart = { start: number; end: number; bottom: number; top: number }
export function wallParts(wall: Wall): WallPart[] {
  const length = Math.hypot(wall.end[0] - wall.start[0], wall.end[1] - wall.start[1])
  const parts: WallPart[] = []
  let cursor = 0
  for (const opening of [...wall.openings].sort((a, b) => a.offset - b.offset)) {
    if (opening.offset > cursor) parts.push({ start: cursor, end: opening.offset, bottom: 0, top: wall.height })
    if (opening.sill > 0) parts.push({ start: opening.offset, end: opening.offset + opening.width, bottom: 0, top: opening.sill })
    if (opening.sill + opening.height < wall.height) parts.push({ start: opening.offset, end: opening.offset + opening.width, bottom: opening.sill + opening.height, top: wall.height })
    cursor = opening.offset + opening.width
  }
  if (cursor < length) parts.push({ start: cursor, end: length, bottom: 0, top: wall.height })
  return parts
}

export function wallPoint(wall: Wall, distance: number): Point {
  const length = Math.hypot(wall.end[0] - wall.start[0], wall.end[1] - wall.start[1])
  return [wall.start[0] + (wall.end[0] - wall.start[0]) * distance / length, wall.start[1] + (wall.end[1] - wall.start[1]) * distance / length]
}

export function canMove(x: number, z: number, walls: Wall[], radius = 0.22): boolean {
  return walls.every(wall => wallParts(wall).filter(part => part.bottom < 0.5).every(part => {
    const [ax, az] = wallPoint(wall, part.start)
    const [bx, bz] = wallPoint(wall, part.end)
    const dx = bx - ax, dz = bz - az
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)))
    return Math.hypot(x - ax - t * dx, z - az - t * dz) >= radius + wall.thickness / 2
  }))
}
