import * as T from 'three'
import { Reflector } from 'three/addons/objects/Reflector.js'
import * as shaders from './atrium-materials'

const { PI, sin, cos, hypot, atan2 } = Math
const { clamp, lerp, smoothstep } = T.MathUtils
const bay = PI / 6
const V = T.Vector3
const radial = (a: number, r: number, y = 0) => new V(sin(a) * r, y, -cos(a) * r)
const tree = new V(6.4, 0, 13.32)
const directory = new V(-5.45, 0, 14.12)

const doors = [
  { label: 'TODAY', angle: 0 },
  { label: 'OPENING GALLERY', angle: 3 * bay },
  { label: 'EXHIBITIONS', angle: -3 * bay },
  { label: 'COLLECTION', angle: -2 * bay },
  { label: 'ARCHIVE & ROOMS', angle: -4 * bay },
]

type Events = {
  ready: () => void
  failed: () => void
  title: () => void
  moved: () => void
  locked: (value: boolean) => void
  prompt: (index: number) => void
  visit: (index: number) => void
  lockError: () => void
}

// Each batch carries material number and baked occlusion per vertex. UVs in
// metres keep the scale of formwork continuous between adjacent curved panels.
class Batch {
  positions: number[] = []
  uv: number[] = []
  finish: number[] = []
  indices: number[] = []
  transform = new T.Matrix4()
  place(origin = new V(), angle = 0) {
    this.transform.makeRotationY(angle).setPosition(origin)
  }
  quad(
    a: T.Vector3,
    b: T.Vector3,
    c: T.Vector3,
    d: T.Vector3,
    kind = 0,
    shade = 1,
    upper = shade,
    uv?: number[],
  ) {
    const i = this.positions.length / 3
    for (const v of [a, b, c, d])
      this.positions.push(...v.clone().applyMatrix4(this.transform).toArray())
    this.indices.push(i, i + 1, i + 2, i, i + 2, i + 3)
    this.finish.push(kind, shade, kind, shade, kind, upper, kind, upper)
    if (uv) this.uv.push(...uv)
    else {
      const n = new V().subVectors(b, a).cross(new V().subVectors(d, a))
      const horizontal = Math.abs(n.y) > Math.max(Math.abs(n.x), Math.abs(n.z))
      for (const v of [a, b, c, d])
        this.uv.push(horizontal || Math.abs(n.z) > Math.abs(n.x) ? v.x : v.z, horizontal ? v.z : v.y)
    }
  }
  box(x: number, y: number, z: number, w: number, h: number, d: number, kind = 0, shade = 1) {
    const v = (i: number) =>
      new V(x + (i & 1 ? w : -w) / 2, y + (i & 2 ? h : -h) / 2, z + (i & 4 ? d : -d) / 2)
    for (const [a, b, c, e] of [
      [0, 1, 3, 2],
      [4, 5, 7, 6],
      [0, 4, 6, 2],
      [1, 5, 7, 3],
      [0, 1, 5, 4],
      [2, 3, 7, 6],
    ])
      this.quad(v(a), v(b), v(c), v(e), kind, shade)
  }
  build() {
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(this.positions, 3))
    g.setAttribute('uv', new T.Float32BufferAttribute(this.uv, 2))
    g.setAttribute('finish', new T.Float32BufferAttribute(this.finish, 2))
    g.setIndex(this.indices)
    return g
  }
}

function colonnade() {
  const g = new Batch()
  const span = bay * 0.447
  // The arch is sprung at 8.4 m. Its soffit runs through the full depth of the ambulatory.
  const edge = (i: number) => span * sin(PI * (i / 32 - 0.5))
  const rise = (i: number) => 8.4 + 5.12 * sin((PI * i) / 32)
  for (let i = 0; i < 32; i++) {
    const a = edge(i),
      b = edge(i + 1),
      h = rise(i),
      k = rise(i + 1)
    for (const r of [21.45, 24.9])
      g.quad(radial(a, r, h), radial(b, r, k), radial(b, r, 14.25), radial(a, r, 14.25), 0, 1.04, 0.72)
    g.quad(
      radial(a, 21.45, h),
      radial(b, 21.45, k),
      radial(b, 24.9, k),
      radial(a, 24.9, h),
      0,
      0.73,
      1.08,
    )
  }
  for (const s of [-1, 1]) {
    const a = s * span,
      b = s * bay * 0.5
    for (const r of [21.45, 24.9])
      g.quad(radial(a, r), radial(b, r), radial(b, r, 14.25), radial(a, r, 14.25), 0, 0.98, 0.85)
    g.quad(radial(a, 21.45), radial(a, 24.9), radial(a, 24.9, 8.4), radial(a, 21.45, 8.4), 0, 1.12, 0.83)
  }
  for (let i = 0; i < 16; i++) {
    const a = bay * (i / 16 - 0.5),
      b = a + bay / 16
    const band = (r: number, y: number, R: number, Y: number, ao: number, kind = 0, top = ao) =>
      g.quad(radial(a, r, y), radial(b, r, y), radial(b, R, Y), radial(a, R, Y), kind, ao, top)
    band(24.87, 14.25, 24.87, 24.6, 0.59, 0, 0.34)
    for (const floor of [14.25, 19.34, 24.6]) {
      band(21.31, floor - 0.59, 24.87, floor - 0.59, 0.56)
      band(21.31, floor - 0.59, 21.31, floor, 1.05)
      band(21.31, floor, 24.87, floor, 0.84)
      if (floor === 24.6) continue
      band(21.4, floor, 21.4, floor + 0.41, 0.89)
      band(21.4, floor + 0.41, 21.65, floor + 0.41, 1)
      band(21.47, floor + 1, 21.47, floor + 1.06, 1.32, 1)
      g.place(radial(a, 21.48), -a)
      g.box(0, floor + 0.7, 0, 0.035, 0.6, 0.035, 1, 1.4)
      g.place()
    }
  }
  g.place(radial(bay * 0.5, 22.98), -bay * 0.5)
  g.box(0, 12, 0, 1.06, 24, 3.66)
  return g.build()
}

