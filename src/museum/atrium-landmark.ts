import * as T from 'three'
import * as shaders from './atrium-materials'
import { COPING_WIDTH, CROSS_HALF, VOID_RADIUS } from './plan'

const { PI, sin, cos } = Math
const { lerp } = T.MathUtils
const bay = PI / 6
const V = T.Vector3
export const radial = (a: number, r: number, y = 0) => new V(sin(a) * r, y, -cos(a) * r)
export const tree = new V(7.65, 0, 18.05)
export const wellRadius = 0.94
const uplights = [0.18, 2.27, 3.88].map((angle) => radial(angle, 0.72, -0.027))
export const directory = new V(-5.1, 0, 17.8)
export const northLintel = 7.45

export const doors = [
  { label: 'TODAY', angle: 0 },
  { label: 'OPENING GALLERY', angle: 3 * bay },
  { label: 'ARCHIVE', angle: -3 * bay },
  { label: 'INFINITE WING', angle: 6 * bay },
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
  build(creaseAngle = 0, symmetry = 1) {
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(this.positions, 3))
    g.setAttribute('uv', new T.Float32BufferAttribute(this.uv, 2))
    g.setAttribute('finish', new T.Float32BufferAttribute(this.finish, 2))
    g.setIndex(this.indices)
    if (creaseAngle > 0) smoothCreasedNormals(g, creaseAngle, symmetry)
    return g
  }
}

