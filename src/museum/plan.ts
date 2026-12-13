import type { Archetype, Exhibition, Viewpoint } from '../../shared/museum'
import { randomSource } from '../../shared/rooms'
import { DELTA, doorWall, type Gate, type Tour } from './labyrinth'

import { APOTHEM, REVEAL, INTERVAL, HUB_RADIUS, CAUSEWAY } from './dimensions'
export * from './dimensions'

const styles: Archetype[] = ['nave', 'enfilade', 'rotunda', 'chamber']
export function architecture(exhibit: Exhibition) {
  return (
    exhibit.archetype ?? styles[Math.floor(randomSource(exhibit.id + ':architecture')() * styles.length)]
  )
}

// Metres, clockwise from the front wall. Each of the four diagonal walls can open.
export const SPAN = 2 * APOTHEM * Math.tan(Math.PI / 8)
export const HEIGHT = 5.95
export const EYE = 1.69
export const HANG = 2.14
export const PORTAL = 2.52
export const THROAT = { halfWidth: PORTAL + 0.05, height: 5.17, sleeve: 2.4 }
export const PORTAL_RANGE = 40
export const LINTEL = 2.18
export const OCTANT = Math.PI / 4
export const NEAR = 0.75
export const PAIR_SPACING = 1.34

/** Always give the first work a full wall. At a fork, two smaller works
 * share a pool of light. A crossing can have a pair on either side. */
export function hanging(gates: readonly Gate[]) {
  const result: { wall: number; offset: number }[] = []
  const doors = gates.map((gate) => doorWall[gate])
  for (const wall of [0, 7, 6, 5, 4, 3, 2, 1]) {
    if (doors.includes(wall)) continue
    const pair =
      (wall === 6 && (gates.length === 4 || (gates.length === 3 && doors.includes(7)))) ||
      (wall === 2 && (gates.length === 4 || (gates.length === 3 && !doors.includes(7))))
    if (pair) result.push({ wall, offset: PAIR_SPACING })
    result.push({ wall, offset: pair ? -PAIR_SPACING : 0 })
  }
  return result.slice(0, 6)
}

export function mount(
  index: number,
  aspect: number,
  gates: readonly Gate[] = [1, -1],
  style?: Archetype,
) {
  const { wall, offset } = hanging(gates)[index]
  const tall = style === 'nave' && !offset
  const width = tall
    ? Math.min(4.42, (index === 0 ? 5.4 : 4.65) * aspect)
    : offset
      ? Math.min(2.15, 2.1 * aspect)
      : Math.min(index === 0 ? 4.28 : 3.58, (index === 0 ? 3 : 2.75) * aspect)
  const height = width / aspect
  return {
    width,
    height,
    center: tall ? Math.max(2.6, height / 2 + 0.95) : HANG,
    angle: wrap(wall * OCTANT),
    offset,
  }
}

export function direction(yaw: number) {
  return { x: Math.sin(yaw), z: -Math.cos(yaw) }
}

export function wrap(a: number) {
  return Math.atan2(Math.sin(a), Math.cos(a))
}

export type Pose = { x: number; z: number; yaw: number; pitch: number }
export const origin = (portrait: boolean, style?: Archetype): Pose => ({
  x: portrait ? -1.44 : -1.25,
  z: portrait ? 1.58 : 3.08,
  yaw: portrait ? 0.195 : 0.14,
  pitch: portrait
    ? 0.049
    : style === 'nave' || style === 'rotunda'
      ? 0.295
      : style === 'enfilade'
        ? 0.19
        : 0.063,
})

/** Collision uses the same eight planes as the rendered chamber. */
export function constrain(point: { x: number; z: number }) {
  for (let pass = 0; pass < 2; pass++) {
    for (let i = 0; i < 8; i++) {
      const { x, z } = direction(i * OCTANT)
      const crossed = point.x * x + point.z * z - (APOTHEM - NEAR)
      if (crossed > 0) {
        point.x -= crossed * x
        point.z -= crossed * z
      }
    }
  }
  return point
}

// Inner edges of the coping, measured in the rotunda's cardinal frame.
export const VOID_RADIUS = 17.2
export const CROSS_HALF = 2.6
export const COPING_WIDTH = 0.105
export function span(tour: Tour, side: Gate) {
  const hub = tour.center === tour.hub
  const back = tour.center.hubGate === side
  if (!hub && !back)
    return { length: INTERVAL, start: THRESHOLD, end: INTERVAL - THRESHOLD, middle: INTERVAL / 2 }
  const start = hub ? HUB_RADIUS : REVEAL
  return { length: 2 * INTERVAL, start, end: start + CAUSEWAY, middle: start + CAUSEWAY / 2 }
}
export const HALF_BRIDGE = 1.08
export const THRESHOLD = APOTHEM - NEAR
export const axisOf = (p: { x: number; z: number }) => (p.x - p.z) * Math.SQRT1_2
export const lateral = (p: { x: number; z: number }) => (p.x + p.z) * Math.SQRT1_2
export const onAxis = (u: number, v = 0) => ({ x: (u + v) * Math.SQRT1_2, z: (v - u) * Math.SQRT1_2 })