// A single stepped, spherical voussoir repeated around the axis. Each ring
// has a lip, two returns and a recessed back, including the shadow under each lip.
function coffers() {
  const g = new Batch()
  const width = PI / 18
  const end = Math.acos(9.8 / 21.31)
  for (let j = 0; j < 7; j++) {
    const height = end / 7,
      bottom = j * height
    const v = (x: number, y: number, d: number) => {
      const t = bottom + height * y
      return radial(width * (x - 0.5), (21.31 + d) * cos(t), 24.6 + (21.31 + d) * sin(t))
    }
    const frame = (inset: number, depth: number) => [
      v(inset, inset, depth),
      v(1 - inset, inset, depth),
      v(1 - inset, 1 - inset, depth),
      v(inset, 1 - inset, depth),
    ]
    let last = frame(0, 0)
    for (const [inset, depth, shade, back] of [
      [0.087, 0, 1.06, 1],
      [0.105, 0.24, 0.87, 0.53],
      [0.159, 0.24, 0.86, 0.94],
      [0.18, 0.47, 0.71, 0.46],
      [0.224, 0.47, 0.74, 0.81],
      [0.24, 0.66, 0.56, 0.37],
    ]) {
      const next = frame(inset, depth)
      for (let i = 0; i < 4; i++) {
        const k = (i + 1) % 4
        g.quad(last[i], last[k], next[k], next[i], 0, shade, back)
      }
      last = next
    }
    g.quad(last[0], last[1], last[2], last[3], 0, 0.76, 0.51)
  }
  const rim = 24.6 + 21.31 * sin(end)
  g.quad(
    radial(-width / 2, 9.8, rim),
    radial(width / 2, 9.8, rim),
    radial(width / 2, 9.8, 46),
    radial(-width / 2, 9.8, 46),
    0,
    1.17,
    1.75,
  )
  return g.build()
}

function surroundings(g: Batch, labels: Batch) {
  // Long, offset concrete volumes on piers, slit windows and radial access decks.
  for (let i = 0; i < 12; i++) {
    const a = i * bay
    const distance = 98 + 17 * sin(i * 37)
    g.place(radial(a, distance), -a)
    const deck = distance - 28
    g.box(0, 0.09, deck / 2, 3.7, 0.22, deck, 3)
    if (!doors.some(({ angle }) => Math.abs(cos(angle - a) - 1) < 0.001))
      g.box(0, 0.09, deck + 1.6, 3.7, 0.22, 3.2, 3)
    g.box(0, 0.55, 0, 26, 1.1, 11, 3)
    g.box(0, 2.4, 0, 23, 3, 8, 3, 0.35)
    g.box(3, 4.78, 0, 28, 2.95, 12, 3)
    g.box(-8, 4.15, -4, 9, 8.3, 9, 3, 0.85)
    for (let j = -9; j < 12; j += 2) {
      g.box(j, 2.23, 4.47, 0.22, 2.3, 0.9, 3)
      if (j % 3 === 0) g.box(j + 0.65, 2.21, 4.04, 1.03, 1.8, 0.05, 4, 0.72)
    }
  }
  function plaque(x: number, y: number, z: number, w: number, h: number, index: number, row: number) {
    const s = row / 9,
      t = (row + 1) / 9
    labels.quad(
      new V(x - w / 2, y - h / 2, z),
      new V(x + w / 2, y - h / 2, z),
      new V(x + w / 2, y + h / 2, z),
      new V(x - w / 2, y + h / 2, z),
      index,
      1,
      1,
      [0, 1 - t, 1, 1 - t, 1, 1 - s, 0, 1 - s],
    )
  }
  doors.forEach(({ angle }, i) => {
    g.place(radial(angle, 21.75), -angle)
    labels.place(radial(angle, 21.75), -angle)
    const width = i === 0 ? 4.6 : 3.65
    const half = width / 2
    const full = i === 0 ? 11.5 : 7
    for (const side of [-1, 1]) {
      g.box((side * (full + width)) / 4, 3, -2, (full - width) / 2, 6, 4)
      g.box(side * (half - 0.065), 2.86, -2.85, 0.13, 5.72, 5.72, 5 + i)
      g.box(side * (half - 0.15), 2.85, -0.24, 0.037, 5.7, 0.065, 4, 1.55)
      g.box(side * (half + 0.07), 2.89, 0.03, 0.14, 5.78, 0.1, 1)
    }
    g.box(0, 5.9, -2.81, width, 0.43, 5.63, 5 + i)
    g.box(0, 3, -5.56, width, 6, 0.26, 5 + i)
    g.box(0, 0.014, -2.8, width, 0.035, 5.6, 5 + i)
    // Recessed reveal and warm rear light panel give the opening a legible depth.
    for (const side of [-1, 1]) {
      g.box(side * (half - 0.38), 2.8, -4.95, 0.74, 5.6, 0.7, 5 + i, 0.57)
    }
    g.box(0, 4.96, -4.95, width, 1.45, 0.7, 5 + i, 0.61)
    g.box(0, 2.08, -5.38, 1.08, 1.64, 0.09, 1, 1.72)
    g.box(0, 2.08, -5.31, 0.98, 1.54, 0.06, 4, 0.68)
    g.box(0.14, 2.08, -5.26, 0.23, 1.54, 0.06, 1, 1.5)
    g.box(0, 6 + (i === 0 ? 4 : 1.08), -1.5, full, i === 0 ? 8 : 2.16, 3)
    g.box(0, 6.38, 0.052, 5.25, 1.08, 0.12, 1)
    plaque(0, 6.38, 0.116, 5.2, 1.04, i, i)
    for (let j = 1; j <= 4; j++) g.box(0, 5.66, -j * 1.15, 0.17, 0.055, 0.16, 4, 1.5)
  })
  g.place(directory, 0.34)
  labels.place(directory, 0.34)
  g.box(0, 1.22, 0, 1.08, 2.44, 0.24, 1, 0.92)
  g.box(0, 0.05, 0, 1.19, 0.1, 0.35, 1, 0.55)
  for (let i = 0; i < 4; i++) plaque(0, 2.08 - i * 0.257, 0.122, 1.07, 0.255, [0, 2, 3, 4][i], i + 5)
  g.place()
  for (const s of [-1, 1]) g.box(s * 2.303, 0.018, 0, 0.038, 0.07, 28.61, 1, 1.45)
  for (let i = 0; i < 240; i++) {
    const a = (i * PI) / 120,
      b = ((i + 1) * PI) / 120
    if (Math.abs(sin((a + b) / 2)) * 14.5 < 2.3) continue
    g.quad(radial(a, 14.47), radial(b, 14.47), radial(b, 14.55, 0.045), radial(a, 14.55, 0.045), 1, 1.34)
  }
}

