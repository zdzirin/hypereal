import * as T from 'three'
import * as shaders from './atrium-materials'

const { PI, sin, cos } = Math
const { lerp } = T.MathUtils
const bay = PI / 6
const V = T.Vector3
export const radial = (a: number, r: number, y = 0) => new V(sin(a) * r, y, -cos(a) * r)
export const tree = new V(7.15, 0, 16.65)
export const directory = new V(-5.1, 0, 17.8)
export const northLintel = 7.45

export const doors = [
  { label: 'TODAY', angle: 0 },
  { label: 'OPENING GALLERY', angle: 3 * bay },
  { label: 'EXHIBITIONS', angle: -3 * bay },
  { label: 'COLLECTION', angle: -2 * bay },
  { label: 'ARCHIVE & ROOMS', angle: -4 * bay },
]

// Each batch carries material number and baked occlusion per vertex. UVs in
// metres keep the scale of formwork continuous between adjacent curved panels.
export class Batch {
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
  // The arch is sprung at 10.6 m. Its soffit runs through the full depth of the ambulatory.
  const edge = (i: number) => span * sin(PI * (i / 32 - 0.5))
  const rise = (i: number) => 10.6 + 6.24 * sin((PI * i) / 32)
  for (let i = 0; i < 32; i++) {
    const a = edge(i),
      b = edge(i + 1),
      h = rise(i),
      k = rise(i + 1)
    for (const r of [26, 29.5])
      g.quad(radial(a, r, h), radial(b, r, k), radial(b, r, 16.91), radial(a, r, 16.91), 0, 1.04, 0.72)
    g.quad(radial(a, 26, h), radial(b, 26, k), radial(b, 29.5, k), radial(a, 29.5, h), 0, 0.73, 1.08)
  }
  for (const s of [-1, 1]) {
    const a = s * span,
      b = s * bay * 0.5
    for (const r of [26, 29.5])
      g.quad(radial(a, r), radial(b, r), radial(b, r, 16.91), radial(a, r, 16.91), 0, 0.98, 0.85)
    g.quad(radial(a, 26), radial(a, 29.5), radial(a, 29.5, 10.6), radial(a, 26, 10.6), 0, 1.12, 0.83)
  }
  for (let i = 0; i < 16; i++) {
    const a = bay * (i / 16 - 0.5),
      b = a + bay / 16
    const band = (r: number, y: number, R: number, Y: number, ao: number, kind = 0, top = ao) =>
      g.quad(radial(a, r, y), radial(b, r, y), radial(b, R, Y), radial(a, R, Y), kind, ao, top)
    // The rear wall is recessed on both sides of the gallery. Narrow
    // clerestories between the bays pick up the ocean light.
    for (const level of [17.5, 24.25]) {
      const slit = i === 2 || i === 13
      band(28.55, level, 28.55, level + (slit ? 2.65 : 6.16), 0.7, 0, 0.48)
      if (slit) band(28.55, level + 4.95, 28.55, level + 6.16, 0.54, 0, 0.48)
      band(29.5, level, 29.5, level + 0.62, 0.95)
      band(29.5, level + 0.62, 28.55, level + 0.62, 0.8)
      band(29.5, level + 1.17, 29.5, level + 1.24, 1.4, 1)
      g.place(radial(a, 29.48), -a)
      g.box(0, level + 0.885, 0, 0.045, 0.55, 0.045, 1, 1.35)
      g.place()
    }
    for (const floor of [17.5, 24.25, 31]) {
      band(25.86, floor - 0.59, 29.5, floor - 0.59, 0.56)
      band(25.86, floor - 0.59, 25.86, floor, 1.05)
      band(29.5, floor - 0.59, 29.5, floor, 1.04)
      if (floor < 31) band(25.86, floor, 29.5, floor, 0.84)
      if (floor === 31) continue
      band(25.95, floor, 25.95, floor + 0.41, 0.89)
      band(25.95, floor + 0.41, 26.2, floor + 0.41, 1)
      band(25.97, floor + 1, 25.97, floor + 1.06, 1.32, 1)
      g.place(radial(a, 25.98), -a)
      g.box(0, floor + 0.7, 0, 0.035, 0.6, 0.035, 1, 1.4)
      g.place()
    }
  }
  g.place(radial(bay * 0.5, 27.62), -bay * 0.5)
  g.box(0, 15.5, 0, 1.28, 31, 3.88)
  return g.build()
}

