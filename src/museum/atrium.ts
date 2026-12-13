import * as T from 'three'
import { directory, tree, wellRadius, radial, northLintel, doors } from './atrium-landmark'
import { HALF_BRIDGE, REVEAL, INTERVAL, axisOf, lateral, onAxis, heading, type Pose } from './plan'

const { PI } = Math
const { clamp } = T.MathUtils
const V = T.Vector3
export const portals = [-2, 1, -1, 2] as const
export function hero(aspect: number, parallax: T.Vector2) {
  const portrait = aspect < 0.92
  return {
    ...onAxis(parallax.x * 0.17 + (portrait ? 0.66 : 0), portrait ? 29.4 : 25.2),
    height: portrait ? 1.92 : 2.2,
    yaw: heading(-2) + parallax.x * 0.009,
    pitch: (portrait ? 0.63 : 0.543) + parallax.y * 0.009,
    fov: portrait ? clamp(135 - aspect * 20, 120, 127) : clamp(104 + (1.6 - aspect) * 6, 101, 109),
    shift: portrait ? 0 : 0.07,
  }
}
export function landing(): Pose {
  return { ...onAxis(0, 25.2), yaw: heading(-2), pitch: 0.065 }
}

export function local(p: { x: number; z: number }) {
  return new V(axisOf(p), 0, lateral(p))
}
const handoff = 2 * INTERVAL - REVEAL
const outer = 25.42,
  pool = 17.32,
  bridge = 2.46
export const walkable = (v: T.Vector3) =>
  (v.length() <= outer + 0.001 && (Math.abs(v.x) <= bridge || v.length() >= pool - 0.001)) ||
  (Math.max(Math.abs(v.x), Math.abs(v.z)) >= 25 &&
    Math.max(Math.abs(v.x), Math.abs(v.z)) <= handoff &&
    Math.min(Math.abs(v.x), Math.abs(v.z)) <= HALF_BRIDGE)
const obstacles = [
  { center: tree, radius: wellRadius },
  { center: directory, radius: 0.64 },
]
export function atriumStep(from: Pose, to: { x: number; z: number }) {
  const next = local(to),
    prev = local(from)
  const axis = Math.abs(next.x) > Math.abs(next.z) ? 'x' : 'z'
  const side = axis === 'x' ? 'z' : 'x'
  if (
    Math.abs(next[axis]) > 25 &&
    (Math.abs(next[side]) <= HALF_BRIDGE || Math.abs(prev[axis]) > outer)
  ) {
    next[side] = clamp(next[side], -HALF_BRIDGE, HALF_BRIDGE)
  } else next.clampLength(0, outer)
  if (!walkable(next)) {
    if (Math.abs(prev.x) <= bridge && Math.abs(prev.z) < pool) next.x = clamp(next.x, -bridge, bridge)
    else next.setLength(pool)
  }
  for (const { center, radius } of obstacles) {
    if (next.distanceTo(center) < radius) next.sub(center).setLength(radius).add(center)
  }
  if (!walkable(next)) next.copy(prev)
  return onAxis(next.x, next.z)
}

// Only compute a route on a floor click. Visibility edges include both bridge
// entrances, so a destination across the water needn't require a whole lap.
export function pathTo(start: T.Vector3, end: T.Vector3) {
  const nodes = [
    start,
    end,
    new V(0, 0, 18.6),
    new V(0, 0, -18.6),
    ...doors.map(({ angle }) => radial(angle, 25.32)),
  ]
  for (let i = 0; i < 32; i++) nodes.push(radial((i * PI) / 16, 21.3))
  const point = new V()
  const segment = new T.Line3()
  const visible = (a: T.Vector3, b: T.Vector3) => {
    segment.set(a, b)
    for (const axis of ['x', 'z'] as const) {
      const side = axis === 'x' ? 'z' : 'x'
      if (
        Math.max(Math.abs(a[axis]), Math.abs(b[axis])) > outer &&
        Math.max(Math.abs(a[side]), Math.abs(b[side])) > HALF_BRIDGE + 0.001
      )
        return false
    }
    for (const { center, radius } of obstacles)
      if (segment.closestPointToPoint(center, true, point).distanceTo(center) < radius - 0.01)
        return false
    // The excluded area is the part of the disk on either side of the strip.
    // Test the closest point and the two intersections with the strip edges.
    segment.closestPointToPoint(new V(), true, point)
    if (!walkable(point)) return false
    if (b.x !== a.x)
      for (const side of [-bridge, bridge]) {
        const t = (side - a.x) / (b.x - a.x)
        if (t > 0 && t < 1 && point.lerpVectors(a, b, t).length() < pool) return false
      }
    return true
  }
  const cost = nodes.map((_, i) => (i ? Infinity : 0)),
    via: number[] = []
  const pending = new Set(nodes.keys())
  while (pending.size) {
    let i = -1,
      best = Infinity
    for (const k of pending)
      if (cost[k] < best) {
        i = k
        best = cost[k]
      }
    if (i < 0) break
    if (i === 1) {
      const result: T.Vector3[] = []
      for (let j = 1; j !== 0; j = via[j]) result.unshift(nodes[j])
      return result
    }
    pending.delete(i)
    for (const j of pending) {
      const distance = best + nodes[i].distanceTo(nodes[j])
      if (distance < cost[j] && visible(nodes[i], nodes[j])) {
        cost[j] = distance
        via[j] = i
      }
    }
  }
  return []
}

const bounds = new T.Box3(new V(-0.54, 0, -0.12), new V(0.54, 2.44, 0.12))
const directoryLocal = new T.Matrix4().makeRotationY(0.34).setPosition(directory).invert()
const floor = new T.Plane(new V(0, 1, 0), 0)
const targets = doors.map(({ angle }) => radial(angle, 1))

// Transform the ray into the same cardinal frame as the geometry.
export function atriumHit(world: T.Ray) {
  const ray = world.clone().applyMatrix4(new T.Matrix4().makeRotationY(-Math.PI / 4))
  const hit = new V()
  const ground = ray.intersectPlane(floor, new V())
  const distance = ground ? ground.distanceTo(ray.origin) : Infinity
  const sign = ray.clone().applyMatrix4(directoryLocal)
  if (sign.intersectBox(bounds, hit) && sign.origin.distanceTo(hit) < distance) {
    if (hit.z < 0.119 || hit.y < 1.179 || hit.y > 2.207) return null
    return { door: clamp(Math.floor((2.207 - hit.y) / 0.257), 0, 3) }
  }
  for (const [door, normal] of targets.entries()) {
    if (normal.dot(ray.direction) <= 0) continue
    for (const r of [26.1, handoff]) {
      const t = ray.distanceToPlane(new T.Plane(normal, -r))
      if (t === null || t >= distance) continue
      ray.at(t, hit)
      if (
        hit.y >= 0 &&
        hit.y <= (r === handoff ? 6 : northLintel + 1.43) &&
        hit.setY(0).distanceTo(normal.clone().multiplyScalar(r)) < 3.1
      )
        return { door }
    }
  }
  if (!ground) return null
  if (Math.abs(ground.length() - 17.2) < 0.54 && Math.abs(ground.x) > 2.56) return { door: doors.length }
  return walkable(ground) ? { ground } : null
}