function canvasTexture(w: number, h: number, paint: (ctx: CanvasRenderingContext2D) => void) {
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  paint(canvas.getContext('2d')!)
  const texture = new T.CanvasTexture(canvas)
  texture.anisotropy = 4
  return texture
}

function lettering(title: string) {
  return canvasTexture(1280, 2304, (ctx) => {
    ctx.fillStyle = '#fff'
    ctx.textBaseline = 'middle'
    ctx.textAlign = 'center'
    doors.forEach(({ label }, i) => {
      ctx.font = '600 ' + (i === 0 ? 139 : 104) + 'px Arial, sans-serif'
      ctx.fillText(label, 640, i * 256 + (i === 0 ? 89 : 135), 1190)
    })
    ctx.font = '52px Arial, sans-serif'
    ctx.fillText(title, 640, 201, 1200)
    ctx.textAlign = 'left'
    ;['TODAY', 'EXHIBITIONS', 'COLLECTION', 'ARCHIVE'].forEach((text, i) => {
      const y = (i + 5) * 256
      ctx.font = '500 ' + (i ? 114 : 144) + 'px Arial, sans-serif'
      ctx.fillText(text, 68, y + 136, 931)
      ctx.fillText(['↑', '←', '↖', '↙'][i], 1060, y + 133)
      ctx.fillRect(68, y + 248, 1134, 3)
    })
  })
}

function randomSequence() {
  let seed = 1973
  return () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
}