function smoothCreasedNormals(geometry: T.BufferGeometry, creaseAngle: number, symmetry = 1) {
  const pos = geometry.getAttribute('position')
  const index = geometry.getIndex()!
  const vCount = pos.count
  const triCount = index.count / 3
  const cosCrease = Math.cos(creaseAngle)

  const triNormals = new Float32Array(triCount * 3)
  const vertRefTri = new Int32Array(vCount).fill(-1)
  const buckets = new Map<string, number[]>()
  const key = (x: number, y: number, z: number) =>
    `${Math.round(x * 1e4)},${Math.round(y * 1e4)},${Math.round(z * 1e4)}`

  for (let t = 0; t < triCount; t++) {
    const i0 = index.getX(t * 3),
      i1 = index.getX(t * 3 + 1),
      i2 = index.getX(t * 3 + 2)
    const ax = pos.getX(i0),
      ay = pos.getY(i0),
      az = pos.getZ(i0)
    const ux = pos.getX(i1) - ax,
      uy = pos.getY(i1) - ay,
      uz = pos.getZ(i1) - az
    const vx = pos.getX(i2) - ax,
      vy = pos.getY(i2) - ay,
      vz = pos.getZ(i2) - az
    const nx = uy * vz - uz * vy,
      ny = uz * vx - ux * vz,
      nz = ux * vy - uy * vx
    const len = Math.hypot(nx, ny, nz)
    if (len > 1e-9) {
      triNormals[t * 3] = nx / len
      triNormals[t * 3 + 1] = ny / len
      triNormals[t * 3 + 2] = nz / len
      for (const vi of [i0, i1, i2]) {
        if (vertRefTri[vi] < 0) vertRefTri[vi] = t
        const k = key(pos.getX(vi), pos.getY(vi), pos.getZ(vi))
        let list = buckets.get(k)
        if (!list) {
          list = []
          buckets.set(k, list)
        }
        list.push(t)
      }
    }
  }

  const normals = new Float32Array(vCount * 3)
  const halfWedge = PI / symmetry
  for (let v = 0; v < vCount; v++) {
    const refT = vertRefTri[v]
    if (refT < 0) {
      normals[v * 3 + 1] = 1
      continue
    }
    const rx = triNormals[refT * 3],
      ry = triNormals[refT * 3 + 1],
      rz = triNormals[refT * 3 + 2]
    const px = pos.getX(v),
      py = pos.getY(v),
      pz = pos.getZ(v)
    let sx = 0,
      sy = 0,
      sz = 0
    const list = buckets.get(key(px, py, pz))
    if (list) {
      for (let m = 0; m < list.length; m++) {
        const t = list[m]
        const nx = triNormals[t * 3],
          ny = triNormals[t * 3 + 1],
          nz = triNormals[t * 3 + 2]
        const d = rx * nx + ry * ny + rz * nz
        if (Math.abs(d) >= cosCrease) {
          const s = d >= 0 ? 1 : -1
          sx += nx * s
          sy += ny * s
          sz += nz * s
        }
      }
    }
    if (symmetry > 1) {
      const r = Math.hypot(px, pz)
      if (r > 0.05) {
        const angle = Math.atan2(px, -pz)
        if (Math.abs(Math.abs(angle) - halfWedge) < 0.0025) {
          const delta = angle > 0 ? -2 * halfWedge : 2 * halfWedge
          const c = cos(delta),
            s = sin(delta)
          const qx = px * c - pz * s,
            qz = px * s + pz * c
          const seamList = buckets.get(key(qx, py, qz))
          if (seamList) {
            for (let m = 0; m < seamList.length; m++) {
              const t = seamList[m]
              const ox = triNormals[t * 3],
                ny = triNormals[t * 3 + 1],
                oz = triNormals[t * 3 + 2]
              const nx = ox * c + oz * s,
                nz = -ox * s + oz * c
              const d = rx * nx + ry * ny + rz * nz
              if (Math.abs(d) >= cosCrease) {
                const sign = d >= 0 ? 1 : -1
                sx += nx * sign
                sy += ny * sign
                sz += nz * sign
              }
            }
          }
        }
      }
    }
    const len = Math.hypot(sx, sy, sz)
    if (len > 1e-8) {
      normals[v * 3] = sx / len
      normals[v * 3 + 1] = sy / len
      normals[v * 3 + 2] = sz / len
    } else {
      normals[v * 3] = rx
      normals[v * 3 + 1] = ry
      normals[v * 3 + 2] = rz
    }
  }
  geometry.setAttribute('normal', new T.Float32BufferAttribute(normals, 3))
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
      if (level === 24.25) {
        // Recessed upper arcade, springing from the existing piers.
        const rise = (t: number) => level + 2.4 + 3.55 * Math.sqrt(Math.max(0, 1 - ((2 * t) / bay) ** 2))
        for (const r of [26.18, 29.45])
          g.quad(
            radial(a, r, rise(a)),
            radial(b, r, rise(b)),
            radial(b, r, level + 6.16),
            radial(a, r, level + 6.16),
            0,
            0.77,
            0.55,
          )
        g.quad(
          radial(a, 26.18, rise(a)),
          radial(b, 26.18, rise(b)),
          radial(b, 29.45, rise(b)),
          radial(a, 29.45, rise(a)),
          0,
          0.6,
          0.92,
        )
      } else {
        band(28.55, level, 28.55, level + (slit ? 2.65 : 6.16), 0.7, 0, 0.48)
        if (slit) band(28.55, level + 4.95, 28.55, level + 6.16, 0.54, 0, 0.48)
      }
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
  return g.build(PI / 5, 12)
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
  const shell = (a: number, t: number) => radial(a, 27 * cos(t), 31 + 29.6 * sin(t))
  const top = Math.acos(12 / 27)
  const rim = 31 + 28 * sin(end)
  for (let s = 0; s < 4; s++) {
    const u0 = (s / 4 - 0.5) * width,
      u1 = ((s + 1) / 4 - 0.5) * width
    for (let i = 0; i < 24; i++) {
      const a = (top * i) / 24,
        b = (top * (i + 1)) / 24
      g.quad(shell(u0, a), shell(u1, a), shell(u1, b), shell(u0, b))
    }
    g.quad(shell(u0, 0), shell(u1, 0), radial(u1, 29.65, 31), radial(u0, 29.65, 31))
    g.quad(shell(u0, top), shell(u1, top), radial(u1, 12.4, 58), radial(u0, 12.4, 58))
    g.quad(radial(u0, 12.4, 58), radial(u1, 12.4, 58), radial(u1, 12, 58), radial(u0, 12, 58))
    g.quad(
      radial(u0, 12, rim),
      radial(u1, 12, rim),
      radial(u1, 12, 58),
      radial(u0, 12, 58),
      0,
      1.17,
      1.75,
    )
  }
  return g.build(PI / 5, 36)
}

