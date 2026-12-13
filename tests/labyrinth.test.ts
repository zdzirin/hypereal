import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Scene, InstancedMesh } from 'three'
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