type Sprig = { pos: T.Vector3; size: T.Vector3; rotation: T.Euler; tint: number }
function olive(g: Batch, rand: () => number) {
  const sprays: Sprig[] = []
  function branch(from: T.Vector3, to: T.Vector3, r: number, tip: number) {
    const axis = to.clone().sub(from).normalize()
    const u = new V().crossVectors(axis, new V(0, 0, 1)).normalize()
    const v = new V().crossVectors(axis, u)
    // Twist the flutes around each limb, tapering the bend towards the twigs.
    const steps = r > 0.07 ? 6 : r > 0.03 ? 3 : 1
    const phase = from.y * 7 + to.z * 3
    let previous: T.Vector3[] = []
    for (let j = 0; j <= steps; j++) {
      const t = j / steps
      const center = from
        .clone()
        .lerp(to, t)
        .addScaledVector(u, sin(PI * t) * sin(phase) * r * 0.75)
        .addScaledVector(v, sin(2 * PI * t) * cos(phase) * r * 0.38)
      const ring = Array.from({ length: 10 }, (_, i) => {
        const a = (i * PI) / 5 + t * 0.73
        const scale = lerp(r, tip, t) * (1 + 0.16 * sin(i * 2.5 + phase))
        return center
          .clone()
          .addScaledVector(u, cos(a) * scale)
          .addScaledVector(v, sin(a) * scale)
      })
      if (j)
        for (let i = 0; i < 10; i++) {
          const k = (i + 1) % 10
          g.quad(previous[i], previous[k], ring[k], ring[i], 2, 0.91 + 0.28 * sin(i * 2.5 + phase))
        }
      previous = ring
    }
  }
  const fork = tree.clone().add(new V(0.08, 1.32, -0.08))
  const knee = tree.clone().add(new V(-0.11, 0.72, 0.04))
  branch(tree, knee, 0.29, 0.196)
  branch(knee.clone().setY(0.61), fork, 0.211, 0.145)
  for (let i = 0; i < 8; i++) {
    const a = i * 2.4
    branch(knee.clone().setY(0.4), tree.clone().add(radial(a, 0.51)), 0.12, 0.02)
    const start = knee.clone().lerp(fork, 0.48 + rand() * 0.5)
    const bend = start.clone().add(radial(a + 0.47, 0.36 + rand() * 0.24, 0.44 + rand() * 0.44))
    const mid = bend.clone().add(radial(a - 0.58, 0.3 + rand() * 0.36, 0.31 + rand() * 0.67))
    branch(start, bend, 0.108, 0.08)
    branch(bend, mid, 0.085, 0.058)
    for (let j = 0; j < 5; j++) {
      const top = mid
        .clone()
        .add(radial(a + rand() * 2.4 - 1.2, 0.32 + rand() * 0.82, 0.5 + rand() * 0.89))
      branch(mid, top, 0.043, 0.017)
      for (let k = 0; k < 6; k++) {
        const end = top.clone().add(radial(rand() * PI * 2, rand() * 0.72, rand() * 0.72))
        branch(top, end, 0.022, 0.007)
        for (let l = 0; l < 3; l++) {
          const size = 0.62 + rand() * 0.46
          sprays.push({
            pos: end.clone().add(radial(rand() * PI * 2, rand() * 0.26, rand() * 0.24)),
            size: new V(size, size, 1),
            rotation: new T.Euler(rand() * PI, rand() * PI, rand() * PI),
            tint: 0.72 + rand() * 0.28 + end.y * 0.045,
          })
        }
      }
    }
  }
  return sprays
}

function vines(rand: () => number) {
  const sprays: Sprig[] = []
  for (const [angle, ledge] of [
    [-1.22, 19.7],
    [-0.61, 14.62],
    [0.83, 19.73],
    [1.68, 24.55],
  ]) {
    for (let i = 0; i < 14; i++) {
      const h = 1.45 + rand() ** 1.9 * 4.4
      const a = angle + (rand() - 0.5) * 0.165
      sprays.push({
        pos: radial(a, 21.15 - rand() * 0.45, ledge - h / 2),
        size: new V(0.38 + h * 0.24, h, 1),
        rotation: new T.Euler(0, -a + (rand() - 0.5) * 0.9, 0),
        tint: 0.74 + 0.34 * rand(),
      })
    }
  }
  return sprays
}

const outer = 20.95,
  pool = 14.64,
  bridge = 2.12
const walkable = (v: T.Vector3) =>
  v.length() <= outer + 0.001 && (Math.abs(v.x) <= bridge || v.length() >= pool - 0.001)
const obstacles = [tree, directory]
function constrain(next: T.Vector3, prev: T.Vector3) {
  next.clampLength(0, outer)
  if (!walkable(next)) {
    if (Math.abs(prev.x) <= bridge && Math.abs(prev.z) < pool) next.x = clamp(next.x, -bridge, bridge)
    else next.setLength(pool)
  }
  for (const obj of obstacles) {
    if (next.distanceTo(obj) < 0.64) next.sub(obj).setLength(0.64).add(obj)
  }
  if (!walkable(next)) next.copy(prev)
}