function treeWell(g: Batch) {
  // Revolve the sections of the well and the three inset lamp bezels into the fixture batch.
  function ring(
    origin: T.Vector3,
    segments: number,
    r: number,
    y: number,
    outer: number,
    top: number,
    finish: number,
    shade = 1,
  ) {
    for (let i = 0; i < segments; i++) {
      const a = (i * 2 * PI) / segments,
        b = ((i + 1) * 2 * PI) / segments
      g.quad(
        radial(a, r, y).add(origin),
        radial(b, r, y).add(origin),
        radial(b, outer, top).add(origin),
        radial(a, outer, top).add(origin),
        finish,
        shade,
      )
    }
  }
  g.place(tree)
  const band = ring.bind(null, new V(), 112)
  band(0, -0.067, 0.81, -0.067, 3)
  band(0.81, -0.068, 0.81, 0.009, 1, 0.65)
  band(0.81, 0.009, 0.827, 0.016, 1, 1.65)
  band(0.827, 0.016, 0.921, 0.016, 2)
  band(0.921, 0.016, wellRadius, 0, 1, 1.35)
  for (const lamp of uplights) {
    const rim = ring.bind(null, lamp, 24)
    rim(0, 0, 0.031, 0, 4, 1.46)
    rim(0.031, 0, 0.036, 0.008, 2)
    rim(0.036, 0.008, 0.05, 0.008, 1, 1.55)
    rim(0.05, 0.008, 0.052, -0.042, 1)
  }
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
    const lintel = northLintel
    // Continue the existing piers into a splayed reveal. The bronze
    // fascia spans the bay, leaving the full depth open to the sea.
    const half = 4.12
    for (const side of [-1, 1]) {
      const inner = side * half
      const jamb = side * 6.14
      const outer = side * 6.86
      const corner = (x: number, y: number, z: number) => new V(x, y, z)
      g.quad(
        corner(inner, 0, 0),
        corner(jamb, 0, 0.83),
        corner(jamb, lintel, 0.83),
        corner(inner, lintel, 0),
      )
      g.quad(
        corner(inner, 0, -2.95),
        corner(outer, 0, -2.52),
        corner(outer, lintel, -2.52),
        corner(inner, lintel, -2.95),
      )
      g.box(inner, lintel / 2, -1.48, 0.15, lintel, 3, 5 + i)
      g.box(inner - side * 0.1, lintel / 2, -0.12, 0.055, lintel, 0.08, 4, 1.32)
      g.box(inner, lintel / 2, 0.038, 0.23, lintel, 0.1, 1)
      g.box(inner, lintel / 2, -2.96, 0.23, lintel, 0.1, 1)
    }
    g.box(0, lintel + 0.16, -1.48, half * 2, 0.32, 3, 5 + i)
    g.box(0, lintel + 0.88, -1.48, 13.8, 1.19, 3)
    g.box(0, lintel + 0.3, 0.05, 12.5, 0.08, 0.12, 1)
    g.box(0, lintel + 1.48, 0.05, 12.5, 0.08, 0.12, 1)
    g.box(0, lintel + 0.87, 0.052, 5.25, 1.08, 0.12, 1)
    plaque(0, lintel + 0.87, 0.116, 5.2, 1.04, i, i)
    for (let j = 1; j <= 4; j++) g.box(0, lintel - 0.032, -j * 0.61, 0.17, 0.055, 0.16, 4, 1.5)
  })
  treeWell(g)
  g.place(directory, 0.34)
  labels.place(directory, 0.34)
  g.box(0, 1.22, 0, 1.08, 2.44, 0.24, 1, 0.92)
  g.box(0, 0.05, 0, 1.19, 0.1, 0.35, 1, 0.55)
  for (let i = 0; i < 4; i++) plaque(0, 2.08 - i * 0.257, 0.122, 1.07, 0.255, i, i + 5)
  for (let i = 0; i < 4; i++) {
    g.place(new V(), (i * PI) / 2)
    voidRim(g)
  }
}

