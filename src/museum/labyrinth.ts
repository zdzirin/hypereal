import type { Artifact, Exhibition, Gate, Viewpoint } from '../../shared/museum'
import { ENTRANCE, studiesFor, wings, studyWing, studyPrefix } from '../../shared/rooms'
import { INTERVAL, SEA_LEVEL, CAUSEWAY, REVEAL } from './dimensions'

/** East, west, south, north in the unfolded plan. North is over the water. */
export const GATES = [1, -1, 2, -2] as const
export type { Gate } from '../../shared/museum'
export type Outlook = { owner: string; side: Gate; view: Viewpoint }
export type Placement = { id: string; tile: Tile; artifact: Artifact }
export const OPPOSITE: Record<Gate, Gate> = { 1: -1, [-1]: 1, 2: -2, [-2]: 2 }
export const DELTA: Record<Gate, [number, number]> = {
  1: [1, 0],
  [-1]: [-1, 0],
  2: [0, 1],
  [-2]: [0, -1],
}
export const doorWall: Record<Gate, number> = { 1: 1, [-1]: 5, 2: 3, [-2]: 7 }

type Point = { u: bigint; v: bigint }
export type Tile = {
  u: number
  v: number
  rank: bigint
  hubGate?: Gate
  key?: string
  gates: Gate[]
  exteriorTint?: string
  exhibit?: Exhibition
}
export type Tour = {
  exhibit: Exhibition
  outlook?: Outlook
  installations: Placement[]
  tiles: Tile[]
  horizon: Tile[]
  center: Tile
  hub?: Tile
  window: { u: number; v: number }
  onward: Gate
  back: Gate
  neighbours: Partial<Record<Gate, Exhibition>>
}

export const HUB: Exhibition = {
  id: 'atrium',
  title: 'Grand Atrium',
  works: [],
  source: 'commission',
  intro: '',
  sky: '/architecture/atrium-sky.webp',
}
export const WINDOW = 5
export const HORIZON = 9
export const WIDTH = 2 * WINDOW + 1
export function siteIndex(tile: Tile, tour: Tour) {
  return tile.u - tour.window.u + WINDOW + WIDTH * (tile.v - tour.window.v + WINDOW)
}

// Row n starts at rank n(n-1)+1 and runs from the previous row's
// endpoint to the opposite edge. Adjacent ranks always share a wall.
//             0
//             1 2
//         6 5 4 3
//         7 8 9 ...
export function locate(rank: bigint): Point {
  if (rank < 0n) throw Error('Room index must be nonnegative')
  if (!rank) return { u: 0n, v: 2n }
  const d = 4n * rank - 3n
  let r = 1n << BigInt(Math.ceil(d.toString(2).length / 2))
  for (;;) {
    const next = (r + d / r) >> 1n
    if (next >= r) break
    r = next
  }
  const n = (r + 1n) / 2n
  const lateral = rank - n * n
  return { u: n % 2n ? lateral : -lateral, v: n + 2n }
}

export function rankAt({ u, v }: Point): bigint {
  const n = v - 2n
  if (!n) return u === 0n ? 0n : -1n
  const side = n % 2n ? u : -u
  return n < 0n || side <= -n || side > n ? -1n : n * n + side
}

function neighbour(p: Point, gate: Gate) {
  const [du, dv] = DELTA[gate]
  return { u: p.u + BigInt(du), v: p.v + BigInt(dv) }
}

function joined(a: bigint, b: bigint) {
  const i = a < b ? a : b,
    j = a < b ? b : a
  if (i < 0n) return false
  if (j - i === 1n) return true
  let t = (i * 0x9e3779b1n + j * 0x85ebca6bn) & 0xffffffffn
  t = (t ^ (t >> 16n)) * 0x7feb352dn
  return Number((t ^ (t >> 15n)) & 255n) < 211
}
export function paths(point: Point) {
  const rank = rankAt(point)
  if (rank < 0n) return []
  return GATES.filter(
    (gate) => (rank === 0n && gate === -2) || joined(rank, rankAt(neighbour(point, gate))),
  )
}

function turn({ u, v }: Point, wing: Gate): Point {
  const [x, y] = DELTA[wing]
  return { u: BigInt(y) * u + BigInt(x) * v, v: BigInt(y) * v - BigInt(x) * u }
}

function address(point: Point) {
  const { u, v } = point
  if (!u && !v) return { rank: -1n, index: -1n, wing: undefined }
  const wing: Gate = u * u > v * v ? (u > 0n ? 1 : -1) : v > 0n ? 2 : -2
  const index = rankAt(turn(point, Math.abs(wing) === 1 ? OPPOSITE[wing] : wing))
  if (index < 0n) return
  return { wing, index, rank: 4n * index + BigInt(GATES.indexOf(wing)) }
}

export function atGate(tour: Tour, gate: Gate) {
  const [u, v] = DELTA[gate]
  const span = tour.center === tour.hub || tour.center.hubGate === gate ? 2 : 1
  return tour.tiles.find((tile) => tile.u === span * u && tile.v === span * v)
}

