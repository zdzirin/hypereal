import type { Exhibition } from '../../shared/museum'
import { PROCESSION, TENANT, studiesFor } from '../../shared/rooms'

/** East, west, south, north in the unfolded plan. North is over the water. */
export const GATES = [1, -1, 2, -2] as const
export type Gate = (typeof GATES)[number]
export type Outlook = { side: Gate; piece: 'silk' | 'chair' | 'procession' }
export const OPPOSITE: Record<Gate, Gate> = { 1: -1, [-1]: 1, 2: -2, [-2]: 2 }
export const DELTA: Record<Gate, [number, number]> = {
  1: [1, 0],
  [-1]: [-1, 0],
  2: [0, 1],
  [-2]: [0, -1],
}
export const doorWall: Record<Gate, number> = { 1: 1, [-1]: 5, 2: 3, [-2]: 7 }

type Point = { u: bigint; v: bigint }
export type Tile = { u: number; v: number; rank: bigint; gates: Gate[] }
export type Tour = {
  exhibit: Exhibition
  outlook?: Outlook
  tiles: Tile[]
  center: Tile
  onward: Gate
  back: Gate
  neighbours: Partial<Record<Gate, Exhibition>>
}

// Pack a single endless path into square shells. The orientation alternates
// so the last room of a shell shares a wall with the first room of the next.
//  0  1  8  9  ...
//  3  2  7 10
//  4  5  6 11
// 15 14 13 12
export function locate(rank: bigint): Point {
  if (rank < 0n) throw Error('Room index must be nonnegative')
  let r = 1n << BigInt(Math.ceil(rank.toString(2).length / 2))
  while (r > 0n) {
    const next = (r + rank / r) >> 1n
    if (next >= r) break
    r = next
  }
  const span = rank - r * r
  const a = span < r ? span : r
  const b = span < r ? r : 2n * r - span
  return r % 2n ? { u: b, v: a } : { u: a, v: b }
}

export function rankAt({ u, v }: Point): bigint {
  if (u < 0n || v < 0n) return -1n
  const r = u > v ? u : v
  return r * r + r + (r % 2n ? v - u : u - v)
}

function neighbour(p: Point, gate: Gate) {
  const [du, dv] = DELTA[gate]
  return { u: p.u + BigInt(du), v: p.v + BigInt(dv) }
}

/** Always keep the path through the entire collection. Cut additional
 * passages across its folds. A decision belongs to an edge, so approaching
 * it from the other end cannot produce a different floor plan. */
function joined(a: bigint, b: bigint) {
  if (b < 0n) return false
  const i = a < b ? a : b
  const j = a < b ? b : a
  if (j - i === 1n || i === 0n || (i === 2n && j === 5n)) return true
  if (i === 1n) return false
  let t = (i * 0x9e3779b1n + j * 0x85ebca6bn) & 0xffffffffn
  t = (t ^ (t >> 16n)) * 0x7feb352dn
  return Number((t ^ (t >> 15n)) & 255n) < 145
}
export function paths(point: Point) {
  const rank = rankAt(point)
  if (rank < 0n) return []
  return GATES.filter(
    (gate) => (rank === 0n && gate === -1) || joined(rank, rankAt(neighbour(point, gate))),
  )
}

export function atGate(tour: Tour, gate: Gate) {
  const [u, v] = DELTA[gate]
  return tour.tiles.find((tile) => tile.u === u && tile.v === v)
}

export function explore(exhibit: Exhibition, catalog: Exhibition[]): Tour {
  const rank = exhibit.id.startsWith('r')
    ? BigInt(catalog.length) + BigInt(exhibit.id.slice(1))
    : BigInt(catalog.findIndex((entry) => entry.id === exhibit.id))
  const position = locate(rank)
  const tiles: Tile[] = []
  // Only local offsets reach the renderer. Even a room with a 78 digit
  // address can have millimetre-accurate joints between bridges.
  for (let u = -2; u <= 2; u++)
    for (let v = -2; v <= 2; v++) {
      const point = { u: position.u + BigInt(u), v: position.v + BigInt(v) }
      const index = rankAt(point)
      if (index < 0n) continue
      tiles.push({ u, v, rank: index, gates: paths(point) })
    }
  const center = tiles.find((tile) => tile.rank === rank)!
  let outlook: Outlook | undefined
  if (rank === 0n || rank === 1n) outlook = { side: rank === 0n ? 1 : -1, piece: 'silk' }
  if (rank === 2n && exhibit.id === PROCESSION) outlook = { side: -2, piece: 'procession' }
  if (rank === 3n && exhibit.id === TENANT) outlook = { side: -2, piece: 'chair' }
  const tour: Tour = {
    exhibit,
    tiles,
    center,
    outlook,
    onward: 1,
    back: -1,
    neighbours: {},
  }
  for (const gate of center.gates) {
    const tile = atGate(tour, gate)
    if (!tile) continue
    if (tile.rank === rank + 1n) tour.onward = gate
    if (tile.rank === rank - 1n) tour.back = gate
    tour.neighbours[gate] =
      tile.rank < BigInt(catalog.length)
        ? catalog[Number(tile.rank)]
        : studiesFor('r' + (tile.rank - BigInt(catalog.length)))
  }
  return tour
}