// Sweep a closed profile around one cutout. Both offsets solve the exact
// line/circle junction so the bronze cap shares its mitres with the stone.
function voidRim(g: Batch) {
  const contour = (offset: number) => {
    const w = CROSS_HALF - offset
    const r = VOID_RADIUS + offset
    const a = Math.asin(w / r)
    const arc = Array.from({ length: 97 }, (_, i) => radial(lerp(a, PI / 2 - a, i / 96), r))
    return [new V(w, 0, -w), ...arc]
  }
  const lip = contour(0)
  const back = contour(COPING_WIDTH)
  const at = (v: T.Vector3, y: number) => v.clone().setY(y)
  let u = 0
  for (let i = 0; i < lip.length; i++) {
    const j = (i + 1) % lip.length
    const a = lip[i],
      b = lip[j],
      c = back[j],
      d = back[i]
    const end = u + a.distanceTo(b)
    const bottom = -3.2
    g.quad(at(a, bottom), at(b, bottom), at(b, 0.07), at(a, 0.07), -1, 0.62, 1, [
      u,
      bottom,
      end,
      bottom,
      end,
      0.07,
      u,
      0.07,
    ])
    g.quad(at(d, -0.01), at(c, -0.01), at(c, 0.07), at(d, 0.07), -1)
    g.quad(at(a, 0.07), at(b, 0.07), at(b, 0.095), at(a, 0.095), 1, 1.22)
    g.quad(at(a, 0.095), at(b, 0.095), at(c, 0.095), at(d, 0.095), 1, 1.36)
    g.quad(at(d, 0.095), at(c, 0.095), at(c, 0.07), at(d, 0.07), 1, 1.22)
    u = end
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
    doors
      .map((door) => door.label)
      .forEach((text, i) => {
        const y = (i + 5) * 256
        ctx.font = '500 ' + (i ? 114 : 144) + 'px Arial, sans-serif'
        ctx.fillText(text, 68, y + 136, 931)
        ctx.fillText(['↑', '→', '←', '↓'][i], 1060, y + 133)
        ctx.fillRect(68, y + 248, 1134, 3)
      })
  })
}

function randomSequence(seed: number) {
  return () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
}

type Sprig = { pos: T.Vector3; size: T.Vector3; rotation: T.Euler; tint: number; outward?: T.Vector3 }

// Two cupped sprays sharing a twig attachment. The texture radiates from the centre.
function oliveSpray() {
  const g = new Batch()
  for (const angle of [0, 1.34]) {
    const start = g.positions.length / 3
    for (let j = 0; j <= 2; j++)
      for (let i = 0; i <= 2; i++) {
        const x = (i - 1) * 0.5,
          y = (j - 1) * 0.5
        const z = 0.43 * x * x + 0.26 * y * y + 0.16 * x * y
        g.positions.push(
          x * cos(angle) + z * sin(angle),
          y + x * angle * 0.17,
          z * cos(angle) - x * sin(angle),
        )
        g.uv.push(i / 2, j / 2)
        const k = start + j * 3 + i
        if (i && j) g.indices.push(k - 4, k - 3, k, k - 4, k, k - 1)
      }
  }
  return g.build()
}