export const heading = (gate: Gate) => wrap(doorWall[gate] * OCTANT)
export function gatePoint(gate: Gate, distance: number, side = 0) {
  const [du, dv] = DELTA[gate]
  return onAxis(distance * du - side * dv, distance * dv + side * du)
}
export function along(gate: Gate, p: { x: number; z: number }) {
  const [du, dv] = DELTA[gate]
  return axisOf(p) * du + lateral(p) * dv
}
export function nearest(p: { x: number; z: number }): Gate {
  const u = axisOf(p),
    v = lateral(p)
  return Math.abs(u) > Math.abs(v) ? (u > 0 ? 1 : -1) : v > 0 ? 2 : -2
}
export function bridgeAt(p: { x: number; z: number }) {
  const gate = nearest(p)
  if (along(gate, p) > THRESHOLD + 0.0001) return gate
}
export const depth = (p: { x: number; z: number }) => Math.max(Math.abs(axisOf(p)), Math.abs(lateral(p)))

/** Project a sightline from eye height onto the circular opening. From
 * the causeway the nearer opening is behind you. The far one belongs to
 * the neighbouring chamber, whose own hit targets are still asleep. */
export function sightline(
  p: { x: number; z: number },
  ray: { x: number; y: number; z: number },
  gates: readonly Gate[],
  radius = PORTAL,
  hubGate?: Gate,
) {
  const crossing = bridgeAt(p)
  const distance = crossing
    ? crossing === hubGate
      ? 2 * INTERVAL - HUB_RADIUS
      : INTERVAL - REVEAL
    : APOTHEM
  for (const side of gates) {
    if (crossing && crossing !== side) continue
    const advance = along(side, ray)
    if (advance < 0.2) continue
    const length = (distance - along(side, p)) / advance
    const { x, z } = gatePoint(side, distance)
    const height = EYE + length * ray.y
    if (
      height > 0 &&
      Math.hypot(p.x + length * ray.x - x, p.z + length * ray.z - z, height - LINTEL) < radius
    )
      return side
  }
}

/** Keep the visitor on the width of an actual bridge. Closed sides of
 * the same room use the octagonal wall collision planes. */
export function limitStep(
  from: { x: number; z: number },
  to: { x: number; z: number },
  gates: readonly Gate[] = [1, -1],
) {
  const gate = nearest(to)
  const u = along(gate, to)
  const [du, dv] = DELTA[gate]
  const v = lateral(to) * du - axisOf(to) * dv
  if (gates.includes(gate) && u > THRESHOLD && (Math.abs(v) < HALF_BRIDGE || bridgeAt(from) === gate)) {
    return gatePoint(gate, u, Math.max(-HALF_BRIDGE, Math.min(HALF_BRIDGE, v)))
  }
  return constrain({ ...to })
}

// The bench parallels the east picture wall, clear of the four diagonal
// routes. Resolve against its nearest edge, leaving room for the viewer.
export const bench = { x: 5.68, z: 0, width: 0.55, length: 2.4 }
export function avoidBench(point: { x: number; z: number }) {
  const dx = point.x - bench.x,
    dz = point.z - bench.z
  const x = bench.width / 2 + 0.32 - Math.abs(dx),
    z = bench.length / 2 + 0.32 - Math.abs(dz)
  if (x > 0 && z > 0) {
    if (x < z) point.x += dx < 0 ? -x : x
    else point.z += dz < 0 ? -z : z
  }
  return point
}

export function smooth(t: number) {
  const p = Math.max(0, Math.min(1, t))
  return p * p * p * (p * (p * 6 - 15) + 10)
}

// Turn to the water once the visitor has cleared the stone reveal.
export function bridgeView(
  side: Gate,
  progress = 1,
  view?: Viewpoint,
  aspect = 1,
  middle = INTERVAL / 2,
): Pose {
  const {
    yaw,
    pitch,
    setback = 0.44,
    aspectMargin = 0,
    lateralMargin = 0,
  } = view ?? { yaw: -OCTANT + side * 0.017, pitch: 0.094 }
  const from = THRESHOLD - 0.16
  const u = from + (middle - setback - from) * smooth(progress)
  const t = smooth((progress - 0.27) / 0.73)
  const bearing = heading(side)
  const margin = Math.min(aspectMargin, Math.max(0, (aspect - 0.7) * 0.183))
  return {
    ...gatePoint(side, u, -margin * lateralMargin * t),
    yaw: bearing + wrap(yaw - margin - bearing) * t,
    pitch: 0.028 + t * (pitch - 0.028),
  }
}

/** Keep to the centre line until the inner reveal has passed. In a solo
 * exhibition take a wider turn so the visitor sees the first plate from
 * any approach. Elsewhere follow the direction of the crossing. */
export function arrival(
  portrait: boolean,
  side: Gate,
  first: boolean,
  series = false,
  middle = INTERVAL / 2,
  style?: Archetype,
) {
  const home = origin(portrait, style)
  const start = -(first ? 11.65 : middle)
  const bearing = heading(side)
  const [du, dv] = DELTA[side]
  const last = series ? along(side, home) : axisOf(home)
  const offset = series ? lateral(home) * du - axisOf(home) * dv : lateral(home)
  const arc = series ? wrap(home.yaw - bearing) : home.yaw - OCTANT
  return (progress: number): Pose => {
    // A running start on the second half of a bridge preserves velocity through the rebase.
    const k = first
      ? progress * progress * (3 - 2 * progress)
      : progress * (1 + progress - progress * progress)
    const u = start + (last - start) * k
    const turnStart = first ? 0.055 : 0.32
    const turn = series ? smooth((progress - 0.27) / 0.73) : smooth((k - turnStart) / (1 - turnStart))
    const v = offset * smooth((u + APOTHEM) / (last + APOTHEM))
    return {
      ...gatePoint(side, u, v),
      yaw: bearing + arc * turn,
      pitch: 0.03 + (home.pitch - 0.03) * turn,
    }
  }
}