// Rotate the model and its camera together if the commissioned bridge
// faces a different direction here. The silk hangs north of the east span.
function placement(room: Exhibition, tile: Tile): Artifact {
  const art = room.artifact!
  if (room.id === ENTRANCE)
    return {
      ...art,
      gate: -1,
      offset: [-(REVEAL + CAUSEWAY / 2 + 2.45), 0, -5],
      view: { ...art.view, yaw: art.view.yaw + 0.06, setback: 0.04 },
    }
  const gate = tile.gates.includes(art.gate) ? art.gate : tile.gates[0]
  const angle = ((doorWall[gate] - doorWall[art.gate]) * Math.PI) / 4
  const [u, h, v] = art.offset
  const [x, y] = DELTA[gate]
  // Preserve each sculpture's offset from the viewpoint at midspan.
  const advance = (gate === tile.hubGate ? REVEAL + CAUSEWAY / 2 : INTERVAL / 2) - 16
  return {
    ...art,
    gate,
    yaw: (art.yaw ?? 0) - angle,
    offset: [
      u * Math.cos(angle) - v * Math.sin(angle) + advance * x,
      h + (art.motion === 'float' ? SEA_LEVEL : 0),
      v * Math.cos(angle) + u * Math.sin(angle) + advance * y,
    ],
    view: { ...art.view, yaw: art.view.yaw + angle },
  }
}

export function explore(exhibit: Exhibition, catalog: Exhibition[], northCopy = false): Tour {
  const plan = wings(catalog)
  const numbered = exhibit.id.startsWith('r')
  const wing: Gate = numbered
    ? studyWing(exhibit.id)
    : northCopy || exhibit.id > ENTRANCE
      ? -2
      : plan[1].some((e) => e.id === exhibit.id)
        ? 1
        : -1
  const commissions = (side: Gate) => (side === 2 ? 0n : BigInt(plan[side].length))
  const index = numbered
    ? commissions(wing) + BigInt(exhibit.id.slice(studyPrefix[wing].length))
    : BigInt(wing === 2 ? -1 : plan[wing].findIndex((e) => e.id === exhibit.id))
  const position = exhibit === HUB ? { u: 0n, v: 0n } : turn(locate(index), wing)
  // Keep the same visible shoreline on both halves of each ceremonial bridge.
  const window =
    exhibit === HUB || index === 0n ? { u: -Number(position.u), v: -Number(position.v) } : { u: 0, v: 0 }
  const tiles: Tile[] = [],
    installations: Placement[] = []
  // From the upper ring the eye clears the first five rows. Continue the same
  // address graph beyond the floor texture window for the long views.
  const horizon: Tile[] = []
  for (let u = window.u - HORIZON; u <= window.u + HORIZON; u++)
    for (let v = window.v - HORIZON; v <= window.v + HORIZON; v++) {
      const p = { u: position.u + BigInt(u), v: position.v + BigInt(v) }
      const a = address(p)
      if (!a) continue
      const hubGate = a.index === 0n && a.wing ? OPPOSITE[a.wing] : undefined
      const gates = GATES.filter((g) => {
        if (!a.wing) return true
        if (g === hubGate) return true
        const b = address(neighbour(p, g))
        return b?.wing === a.wing && joined(a.index, b.index)
      })
      const tile: Tile = { u, v, rank: a.rank, gates, hubGate }
      const distant = Math.max(Math.abs(u - window.u), Math.abs(v - window.v)) > WINDOW
      const room = !a.wing ? HUB : a.wing !== 2 ? plan[a.wing][Number(a.index)] : undefined
      if (a.wing && !room) {
        tile.key = studyPrefix[a.wing] + (a.index - commissions(a.wing))
        if (!u && !v) tile.exhibit = exhibit
        else if (hubGate) tile.exhibit = studiesFor(tile.key)
      }
      if (room) {
        tile.exhibit = room
        const duplicate = a.wing === -2 && room.id === ENTRANCE
        tile.key = duplicate ? 'north:' + room.id : room.id
        tile.exteriorTint = room.materials?.exteriorTint
        if (!distant && room.artifact && !duplicate)
          installations.push({ id: room.id, tile, artifact: placement(room, tile) })
      }
      if (distant) horizon.push(tile)
      else tiles.push(tile)
    }
  const center = tiles.find((t) => !t.u && !t.v)!
  const hub = tiles.find((t) => t.exhibit === HUB) ?? horizon.find((t) => t.exhibit === HUB)
  const tour: Tour = {
    exhibit,
    tiles,
    horizon,
    installations,
    center,
    window,
    hub,
    onward: center.gates[0],
    back: center.gates[0],
    neighbours: {},
  }
  for (const gate of center.gates) {
    const tile = atGate(tour, gate)!
    if (tile === hub || tile.rank === center.rank - 4n) tour.back = gate
    if (tile.rank === center.rank + 4n) tour.onward = gate
    tour.neighbours[gate] = tile.exhibit ?? studiesFor(tile.key!)
    const reverse = installations.find((i) => i.tile === tile && i.artifact.gate === OPPOSITE[gate])
      ?.artifact.reverseView
    if (reverse) tour.outlook = { owner: tile.exhibit!.id, side: gate, view: reverse }
  }
  const art = installations.find((i) => i.tile === center)?.artifact
  if (art) tour.outlook = { owner: exhibit.id, side: art.gate, view: art.view }
  return tour
}
