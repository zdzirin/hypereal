import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Scene, InstancedMesh, Ray, Vector3 } from 'three'
import { opening } from '../server/opening'
import { studiesFor } from '../shared/rooms'
import {
  HUB,
  WIDTH,
  siteIndex,
  GATES,
  OPPOSITE,
  DELTA,
  doorWall,
  explore,
  locate,
  paths,
  rankAt,
} from '../src/museum/labyrinth'
import {
  CROSS_HALF,
  VOID_RADIUS,
  onAxis,
  span,
  along,
  arrival,
  gatePoint,
  hanging,
  heading,
  INTERVAL,
  limitStep,
  origin,
  sightline,
  THRESHOLD,
  wrap,
} from '../src/museum/plan'
import { atriumHit, atriumStep, local, pathTo, walkable } from '../src/museum/atrium'
import { directory, tree, wellRadius } from '../src/museum/atrium-landmark'
import { Shore } from '../src/museum/shore'

test('the winding path is continuous, every turn reversible and all six frames have walls', () => {
  const kinds = new Set<number>()
  for (const n of [
    ...Array.from({ length: 2500 }, (_, i) => BigInt(i)),
    2n ** 256n - 1n,
    2n ** 256n,
    10n ** 91n + 5n,
  ]) {
    const p = locate(n)
    assert.equal(rankAt(p), n)
    assert.ok(p.v >= 2n && p.u * p.u < p.v * p.v)
    const gates = paths(p)
    kinds.add(gates.length)
    const rooms = gates.map((gate) => {
      const [x, y] = DELTA[gate]
      const point = { u: p.u + BigInt(x), v: p.v + BigInt(y) }
      if (rankAt(point) >= 0n) assert.ok(paths(point).includes(OPPOSITE[gate]))
      return rankAt(point)
    })
    assert.ok(rooms.includes(n + 1n))
    assert.ok(rooms.includes(n - 1n))
    const frames = hanging(gates)
    assert.equal(frames.length, 6)
    assert.equal(new Set(frames.map(({ wall, offset }) => wall + ':' + offset)).size, 6)
    for (const { wall } of frames) assert.ok(!gates.some((gate) => doorWall[gate] === wall))
  }
  assert.deepEqual([...kinds].sort(), [2, 3, 4])
})

function floorHit(x: number, z: number) {
  const p = onAxis(x, z)
  return atriumHit(new Ray(new Vector3(p.x, 1.72, p.z), new Vector3(0, -1, 0)))
}

function step(x: number, z: number, dx: number, dz: number) {
  return local(atriumStep({ ...onAxis(x, z), yaw: 0, pitch: 0 }, onAxis(x + dx, z + dz)))
}

test('the four basalt arms meet at a walkable center with straight routes between opposite doors', () => {
  for (const gate of GATES) {
    const end = local(gatePoint(gate, 25.32))
    const start = end.clone().negate()
    assert.deepEqual(pathTo(start, end), [end])
    for (const offset of [-2.4, 0, 2.4]) {
      for (let d = 0; d <= 24; d += 0.25) {
        const p = local(gatePoint(gate, d, offset))
        assert.ok(walkable(p))
        assert.ok(floorHit(p.x, p.z)?.ground)
      }
    }
  }
})

test('all four holes reject floor clicks and stop movement along both sides and the arc', () => {
  for (const x of [-1, 1])
    for (const z of [-1, 1]) {
      for (const d of [3, 8, (VOID_RADIUS - 0.03) / Math.SQRT2]) {
        const hole = new Vector3(x * d, 0, z * d)
        assert.equal(walkable(hole), false)
        assert.equal(floorHit(hole.x, hole.z), null)
        assert.deepEqual(pathTo(new Vector3(), hole), [])
      }
      const a = step(2.4 * x, 8 * z, 0.7 * x, 0.3 * z)
      const b = step(8 * x, 2.4 * z, 0.3 * x, 0.7 * z)
      assert.ok(walkable(a) && walkable(b))
      assert.ok(a.x * x >= 2.4 && a.x * x < CROSS_HALF && Math.abs(a.z * z - 8.3) < 1e-6)
      assert.ok(b.z * z >= 2.4 && b.z * z < CROSS_HALF && Math.abs(b.x * x - 8.3) < 1e-6)
      const arc = step(12.4 * x, 12.4 * z, -0.5 * x, -0.5 * z)
      assert.ok(walkable(arc) && arc.length() > VOID_RADIUS && arc.length() < VOID_RADIUS + 0.25)
    }
})

test('turning between adjacent arms never clips a hole, including near the inside corners', () => {
  for (const x of [-1, 1])
    for (const z of [-1, 1]) {
      for (const offset of [0, 2.4]) {
        const start = new Vector3(x * 10, 0, z * offset)
        const end = new Vector3(x * offset, 0, z * 10)
        const route = pathTo(start, end)
        assert.equal(route.at(-1), end)
        assert.ok(route.some((p) => Math.max(Math.abs(p.x), Math.abs(p.z)) < CROSS_HALF))
        let from = start
        for (const to of route) {
          for (let i = 0; i <= 100; i++)
            assert.ok(walkable(new Vector3().lerpVectors(from, to, i / 100)))
          from = to
        }
      }
    }
})

test('the terrace encircles the cross and keeps both fixtures clear of its curbs', () => {
  for (let i = 0; i < 360; i++) {
    const a = (i * Math.PI) / 180
    assert.ok(walkable(new Vector3(22 * Math.cos(a), 0, 22 * Math.sin(a))))
  }
  for (const [p, radius] of [
    [tree, wellRadius],
    [directory, 0.64],
  ] as const) {
    assert.ok(p.length() - radius > VOID_RADIUS + 0.2)
    assert.ok(Math.min(Math.abs(p.x), Math.abs(p.z)) - radius > CROSS_HALF)
  }
})