function olive() {
  const rand = randomSequence(1973)
  const sprays: Sprig[] = []
  const wood = new Batch()
  const normals: number[] = [],
    tangents: number[] = []
  const up = new V(0, 1, 0)
  const point = (x: number, y: number, z: number) => new V(x, y, z).applyAxisAngle(up, -0.69)

  // Transport the cross-section along a centripetal spline. Radius keys sit at the
  // same knots as the centreline, so a fork can swell before tapering into a tip.
  function limb(points: T.Vector3[], radii: number[], sides: number, perKnot: number) {
    const path = new T.CatmullRomCurve3(points)
    const taper = new T.CubicInterpolant(
      Float32Array.from(radii, (_, i) => i),
      new Float32Array(radii),
      1,
    )
    const count = (points.length - 1) * perKnot
    const start = wood.positions.length / 3
    const phase = rand() * 2 * PI
    const rings: T.Vector3[][] = []
    let axis = path.getTangent(0)
    const u = new V().crossVectors(axis, Math.abs(axis.y) > 0.9 ? new V(0, 0, 1) : up).normalize()
    const rotation = new T.Quaternion()
    let distance = 0
    let previous = points[0]
    for (let j = 0; j <= count; j++) {
      const t = j / count,
        center = path.getPoint(t)
      distance += center.distanceTo(previous)
      previous = center
      const tangent = path.getTangent(t)
      u.applyQuaternion(rotation.setFromUnitVectors(axis, tangent))
      axis = tangent
      const v = new V().crossVectors(axis, u)
      const r = taper.evaluate(j / perKnot)[0]
      const twist = distance * 0.63 + 0.26 * sin(distance * 3 + phase)
      const ring: T.Vector3[] = []
      for (let i = 0; i <= sides; i++) {
        const a = ((i % sides) * 2 * PI) / sides + twist
        const flute =
          0.13 * sin(3 * a - twist * 2 + phase) +
          0.093 * cos(5 * a - twist * 4) +
          0.085 * cos(2 * a - phase)
        const scale = 1 + flute * Math.min(1, r * 8)
        const pos = center
          .clone()
          .addScaledVector(u, r * scale * cos(a))
          .addScaledVector(v, r * scale * sin(a))
        ring.push(pos)
        wood.positions.push(...pos.toArray())
        wood.uv.push((i / sides) * Math.max(1, Math.round(radii[0] * 4)), distance * 1.32 + phase)
        wood.finish.push(r, 0.93 + 0.91 * (scale - 1))
        if (i && j) {
          const k = start + j * (sides + 1) + i
          wood.indices.push(k - sides - 2, k - sides - 1, k, k - sides - 2, k, k - 1)
        }
      }
      rings.push(ring)
    }
    // Central differences across the UV seam keep both copies of the vertex
    // in exactly the same smooth tangent frame, even on twisted buttresses.
    rings.forEach((ring, j) => {
      for (let i = 0; i <= sides; i++) {
        const across = new V()
          .subVectors(ring[(i + 1) % sides], ring[(i + sides - 1) % sides])
          .normalize()
        const along = new V().subVectors(rings[Math.min(count, j + 1)][i], rings[Math.max(0, j - 1)][i])
        normals.push(...across.clone().cross(along).normalize().toArray())
        tangents.push(...across.toArray())
      }
    })
    return path
  }

  // The oldest leader continues through the fork. The other three grow from
  // staggered collars, leaving an open window under the spreading crown.
  const trunk = limb(
    [
      point(0, -0.21, 0),
      point(-0.05, 0.18, 0.01),
      point(-0.21, 0.63, 0.06),
      point(-0.16, 1.07, 0.04),
      point(0.08, 1.59, -0.06),
      point(0.16, 2.02, -0.1),
      point(0.06, 2.54, -0.32),
      point(0.23, 3.04, -0.59),
      point(0.12, 3.68, -0.79),
      point(0.44, 4.2, -1.03),
      point(0.49, 4.85, -1.17),
      point(0.34, 5.38, -1.3),
    ],
    [0.52, 0.39, 0.29, 0.255, 0.265, 0.217, 0.159, 0.126, 0.094, 0.067, 0.039, 0.009],
    14,
    7,
  )
  // Leave the three lamp apertures clear between the roots.
  for (const bearing of [0.53, 1.05, 1.56, 2.49, 3.08, 4.06, 4.71, 5.35]) {
    const angle = bearing + rand() * 0.14
    const base = trunk.getPoint(0.18 + rand() * 0.1)
    const r = 0.61 + rand() * 0.16
    limb(
      [
        base,
        base
          .clone()
          .multiplyScalar(0.82)
          .add(radial(angle - 0.24, 0.205))
          .setY(base.y * 0.52),
        radial(angle, 0.375, 0.102),
        radial(angle + 0.13, r * 0.83, -0.017),
        radial(angle + 0.29, r, -0.103),
      ],
      [0.108, 0.147 + rand() * 0.066, 0.149, 0.088, 0.021],
      12,
      5,
    )
  }
  const left = limb(
    [
      trunk.getPoint(0.287),
      point(-0.158, 1.81, 0.06),
      point(-0.68, 2.3, 0.16),
      point(-1.19, 2.56, 0.23),
      point(-1.48, 3.01, 0.16),
      point(-1.91, 3.37, 0.28),
      point(-2.17, 3.92, 0.24),
    ],
    [0.191, 0.184, 0.156, 0.119, 0.092, 0.059, 0.012],
    14,
    6,
  )
  const right = limb(
    [
      trunk.getPoint(0.343),
      point(0.46, 2.14, 0.05),
      point(0.85, 2.65, 0.11),
      point(1.38, 2.98, 0.21),
      point(1.59, 3.49, 0.14),
      point(2.04, 3.91, -0.04),
      point(2.19, 4.52, -0.07),
    ],
    [0.197, 0.176, 0.144, 0.125, 0.087, 0.057, 0.01],
    14,
    6,
  )
  const front = limb(
    [
      trunk.getPoint(0.37),
      point(0.02, 2.41, 0.28),
      point(-0.36, 2.84, 0.62),
      point(-0.55, 3.43, 0.88),
      point(-0.49, 3.86, 1.16),
      point(-0.77, 4.54, 1.51),
    ],
    [0.15, 0.129, 0.106, 0.078, 0.043, 0.01],
    12,
    6,
  )

  function crown(bough: T.CatmullRomCurve3, start: number, bearing: number) {
    for (let j = 0; j < 7; j++) {
      const t = lerp(start, 1, j / 6)
      const base = bough.getPoint(t)
      const a = bearing + (j % 2 ? -1 : 1) * (0.45 + rand() * 1.45)
      const reach = 0.67 + rand() * 0.74
      const pad = base
        .clone()
        .add(radial(a, reach))
        .setY(Math.max(3.64, base.y + 0.93 + rand() * 0.64 - 0.66 * t))
      const bend = radial(a + PI / 2, 0.12 + rand() * 0.19)
      const radius = lerp(0.078, 0.016, j / 6)
      const side = limb(
        [
          base,
          base.clone().lerp(pad, 0.34).add(bend),
          base
            .clone()
            .lerp(pad, 0.72)
            .add(radial(a, 0.13, -0.11)),
          pad,
        ],
        [radius, radius * 0.73, radius * 0.44, 0.006],
        10,
        4,
      )
      for (let k = 0; k < 8; k++) {
        const root = side.getPoint(0.36 + (0.64 * k) / 7)
        const angle = k * 2.4 + a
        const end = pad.clone().add(radial(angle, 0.29 + rand() * 0.68, rand() * 0.79 - 0.27))
        const mid = root
          .clone()
          .lerp(end, 0.53)
          .add(radial(angle + 1.57, 0.08, 0.08 * rand()))
        const twig = limb([root, mid, end], [0.017 - 0.001 * k, 0.009, 0.002], 6, 3)
        for (let l = 0; l < 3; l++) {
          const pos = twig.getPoint(0.43 + l * 0.285)
          const outward = pos
            .clone()
            .sub(pad)
            .multiply(new V(1, 1.45, 1))
          const exposure = Math.min(1, outward.length() * 0.79 + Math.hypot(pos.x, pos.z) * 0.1)
          outward
            .normalize()
            .addScaledVector(
              pos
                .clone()
                .setY(pos.y - 4.65)
                .normalize(),
              0.68,
            )
            .normalize()
          const size = 0.355 + rand() * 0.305
          sprays.push({
            pos,
            size: new V(size, size * (0.79 + rand() * 0.36), size),
            rotation: new T.Euler(0.43 + rand() * 1.1, -angle, rand() * 1.9 - 0.95, 'YXZ'),
            outward,
            tint: 0.4 + 0.5 * exposure + rand() * 0.1,
          })
        }
      }
    }
  }
  crown(left, 0.38, -1.05)
  crown(right, 0.34, 1.86)
  crown(front, 0.42, 3.85)
  crown(trunk, 0.62, 0.44)

  const geometry = wood.build()
  geometry.setAttribute('normal', new T.Float32BufferAttribute(normals, 3))
  geometry.setAttribute('across', new T.Float32BufferAttribute(tangents, 3))
  return { geometry, sprays }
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
  readonly warmth = { value: new Float32Array(4) }
  private atlas = { value: null as T.CanvasTexture | null }
  private title = ''
  private resources = new Set<Disposable>()
  private active = true
  private update: () => void
  readonly uniforms = {
    treeOrigin: { value: tree },
    uplights: { value: uplights },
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

  constructor(update: () => void) {
    this.update = update
    this.ready = this.build().then(() => {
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
  private async build() {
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
      signs = new Batch()
    fixtures(solids, signs)
    const dust = this.own(new T.BufferGeometry())
    dust.setFromPoints(
      Array.from(
        { length: 490 },
        () => new V(Math.random() * 20 - 4, Math.random() * 42, Math.random() * 18 - 9),
      ),
    )
    this.root.add(
      new T.Points(
        dust,
        material(shaders.dustFragment, shaders.dustVertex, {
          transparent: true,
          depthWrite: false,
          blending: T.AdditiveBlending,
        }),
      ),
    )
    const { geometry, sprays } = olive()
    const trunk = new T.Mesh(
      this.own(geometry),
      material(shaders.barkFragment, shaders.barkVertex, {
        side: T.FrontSide,
      }),
    )
    trunk.position.copy(tree)
    this.root.add(trunk)
    this.root.add(new T.Mesh(this.own(solids.build(PI / 5, 1)), cast))
    this.root.add(new T.Mesh(this.own(signs.build(PI / 5, 1)), material(shaders.signs)))
    const plant = (sprays: Sprig[], vine: boolean, map: T.Texture) => {
      const mat = material(shaders.leafFragment, shaders.leafVertex, {
        uniforms: { ...uniforms, leaves: { value: map } },
        defines: vine ? { VINE: 1 } : {},
        alphaToCoverage: !vine,
      })
      const mesh = instances(vine ? new T.PlaneGeometry(1, 1, 1, 12) : oliveSpray(), mat, sprays.length)
      if (!vine) mesh.position.copy(tree)
      sprays.forEach(({ pos, size, rotation, tint, outward }, i) => {
        mesh.setMatrixAt(
          i,
          new T.Matrix4().compose(pos, new T.Quaternion().setFromEuler(rotation), size),
        )
        const color = outward ? new T.Color(outward.x, outward.y, outward.z) : new T.Color(1, 0, 0)
        mesh.setColorAt(i, color.multiplyScalar(tint))
      })
    }
    // Filter premultiplied samples, including the distant mip levels.
    oliveLeaves.premultiplyAlpha = true
    plant(sprays, false, oliveLeaves)
    // Keep the original vine placement independent of the olive's growth.
    plant(vines(randomSequence(454066213)), true, hangingVines)
    const glow = {
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      side: T.FrontSide,
    }
    const beams = instances(
      new T.CylinderGeometry(1, 1.22, 58.5, 48, 1, true),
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
      beams.setMatrixAt(i, new T.Matrix4().makeScale(r, 1, r).setPosition(x, 29.25, z))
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