// A single stepped, spherical voussoir repeated around the axis. Each ring
// has a lip, two returns and a recessed back, including the shadow under each lip.
function coffers() {
  const g = new Batch()
  const width = PI / 18
  const end = Math.acos(12 / 25.86)
  for (let j = 0; j < 7; j++) {
    const height = end / 7,
      bottom = j * height
    const v = (x: number, y: number, d: number) => {
      const t = bottom + height * y
      return radial(width * (x - 0.5), (25.86 + d) * cos(t), 31 + (28 + d) * sin(t))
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
  // Smooth weather shell over the stepped intrados, closed at the drum and crown.
  const shell = (side: number, t: number) => radial((side * width) / 2, 27 * cos(t), 31 + 29.6 * sin(t))
  const top = Math.acos(12 / 27)
  for (let i = 0; i < 24; i++) {
    const a = (top * i) / 24,
      b = (top * (i + 1)) / 24
    g.quad(shell(-1, a), shell(1, a), shell(1, b), shell(-1, b))
  }
  g.quad(shell(-1, 0), shell(1, 0), radial(width / 2, 29.65, 31), radial(-width / 2, 29.65, 31))
  g.quad(shell(-1, top), shell(1, top), radial(width / 2, 12.4, 58), radial(-width / 2, 12.4, 58))
  g.quad(
    radial(-width / 2, 12.4, 58),
    radial(width / 2, 12.4, 58),
    radial(width / 2, 12, 58),
    radial(-width / 2, 12, 58),
  )
  const rim = 31 + 28 * sin(end)
  g.quad(
    radial(-width / 2, 12, rim),
    radial(width / 2, 12, rim),
    radial(width / 2, 12, 58),
    radial(-width / 2, 12, 58),
    0,
    1.17,
    1.75,
  )
  return g.build()
}

function fixtures(g: Batch, labels: Batch) {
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
    g.place(radial(angle, 26.1), -angle)
    labels.place(radial(angle, 26.1), -angle)
    const lintel = i === 0 ? northLintel : 5.7
    const width = i === 0 ? 6.4 : 3.65
    const half = width / 2
    const full = i === 0 ? 7.9 : 7
    for (const side of [-1, 1]) {
      g.box(
        (side * (full + width)) / 4,
        (lintel + 0.3) / 2,
        -1.55,
        (full - width) / 2,
        lintel + 0.3,
        3.1,
      )
      g.box(side * (half - 0.065), lintel / 2, -1.55, 0.13, lintel, 3.1, 5 + i)
      g.box(side * (half - 0.15), lintel / 2, -0.24, 0.037, lintel, 0.065, 4, 1.55)
      g.box(side * (half + 0.07), lintel / 2, 0.03, 0.14, lintel + 0.08, 0.1, 1)
    }
    g.box(0, lintel + 0.15, -1.55, width, 0.3, 3.1, 5 + i)
    if (i !== 0) {
      g.box(0, 3, -3, width, 6, 0.18, 5 + i)
      g.box(0, 0.014, -1.5, width, 0.035, 3, 5 + i)
      // Recessed reveal and warm rear light panel give the opening a legible depth.
      for (const side of [-1, 1]) {
        g.box(side * (half - 0.38), 2.8, -2.52, 0.74, 5.6, 0.7, 5 + i, 0.57)
      }
      g.box(0, 4.96, -2.52, width, 1.45, 0.7, 5 + i, 0.61)
      g.box(0, 2.08, -2.86, 1.08, 1.64, 0.09, 1, 1.72)
      g.box(0, 2.08, -2.78, 0.98, 1.54, 0.06, 4, 0.68)
      g.box(0.14, 2.08, -2.71, 0.23, 1.54, 0.06, 1, 1.5)
    }
    g.box(0, lintel + 0.925, -1.5, full, 1.25, 3)
    g.box(0, lintel + 0.87, 0.052, 5.25, 1.08, 0.12, 1)
    plaque(0, lintel + 0.87, 0.116, 5.2, 1.04, i, i)
    for (let j = 1; j <= 4; j++) g.box(0, lintel - 0.032, -j * 0.61, 0.17, 0.055, 0.16, 4, 1.5)
  })
  // Recessed tree grate with a honed lip flush to the basalt.
  g.place(tree)
  for (let i = 0; i < 96; i++) {
    const a = (i * PI) / 48,
      b = ((i + 1) * PI) / 48
    g.quad(
      radial(a, 0.83, 0.012),
      radial(b, 0.83, 0.012),
      radial(b, 0.99, 0.03),
      radial(a, 0.99, 0.03),
      0,
      0.74,
    )
    g.quad(radial(a, 0.99, 0.03), radial(b, 0.99, 0.03), radial(b, 1.02), radial(a, 1.02), 1, 1.25)
    g.quad(
      radial(a, 0.66, 0.01),
      radial(a + 0.042, 0.66, 0.01),
      radial(a + 0.042, 0.83, 0.01),
      radial(a, 0.83, 0.01),
      1,
      0.86,
    )
  }
  g.place(directory, 0.34)
  labels.place(directory, 0.34)
  g.box(0, 1.22, 0, 1.08, 2.44, 0.24, 1, 0.92)
  g.box(0, 0.05, 0, 1.19, 0.1, 0.35, 1, 0.55)
  for (let i = 0; i < 4; i++) plaque(0, 2.08 - i * 0.257, 0.122, 1.07, 0.255, [0, 2, 3, 4][i], i + 5)
  g.place()
  for (const s of [-1, 1]) g.box(s * 2.603, 0.018, 0, 0.038, 0.07, 34.0, 1, 1.45)
  for (let i = 0; i < 240; i++) {
    const a = (i * PI) / 120,
      b = ((i + 1) * PI) / 120
    if (Math.abs(sin((a + b) / 2)) * 17.2 < 2.6) continue
    g.quad(radial(a, 17.17), radial(b, 17.17), radial(b, 17.25, 0.045), radial(a, 17.25, 0.045), 1, 1.34)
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

function lettering(title: string, scale = 1) {
  return canvasTexture(1280 * scale, 2304 * scale, (ctx) => {
    ctx.scale(scale, scale)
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
  const growth = new V(1.38, 1.3, 1.28)
  g.place(tree)
  g.transform.scale(growth).multiply(new T.Matrix4().makeTranslation(-tree.x, 0, -tree.z))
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
      top.x += 0.36 * sin(a * 2) + 0.22
      top.y += 0.42 * cos(a + 1.2)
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
  for (const spray of sprays) {
    spray.pos.applyMatrix4(g.transform)
    spray.size.multiplyScalar(1.3)
  }
  g.place()
  return sprays
}

function vines(rand: () => number) {
  const sprays: Sprig[] = []
  for (const [angle, ledge] of [
    [-1.22, 31],
    [-0.51, 24.58],
    [0.64, 24.58],
    [1.46, 31],
    [3.02, 24.58],
  ]) {
    for (let i = 0; i < 14; i++) {
      const h = 1.8 + rand() ** 1.9 * 5.6
      const a = angle + (rand() - 0.5) * 0.165
      sprays.push({
        pos: radial(a, 25.78 - rand() * 0.25, ledge - h / 2),
        size: new V(0.38 + h * 0.24, h, 1),
        rotation: new T.Euler(0, -a + (rand() - 0.5) * 0.9, 0),
        tint: 0.74 + 0.34 * rand(),
      })
    }
  }
  return sprays
}

// Ask Vite for the filenames only. Missing optional art should not produce HTTP
// errors on an offline build, and a failed decode still has a runtime fallback.
const available =
  import.meta.env && new Set(Object.keys(import.meta.glob('/public/architecture/atrium-*.webp')))
type Disposable = { dispose(): void }

export class Rotunda {
  readonly root = new T.Group()
  readonly ready: Promise<void>
  readonly time = { value: 0 }
  readonly day = { value: 0 }
  readonly warmth = { value: new Float32Array(5) }
  private atlas = { value: null as T.CanvasTexture | null }
  private title = ''
  private resources = new Set<Disposable>()
  private active = true
  private update: () => void
  readonly uniforms = {
    time: this.time,
    day: this.day,
    warmth: this.warmth,
    atlas: this.atlas,
    concrete: { value: null as T.Texture | null },
    concreteNormal: { value: null as T.Texture | null },
    basalt: { value: null as T.Texture | null },
    basaltNormal: { value: null as T.Texture | null },
    bark: { value: null as T.Texture | null },
    barkNormal: { value: null as T.Texture | null },
  }

  constructor(update: () => void, interior: boolean) {
    this.update = update
    this.ready = this.build(interior).then(() => {
      if (this.active) update()
    })
  }
  setTime(seconds: number) {
    this.time.value = seconds
  }
  setLight(value: number) {
    this.day.value = value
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
    this.update()
  }

  private async texture(name: string, fallback?: string, repeat = true) {
    const url = '/architecture/' + name + '.webp'
    const loader = new T.TextureLoader()
    let t: T.Texture | undefined
    if (!available || !name.startsWith('atrium-') || available.has('/public' + url))
      t = await loader.loadAsync(url).catch(() => undefined)
    if (!t && fallback)
      t = await loader.loadAsync('/architecture/' + fallback + '.webp').catch(() => undefined)
    if (!t) {
      const rgba = name.endsWith('-normal')
        ? [128, 128, 255, 255]
        : !repeat
          ? [0, 0, 0, 0]
          : name === 'atrium-concrete'
            ? [164, 164, 164, 255]
            : [64, 62, 60, 255]
      t = new T.DataTexture(new Uint8Array(rgba), 1, 1)
      t.needsUpdate = true
    }
    t.wrapS = t.wrapT = repeat ? T.RepeatWrapping : T.ClampToEdgeWrapping
    t.anisotropy = 4
    return this.own(t)
  }
  private async build(interior: boolean) {
    const [concrete, concreteNormal, basalt, basaltNormal, bark, barkNormal, oliveLeaves, hangingVines] =
      await Promise.all([
        this.texture('atrium-concrete', 'concrete-compact'),
        this.texture('atrium-concrete-normal'),
        this.texture('atrium-basalt', 'slate-compact'),
        this.texture('atrium-basalt-normal'),
        this.texture('olive-bark'),
        this.texture('olive-bark-normal'),
        this.texture('olive-leaves', undefined, false),
        this.texture('hanging-vines', undefined, false),
      ])
    if (!this.active) return
    const uniforms = this.uniforms
    uniforms.concrete.value = concrete
    uniforms.concreteNormal.value = concreteNormal
    uniforms.basalt.value = basalt
    uniforms.basaltNormal.value = basaltNormal
    uniforms.bark.value = bark
    uniforms.barkNormal.value = barkNormal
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
      this.root.add(mesh)
      return mesh
    }
    instances(colonnade(), cast, 12)
    instances(coffers(), cast, 36)
    const solids = new Batch(),
      signs = new Batch(),
      rand = randomSequence()
    fixtures(solids, signs)
    // World supplies the surrounding ocean. Give the landmark its own solid
    // plinth without another planar reflection or a render pass.
    if (!interior) {
      for (let i = 0; i < 144; i++) {
        const a = (i * PI) / 72,
          b = ((i + 1) * PI) / 72
        solids.quad(radial(a, 29.5, -0.65), radial(b, 29.5, -0.65), radial(b, 29.5), radial(a, 29.5))
        solids.quad(radial(a, 29.5), radial(b, 29.5), new V(), new V(), 10)
      }
    }
    const leaves = olive(solids, rand)
    this.root.add(new T.Mesh(this.own(solids.build()), cast))
    if (!interior) this.atlas.value = this.own(lettering('', 0.25))
    this.root.add(new T.Mesh(this.own(signs.build()), material(shaders.signs)))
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
      new T.CylinderGeometry(1, 1.22, 56, 48, 1, true),
      material(shaders.beamFragment, shaders.beamVertex, glow),
      5,
    )
    ;[
      [0, 0, 10.8],
      [-3, 1, 4],
      [1, -2, 4.7],
      [4, 1, 2],
      [-4, -2, 1.5],
    ].forEach(([x, z, r], i) => {
      beams.setMatrixAt(i, new T.Matrix4().makeScale(r, 1, r).setPosition(x, 28, z))
    })
    beams.frustumCulled = false
  }
  dispose() {
    this.active = false
    this.root.removeFromParent()
    this.root.clear()
    this.resources.forEach((resource) => resource.dispose())
    this.resources.clear()
  }
}

/** Floor origin at the centre of the pool. The open north gate faces -Z,
 * with the outer edge of the terrace 29.5 metres from the origin. */
export class AtriumLandmark extends Rotunda {
  constructor(update: () => void) {
    super(update, false)
  }
}