test('all four causeways are reversible across midnight with identical physical midpoints', () => {
  for (const catalog of [opening, [studiesFor('2027-01-06'), ...opening]]) {
    const hub = explore(HUB, catalog)
    assert.equal(hub.neighbours[-2], catalog[0])
    assert.equal(hub.neighbours[1]?.id, '2026-12-11')
    assert.equal(hub.neighbours[-1]?.id, '2026-12-04')
    assert.equal(hub.neighbours[2]?.id, 'r0')
    for (const gate of GATES) {
      const room = explore(hub.neighbours[gate]!, catalog, gate === -2)
      const back = OPPOSITE[gate]
      assert.equal(room.neighbours[back], HUB)
      assert.equal(room.hub!.u, 2 * DELTA[back][0])
      assert.equal(room.hub!.v, 2 * DELTA[back][1])
      const a = span(hub, gate),
        b = span(room, back)
      assert.deepEqual(a, { length: 64, start: 29.5, end: 53.5, middle: 41.5 })
      assert.equal(b.middle, 22.5)
      for (let i = 0; i <= 24; i++) {
        const d = a.start + i
        assert.ok(Math.abs((d - a.start) / 24 - (1 - (64 - d - b.start) / 24)) < 1e-8)
      }
    }
  }
})

test('every pavilion has a return path, six mounts and an actual bridge for its installation', () => {
  const catalog = [
    ...Array.from({ length: 60 }, (_, i) => studiesFor(String(2100 - i) + '-01-01')),
    ...opening,
    studiesFor('2026-12-02'),
  ]
  for (const entry of [...catalog, studiesFor('r0'), studiesFor('r1'), studiesFor('r' + 2n ** 256n)]) {
    const tour = explore(entry, catalog)
    assert.equal(hanging(tour.center.gates).length, 6)
    if (tour.outlook) assert.ok(tour.center.gates.includes(tour.outlook.side))
    for (const gate of tour.center.gates) {
      const next = explore(tour.neighbours[gate]!, catalog)
      assert.equal(next.neighbours[OPPOSITE[gate]]?.id, entry.id)
    }
  }
})

test('in all four directions a physical crossing matches the camera flight', () => {
  for (const gate of GATES) {
    const from = gatePoint(gate, 6),
      target = gatePoint(gate, 7)
    assert.ok(along(gate, limitStep(from, target, [])) <= THRESHOLD + 0.0001)
    assert.ok(along(gate, limitStep(from, target, [gate])) > THRESHOLD)
    for (const narrow of [true, false]) {
      const flight = arrival(narrow, gate, false)
      const start = flight(0)
      assert.ok(Math.abs(along(gate, start) + INTERVAL / 2) < 0.00001)
      assert.ok(Math.abs(wrap(heading(gate) - start.yaw)) < 0.00001)
      for (let n = 0; n < 100; n++) {
        const a = flight(n / 100),
          b = flight((n + 1) / 100)
        assert.ok(Math.hypot(a.x - b.x, a.z - b.z) < 0.34)
        assert.ok(Math.abs(wrap(a.yaw - b.yaw)) < 0.065)
      }
    }
  }
})

test('distant buildings fit the GPU buffers even at four-way crossings', () => {
  const scene = new Scene()
  const shore = new Shore(scene)
  const passages = new Float32Array(WIDTH * WIDTH * 4)
  const order = opening
  const rooms = [
    ...order,
    ...Array.from({ length: 60 }, (_, i) => studiesFor('r' + i)),
    studiesFor('r' + 2n ** 256n),
  ]
  for (const entry of rooms) {
    const tour = explore(entry, order)
    shore.update(tour, passages)
    for (const mesh of scene.children) {
      assert.ok(mesh instanceof InstancedMesh)
      assert.ok(mesh.count <= mesh.instanceMatrix.count)
      assert.ok(mesh.count <= mesh.instanceColor!.count)
    }
    const start = siteIndex(tour.center, tour) * 4
    assert.deepEqual(
      Array.from(passages.slice(start, start + 4)),
      GATES.map((gate) => Number(tour.center.gates.includes(gate))),
    )
  }
  shore.dispose()
})

test('a sightline can reach the door at the far end of an open bridge', () => {
  for (const gate of GATES) {
    const ray = { ...gatePoint(gate, 1), y: 0 }
    for (const distance of [0, 5, 8, 12, 15.8]) {
      const start = gatePoint(gate, distance)
      assert.equal(sightline(start, ray, GATES), gate)
      assert.equal(sightline(start, ray, [OPPOSITE[gate]]), undefined)
      assert.equal(sightline(start, { ...ray, y: 2 }, [gate]), undefined)
    }
  }
})

test('all approaches to a series settle on the opening work', () => {
  for (const portrait of [false, true])
    for (const gate of GATES) {
      const home = origin(portrait)
      const walk = arrival(portrait, gate, false, true)
      const end = walk(1)
      assert.ok(Math.hypot(end.x - home.x, end.z - home.z, wrap(end.yaw - home.yaw)) < 1e-6)
      for (let i = 0; i < 100; i++) {
        const a = walk(i / 100),
          b = walk((i + 1) / 100)
        assert.ok(Math.abs(wrap(a.yaw - b.yaw)) < 0.07)
        if (along(gate, a) < -7.35) assert.ok(Math.hypot(a.x, a.z) + along(gate, a) < 1e-6)
      }
    }
})