// Only compute a route on a floor click. Visibility edges include both bridge
// entrances, so a destination across the water needn't require a whole lap.
function pathTo(start: T.Vector3, end: T.Vector3) {
  const nodes = [start, end, new V(0, 0, 15.5), new V(0, 0, -15.5)]
  for (let i = 0; i < 32; i++) nodes.push(radial((i * PI) / 16, 17.75))
  const point = new V()
  const segment = new T.Line3()
  const visible = (a: T.Vector3, b: T.Vector3) => {
    segment.set(a, b)
    for (const o of obstacles)
      if (segment.closestPointToPoint(o, true, point).distanceTo(o) < 0.63) return false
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

export class Atrium {
  private renderer: T.WebGLRenderer
  private scene = new T.Scene()
  private camera = new T.PerspectiveCamera(84, 1, 0.055, 340)
  private observer = new ResizeObserver(() => this.resize())
  private controls = new AbortController()
  private resources = new Set<{ dispose(): void }>()
  private frame = 0
  private last = 0
  private ready = false
  private active = true
  private live = false
  private motion = matchMedia('(prefers-reduced-motion: reduce)')
  private time = { value: 0 }
  private day = { value: 0 }
  private hover = { value: -1 }
  private atlas = { value: null as T.CanvasTexture | null }
  private title = ''
  private light = false
  private canvas: HTMLCanvasElement
  private events: Events
  private foot = new V(0, 0, 20.64)
  private yaw = 0
  private pitch = 0
  private lift = 0
  private velocity = 0
  private moveSpeed = 0
  private keys = new Set<string>()
  private route: T.Vector3[] = []
  private pointer = new T.Vector2(3, 3)
  private parallax = new T.Vector2()
  private drag?: { id: number; x: number; y: number; distance: number }
  private moved = false
  private locked = false
  private ignoreMove = false
  private unlockTime = -Infinity
  private prompt = -1
  private ray = new T.Raycaster()
  private floor = new T.Plane(new V(0, 1, 0), 0)
  private targets = doors.map(({ angle }, index) => ({
    center: radial(angle, 21.75),
    plane: new T.Plane(radial(angle, 1), -21.75),
    width: index === 0 ? 2.4 : 2,
  }))
  private directoryBounds = new T.Box3(new V(-0.54, 0, -0.12), new V(0.54, 2.44, 0.12))
  private directoryLocal = new T.Matrix4().makeRotationY(0.34).setPosition(directory).invert()
  private mix = 0
  private transition?: { start: number; from: number; position: T.Vector3; yaw: number; pitch: number }
  private crossing?: { start: number; done: () => void }

  constructor(canvas: HTMLCanvasElement, light: boolean, title: string, events: Events) {
    this.canvas = canvas
    this.events = events
    this.light = light
    this.day.value = Number(light)
    const context = canvas.getContext('webgl2', {
      alpha: false,
      antialias: true,
      powerPreference: 'high-performance',
    })
    if (!context) throw Error('WebGL2 unavailable')
    this.renderer = new T.WebGLRenderer({ canvas, context })
    this.renderer.info.autoReset = false
    const options = { signal: this.controls.signal }
    canvas.addEventListener('webglcontextlost', events.failed, options)
    canvas.addEventListener('pointerdown', this.down, options)
    canvas.addEventListener('pointerup', this.up, options)
    canvas.addEventListener('pointercancel', this.cancel, options)
    window.addEventListener('pointermove', this.point, options)
    window.addEventListener('pointerout', this.out, options)
    window.addEventListener('keydown', this.keyDown, options)
    window.addEventListener('keyup', this.keyUp, options)
    window.addEventListener('blur', this.cancel, options)
    document.addEventListener('mousemove', this.mouse, options)
    document.addEventListener('pointerlockchange', this.lockChange, options)
    document.addEventListener('pointerlockerror', events.lockError, options)
    document.addEventListener('visibilitychange', this.schedule, options)
    this.motion.addEventListener('change', this.schedule, options)
    this.observer.observe(canvas)
    this.resize()
    this.setTitle(title)
    this.make()
      .then(() => {
        if (this.active) {
          this.ready = true
          this.schedule()
        }
      })
      .catch(events.failed)
  }
  private own<A extends { dispose(): void }>(obj: A) {
    if (this.active) this.resources.add(obj)
    else obj.dispose()
    return obj
  }
  setTitle(value: string) {
    if (this.title === value && this.atlas.value) return
    this.title = value
    if (this.atlas.value) {
      this.atlas.value.dispose()
      this.resources.delete(this.atlas.value)
    }
    this.atlas.value = this.own(lettering(value))
    this.schedule()
  }
  setLight(light: boolean) {
    this.light = light
    this.schedule()
  }
  private async texture(name: string, repeat = true) {
    const t = this.own(await new T.TextureLoader().loadAsync('/architecture/' + name + '.webp'))
    t.wrapS = t.wrapT = repeat ? T.RepeatWrapping : T.ClampToEdgeWrapping
    t.anisotropy = 4
    return t
  }
  private async make() {
    const [concrete, slate, bark, barkNormal, oliveLeaves, hangingVines] = await Promise.all([
      this.texture('concrete-compact'),
      this.texture('slate-compact'),
      this.texture('olive-bark'),
      this.texture('olive-bark-normal'),
      this.texture('olive-leaves', false),
      this.texture('hanging-vines', false),
    ])
    if (!this.active) return
    const uniforms = {
      day: this.day,
      time: this.time,
      hover: this.hover,
      atlas: this.atlas,
      concrete: { value: concrete },
      slate: { value: slate },
      bark: { value: bark },
      barkNormal: { value: barkNormal },
    }
    const material = (
      fragmentShader: string,
      vertexShader = shaders.vertex,
      extra: T.ShaderMaterialParameters = {},
    ) =>
      this.own(
        new T.ShaderMaterial({ vertexShader, fragmentShader, uniforms, side: T.DoubleSide, ...extra }),
      )
    const cast = material(shaders.architecture)
    const instances = (geometry: T.BufferGeometry, mat: T.ShaderMaterial, count: number) => {
      const mesh = this.own(new T.InstancedMesh(this.own(geometry), mat, count))
      for (let i = 0; i < count; i++)
        mesh.setMatrixAt(i, new T.Matrix4().makeRotationY((i * 2 * PI) / count))
      this.scene.add(mesh)
      return mesh
    }
    instances(colonnade(), cast, 12)
    instances(coffers(), cast, 36)
    const solids = new Batch(),
      signs = new Batch(),
      rand = randomSequence()
    surroundings(solids, signs)
    const leaves = olive(solids, rand)
    this.scene.add(
      new T.Mesh(this.own(solids.build()), cast),
      new T.Mesh(this.own(signs.build()), material(shaders.signs)),
    )
    const sky = new T.Mesh(
      this.own(new T.SphereGeometry(215, 48, 24)),
      material(shaders.voidSky, shaders.vertex, { side: T.BackSide }),
    )
    sky.renderOrder = 1
    this.scene.add(sky)
    const plant = (sprays: Sprig[], vine: boolean, map: T.Texture) => {
      const mat = material(shaders.leafFragment, shaders.leafVertex, {
        uniforms: { ...uniforms, leaves: { value: map } },
      })
      const mesh = instances(new T.PlaneGeometry(1, 1, 1, vine ? 12 : 1), mat, sprays.length)
      sprays.forEach(({ pos, size, rotation, tint }, i) => {
        mesh.setMatrixAt(
          i,
          new T.Matrix4().compose(pos, new T.Quaternion().setFromEuler(rotation), size),
        )
        mesh.setColorAt(i, new T.Color(tint, Number(vine), 0))
      })
    }
    plant(leaves, false, oliveLeaves)
    plant(vines(rand), true, hangingVines)
    const glow = {
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      side: T.FrontSide,
    }
    const beams = instances(
      new T.CylinderGeometry(1, 1.45, 44, 48, 1, true),
      material(shaders.beamFragment, shaders.beamVertex, glow),
      5,
    )
    ;[
      [0, 0, 8],
      [-3, 1, 4],
      [1, -2, 4.7],
      [4, 1, 2],
      [-4, -2, 1.5],
    ].forEach(([x, z, r], i) => {
      beams.setMatrixAt(i, new T.Matrix4().makeScale(r, 1, r).setPosition(x, 22, z))
    })
    beams.frustumCulled = false
    const dust = this.own(new T.BufferGeometry())
    dust.setFromPoints(
      Array.from({ length: 490 }, () => new V(rand() * 17 - 5, rand() * 31, rand() * 18 - 8)),
    )
    this.scene.add(new T.Points(dust, material(shaders.dustFragment, shaders.dustVertex, glow)))

    const width = this.canvas.clientWidth > 760 ? 896 : 512
    const mirror = this.own(
      new Reflector(this.own(new T.PlaneGeometry(390, 390)), {
        shader: shaders.paving,
        textureWidth: width,
        textureHeight: 512,
        clipBias: 0.0003,
        multisample: 0,
      }),
    )
    Object.assign((mirror.material as T.ShaderMaterial).uniforms, uniforms)
    mirror.rotation.x = -PI / 2
    mirror.renderOrder = 2
    this.scene.add(mirror)
  }
  private resize() {
    const w = this.canvas.clientWidth,
      h = this.canvas.clientHeight
    if (!w || !h) return
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 2, Math.sqrt(1920000 / (w * h))))
    this.renderer.setSize(w, h, false)
    this.schedule()
  }

  explore(value: boolean) {
    if (value === this.live || !this.ready) return
    this.live = value
    this.cancel()
    this.moved = false
    this.lift = this.velocity = 0
    if (value) {
      this.foot.copy(this.camera.position).setY(0)
      // Re-entering partway through a return flight can leave the camera over water.
      if (!walkable(this.foot)) this.foot.set(0, 0, 20.64)
      this.pitch = this.yaw = 0
    } else {
      this.unlock()
      this.setPrompt(-1)
      this.hover.value = -1
      this.canvas.style.cursor = ''
      this.pointer.set(3, 3)
    }
    this.transition = {
      start: performance.now(),
      from: this.mix,
      position: this.camera.position.clone(),
      yaw: this.camera.rotation.y,
      pitch: this.camera.rotation.x,
    }
    this.schedule()
  }
  enter(done: () => void) {
    if (!this.last || this.motion.matches || this.live) return false
    this.crossing = { start: performance.now(), done }
    this.schedule()
    return true
  }
  reset() {
    this.crossing = undefined
    this.schedule()
  }
  private cancel = () => {
    this.keys.clear()
    this.moveSpeed = 0
    this.drag = undefined
    this.route = []
  }
  private markMoved() {
    if (!this.moved) {
      this.moved = true
      this.events.moved()
    }
  }
  private unlock() {
    if (document.pointerLockElement === this.canvas) document.exitPointerLock()
  }
  toggleMouse = () => {
    if (!this.live) return
    if (this.locked) {
      this.unlock()
      return
    }
    try {
      this.canvas.requestPointerLock()?.catch(this.events.lockError)
    } catch {
      this.events.lockError()
    }
  }
  private lockChange = () => {
    this.locked = document.pointerLockElement === this.canvas
    if (!this.live) {
      this.unlock()
      return
    }
    if (!this.locked) this.unlockTime = performance.now()
    else this.canvas.focus({ preventScroll: true })
    this.ignoreMove = true
    this.pointer.set(3, 3)
    this.drag = undefined
    this.events.locked(this.locked)
    this.schedule()
  }
  private keyDown = (e: KeyboardEvent) => {
    if (!this.live || e.altKey || e.ctrlKey || e.metaKey) return
    if (e.key === 'Escape') {
      if (e.repeat) return
      if (this.locked) {
        this.unlock()
        this.unlockTime = -Infinity
      } else if (performance.now() - this.unlockTime > 160) this.events.title()
      return
    }
    if (e.code === 'KeyF' && !e.repeat) {
      this.toggleMouse()
      return
    }
    if (
      ![
        'KeyW',
        'KeyS',
        'KeyA',
        'KeyD',
        'ArrowUp',
        'ArrowDown',
        'ArrowLeft',
        'ArrowRight',
        'ShiftLeft',
        'ShiftRight',
        'Space',
      ].includes(e.code)
    )
      return
    if (
      e.code === 'Space' &&
      e.target instanceof HTMLButtonElement &&
      e.target.matches(':focus-visible')
    )
      return
    e.preventDefault()
    if (e.code === 'Space' && !e.repeat && this.lift === 0) this.velocity = 4.5
    this.keys.add(e.code)
    this.route = []
    this.schedule()
  }
  private keyUp = (e: KeyboardEvent) => {
    this.keys.delete(e.code)
    if (e.key === 'Escape') this.unlockTime = -Infinity
  }
  private look(dx: number, dy: number, scale: number) {
    this.yaw -= dx * scale
    this.pitch = clamp(this.pitch - dy * scale, -1.51, 1.45)
    this.markMoved()
    this.schedule()
  }
  private mouse = (e: MouseEvent) => {
    if (!this.live || !this.locked) return
    if (!this.ignoreMove && Math.abs(e.movementX) < 300 && Math.abs(e.movementY) < 300)
      this.look(e.movementX, e.movementY, 0.0024)
    this.ignoreMove = false
  }
  private point = (e: PointerEvent) => {
    if (this.locked) return
    this.pointer.set(
      (2 * e.clientX) / this.canvas.clientWidth - 1,
      1 - (2 * e.clientY) / this.canvas.clientHeight,
    )
    if (!this.live) return
    if (e.target !== this.canvas) this.pointer.set(3, 3)
    const d = this.drag
    if (d && d.id === e.pointerId) {
      const dx = e.clientX - d.x,
        dy = e.clientY - d.y
      d.distance += hypot(dx, dy)
      if (d.distance > 4) this.look(dx, dy, 2.05 / this.canvas.clientHeight)
      d.x = e.clientX
      d.y = e.clientY
    }
    this.schedule()
  }
  private out = (e: PointerEvent) => {
    if (!e.relatedTarget) {
      this.pointer.set(3, 3)
      this.schedule()
    }
  }
  private down = (e: PointerEvent) => {
    if (!this.live || e.button !== 0 || !e.isPrimary) return
    this.canvas.focus({ preventScroll: true })
    this.route = []
    if (this.locked) {
      this.select()
      return
    }
    this.canvas.setPointerCapture(e.pointerId)
    this.drag = { id: e.pointerId, x: e.clientX, y: e.clientY, distance: 0 }
    this.point(e)
  }
  private up = (e: PointerEvent) => {
    const d = this.drag
    if (!this.live || !d || d.id !== e.pointerId) return
    this.point(e)
    this.drag = undefined
    if (d.distance <= 4) this.select()
    if (e.pointerType === 'touch') this.pointer.set(3, 3)
  }
  private aim() {
    if (this.locked) this.pointer.set(0, 0)
    if (this.pointer.x > 1) return -1
    this.ray.setFromCamera(this.pointer, this.camera)
    const ray = this.ray.ray,
      hit = new V()
    let nearest = Infinity,
      selected = -1
    for (let i = 0; i < this.targets.length; i++) {
      const { center, plane, width } = this.targets[i]
      const t = ray.distanceToPlane(plane)
      if (t === null || t >= nearest) continue
      ray.at(t, hit)
      const halfWidth = hit.y > 5.8 ? 2.65 : width
      if (hit.y >= 0 && hit.y <= 6.98 && hit.setY(0).distanceTo(center) < halfWidth) {
        nearest = t
        selected = i
      }
    }
    const local = ray.clone().applyMatrix4(this.directoryLocal)
    if (local.intersectBox(this.directoryBounds, hit) && local.origin.distanceTo(hit) < nearest)
      return [0, 2, 3, 4][clamp(Math.floor((2.207 - hit.y) / 0.257), 0, 3)]
    return selected
  }
  private select() {
    const door = this.aim()
    if (door >= 0) {
      this.events.visit(door)
      return
    }
    const target = this.ray.ray.intersectPlane(this.floor, new V())
    if (!target || !walkable(target)) return
    this.route = pathTo(this.foot, target)
    this.schedule()
  }
  private setPrompt(index: number) {
    if (index !== this.prompt) {
      this.prompt = index
      this.events.prompt(index)
    }
  }
  private walk(dt: number) {
    const held = (a: string, b: string) => Number(this.keys.has(a) || this.keys.has(b))
    const x = held('KeyD', 'ArrowRight') - held('KeyA', 'ArrowLeft')
    const z = held('KeyS', 'ArrowDown') - held('KeyW', 'ArrowUp')
    const next = this.foot.clone()
    if (x || z) {
      const sprinting = Boolean(held('ShiftLeft', 'ShiftRight'))
      const targetSpeed = sprinting ? 9.2 : 5.2
      const initialSpeed = sprinting ? 2.8 : 2.4
      if (this.moveSpeed < initialSpeed) this.moveSpeed = initialSpeed
      const rate = this.moveSpeed < targetSpeed ? (sprinting ? 5.2 : 6.8) : 11
      this.moveSpeed += (targetSpeed - this.moveSpeed) * (1 - Math.exp(-dt * rate))
      next.addScaledVector(
        new V(x * cos(this.yaw) + z * sin(this.yaw), 0, z * cos(this.yaw) - x * sin(this.yaw)),
        (this.moveSpeed * dt) / hypot(x, z),
      )
    } else {
      this.moveSpeed = 0
      if (this.route.length) {
        const delta = this.route[0].clone().sub(next)
        const length = delta.length()
        const step = Math.min(length, dt * Math.min(5.6, 1.4 + length * 2.6))
        next.add(delta.setLength(step))
        if (length - step < 0.01) this.route.shift()
      }
    }
    if (x || z || !next.equals(this.foot)) {
      constrain(next, this.foot)
      this.foot.copy(next)
      this.markMoved()
    }
    this.velocity -= dt * 10.8
    this.lift = Math.max(0, this.lift + this.velocity * dt)
    if (!this.lift) this.velocity = 0
    for (let i = 0; i < this.targets.length; i++) {
      const { plane, center, width } = this.targets[i]
      if (plane.distanceToPoint(this.foot) > -1.19 && this.foot.distanceTo(center) < width) {
        this.cancel()
        this.events.visit(i)
        return
      }
    }
  }

  private schedule = () => {
    if (!this.active || !this.ready || this.frame || document.hidden) return
    this.frame = requestAnimationFrame(this.render)
  }
  private render = (now: number) => {
    this.frame = 0
    if (!this.active || document.hidden) return
    const w = this.canvas.clientWidth,
      h = this.canvas.clientHeight
    if (!w || !h) return
    const first = !this.last
    const dt = first ? 0 : clamp((now - this.last) / 1000, 0, 0.075)
    this.last = now
    const still = this.motion.matches
    if (!still) this.time.value += dt
    this.day.value = lerp(this.day.value, Number(this.light), still ? 1 : 1 - Math.exp(-dt * 5))
    if (!this.live && !still) {
      this.parallax.lerp(this.pointer.x > 1 ? new T.Vector2() : this.pointer, 1 - Math.exp(-dt * 3.4))
    } else if (still) this.parallax.set(0, 0)
    const aspect = w / h,
      portrait = aspect < 0.92
    const heroFov = portrait ? 98 : clamp(86 + (1.6 - aspect) * 8, 82, 92)
    const heroPitch = (portrait ? 0.358 : 0.352) + this.parallax.y * 0.009
    const heroYaw = -this.parallax.x * 0.009
    const hero = new V(this.parallax.x * 0.17, 2.2, 20.64)
    const flight = this.crossing ? (still ? 1 : smoothstep(now - this.crossing.start, 0, 1850)) : 0
    const camera = this.camera
    let ease = 1
    if (this.transition) {
      ease = still ? 1 : smoothstep(now - this.transition.start, 0, 750)
      this.mix = lerp(this.transition.from, Number(this.live), ease)
    }
    if (this.live) {
      this.walk(dt)
      const from = this.transition
      camera.position.copy(this.foot).setY(lerp(from?.position.y ?? 2.2, 1.72, ease) + this.lift)
      camera.rotation.set(
        lerp(from?.pitch ?? heroPitch, 0.065, ease) + this.pitch,
        lerp(from?.yaw ?? heroYaw, 0, ease) + this.yaw,
        0,
        'YXZ',
      )
    } else {
      const from = this.transition
      camera.position.copy(hero)
      if (from) {
        camera.position.lerpVectors(from.position, hero, ease)
        camera.position.y += sin(PI * ease) * 1.4
      }
      const yaw = from
        ? heroYaw + atan2(sin(from.yaw - heroYaw), cos(from.yaw - heroYaw)) * (1 - ease)
        : heroYaw
      camera.rotation.set(
        lerp(lerp(from?.pitch ?? heroPitch, heroPitch, ease), 0.012, flight),
        yaw * (1 - flight),
        0,
        'YXZ',
      )
      camera.position.lerp(new V(0, 1.9, -25.4), flight)
    }
    if (ease === 1) this.transition = undefined
    camera.fov = lerp(lerp(heroFov, portrait ? 88 : 76, this.mix), 62, flight)
    const shift = (portrait ? 0 : 0.07) * (1 - this.mix) * (1 - flight)
    camera.setViewOffset(w, h, -shift * w, 0, w, h)
    camera.updateMatrixWorld()
    if (this.live) {
      const hit = this.aim()
      const near = this.targets.findIndex(({ center }) => center.distanceTo(this.foot) < 4.1)
      this.hover.value = hit
      this.setPrompt(hit >= 0 ? hit : near)
      this.canvas.style.cursor = hit >= 0 ? 'pointer' : this.drag ? 'grabbing' : 'grab'
    }
    this.renderer.info.reset()
    this.renderer.render(this.scene, camera)
    if (first) this.events.ready()
    if (flight === 1 && this.crossing) {
      this.crossing.done()
      return
    }
    if (!still || this.keys.size || this.route.length || this.lift || this.transition) this.schedule()
  }

  dispose() {
    if (!this.active) return
    this.active = false
    this.controls.abort()
    this.unlock()
    this.observer.disconnect()
    cancelAnimationFrame(this.frame)
    this.resources.forEach((obj) => obj.dispose())
    this.resources.clear()
    this.scene.clear()
    this.renderer.dispose()
    if (!this.canvas.isConnected) this.renderer.forceContextLoss()
  }
}
