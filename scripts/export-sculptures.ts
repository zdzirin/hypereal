import { mkdir, writeFile } from 'node:fs/promises'
import { basename, join } from 'node:path'
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js'
import type { Artifact } from '../shared/museum'
import { heading, OCTANT } from '../src/museum/plan'
import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { randomSource } from '../shared/rooms'

export const OPENING_ARTIFACTS: Record<string, Artifact> = {
  '2026-12-11': {
    url: '/art/air-silk.glb',
    title: 'Three Miles, Laid Flat',
    alt: 'A length of scarlet silk billowing in the wind above the dark water.',
    gate: 1,
    offset: [16, 0, 0],
    yaw: OCTANT,
    shader: 'fabric',
    motion: 'wind',
    view: { yaw: -OCTANT + 0.017, pitch: 0.094 },
    reverseView: { yaw: -OCTANT - 0.017, pitch: 0.094 },
  },
  '2026-12-04': {
    url: '/art/tidehouse-chair.glb',
    title: '14 Rua da Dobra',
    alt: 'A vermilion wooden chair resting on a small raft of broken blue floor tiles at sea.',
    gate: -2,
    offset: [-4.4, 0, -15.8],
    yaw: 3 * OCTANT + 0.57,
    shader: 'painted',
    motion: 'float',
    view: { yaw: heading(-1), pitch: -0.17, aspectMargin: 0.17, lateralMargin: 4.8 },
  },
  '2026-12-03': {
    url: '/art/festival-suns.glb',
    title: 'The Eclipse Procession',
    alt: 'Three yellow paper suns on timber poles aligned with a dark eclipsing disc.',
    gate: -2,
    offset: [0, 0, -16],
    yaw: -OCTANT,
    shader: 'painted',
    view: { yaw: heading(1), pitch: 0.105 },
  },
}

// The two selvedges describe a 3D sheet in the wind. The near edge has
// already ridden up on the gust that is just reaching the other side.
const front = [
  [-8.4, 4.85, -19],
  [-7.45, 4.88, -18.55],
  [-6.53, 5.49, -17.82],
  [-5.28, 5.21, -17.1],
  [-4.6, 4.6, -16.44],
  [-3.8, 3.25, -16.68],
  [-2.42, 2.27, -16.48],
  [-1.27, 2.45, -16.21],
  [0.53, 3.42, -16.31],
  [1.96, 4.71, -16.63],
  [2.98, 5.35, -16.95],
  [3.7, 6.57, -16.57],
  [4.43, 7.22, -17.23],
  [5.42, 6.89, -17.47],
  [6.38, 6.21, -17.24],
  [7.57, 5.95, -18],
  [8.5, 5.42, -18.66],
]
const back = [
  [-8.61, 4.47, -23.6],
  [-7.59, 4.11, -23.79],
  [-6.5, 4.27, -23.48],
  [-5.74, 3.87, -22.52],
  [-5.15, 2.66, -22.12],
  [-4.27, 2.14, -21.47],
  [-3.44, 2.92, -21.21],
  [-2.66, 3.89, -21.67],
  [-1.51, 4.68, -21.83],
  [-0.29, 4.69, -22],
  [0.67, 4.41, -21.52],
  [2.45, 2.98, -21.37],
  [3.61, 1.75, -21.09],
  [4.5, 1.23, -20.93],
  [5.23, 1.48, -21.33],
  [6.14, 1.82, -22.26],
  [7.65, 1.23, -22.68],
]
function silkGeometry() {
  const make = (points: number[][]) =>
    new T.CatmullRomCurve3(points.map(([x, y, z]) => new T.Vector3(x, y, z)))
  const near = make(front),
    far = make(back)
  const across = 176,
    down = 52
  const mesh = new T.PlaneGeometry(1, 1, across, down)
  const p = mesh.attributes.position
  const uv = mesh.attributes.uv
  const a = new T.Vector3(),
    b = new T.Vector3()
  for (let i = 0; i <= across; i++) {
    const s = i / across
    near.getPoint(s, a)
    far.getPoint(s, b)
    for (let j = 0; j <= down; j++) {
      const t = j / down
      const index = i + j * (across + 1)
      const fall = Math.sin(t * Math.PI)
      const x = T.MathUtils.lerp(a.x, b.x, t) + fall * Math.cos(s * 10) * 0.77
      const y = T.MathUtils.lerp(a.y, b.y, t) + fall * (Math.sin(s * 17 - 2) * 0.58 + 0.36)
      const z = T.MathUtils.lerp(a.z, b.z, t) + fall * Math.sin(s * 13) * 0.44
      p.setXYZ(index, x, y * 1.16 + 0.92, z - 7.6)
      uv.setXY(index, s, t)
    }
  }
  // Tangents to the rest surface. Differentiate the travelling waves in GLSL
  // and combine them with these tangents for a soft, continuous highlight.
  function tangent(delta: number, component: 'getX' | 'getY', segments: number) {
    const att = new T.BufferAttribute(new Float32Array(p.count * 3), 3)
    for (let i = 0; i < p.count; i++) {
      const j = uv[component](i) === 0 ? i : i - delta
      const k = uv[component](i) === 1 ? i : i + delta
      const scale = (segments * delta) / (k - j)
      a.fromBufferAttribute(p, k).sub(b.fromBufferAttribute(p, j)).multiplyScalar(scale)
      att.setXYZ(i, a.x, a.y, a.z)
    }
    return att
  }
  mesh.setAttribute('warp', tangent(1, 'getX', across))
  mesh.setAttribute('weft', tangent(across + 1, 'getY', down))
  return mesh
}

// One draw per sculpture. Each section carries a material index, so the
// painted timber, earthenware and glaze remain distinct after batching.
function assemble() {
  const parts: T.BufferGeometry[] = []
  function add(form: T.BufferGeometry, kind: number, x: number, y: number, z: number) {
    const g = form.index ? form.toNonIndexed() : form
    if (g !== form) form.dispose()
    g.translate(x, y, z)
    g.setAttribute(
      'kind',
      new T.BufferAttribute(new Float32Array(g.attributes.position.count).fill(kind), 1),
    )
    parts.push(g)
  }
  function finish() {
    const geometry = mergeGeometries(parts)
    parts.forEach((p) => p.dispose())
    return geometry
  }
  return { add, finish }
}

/** The surviving square of floor from 14 Rua da Dobra. The back legs of
 * the chair continue upward to form the two stiles of its sloping back. */
function chairGeometry() {
  const { add, finish } = assemble()
  const rng = randomSource('14 Rua da Dobra')
  const rail = (w: number, h: number, d: number, x: number, y: number, z: number, tilt = 0) =>
    add(new RoundedBoxGeometry(w, h, d, 1, 0.0065).rotateX(tilt), 0, x, y, z)
  const foot = 0.168
  for (const side of [-1, 1]) {
    const x = side * 0.241
    for (const z of [-0.23, 0.23]) rail(0.049, 0.533, 0.049, x, foot + 0.26, z)
    rail(0.04, 0.065, 0.467, x, 0.652, 0)
    rail(0.04, 0.029, 0.445, x, 0.385, 0)
    rail(0.052, 0.651, 0.049, x, 0.984, 0.258, 0.095)
    rail(0.061, 0.04, 0.057, x, 1.311, 0.289, 0.095)
    rail(0.486, 0.067, 0.046, 0, 0.648, 0.23 * side)
    rail(0.481, 0.038, 0.035, 0, 0.352, 0.23 * side)
  }
  for (let i = -2; i <= 2; i++) rail(0.566, 0.061, 0.109, 0, 0.708, i * 0.111)
  for (let i = -1; i <= 1; i++) rail(0.048, 0.442, 0.027, i * 0.108, 0.996, 0.263, 0.095)
  rail(0.442, 0.05, 0.044, 0, 0.784, 0.244, 0.095)
  rail(0.46, 0.105, 0.043, 0, 1.233, 0.282, 0.095)
  rail(0.368, 0.03, 0.042, 0, 1.285, 0.287)
  for (let i = -2; i <= 2; i++)
    for (let j = -2; j <= 2; j++) {
      const broken = (i === 2 && j === 2) || (i === -2 && j === -1)
      const motif = (i + j) % 2 === 0 ? 1 : rng() > 0.6 ? 2 : 3
      const tile = new T.BoxGeometry(0.352, 0.196, 0.352)
      const pitch = broken ? 0.74 : (rng() - 0.5) * 0.014
      const yaw = broken ? -0.15 : (rng() - 0.5) * 0.029
      add(tile.rotateX(pitch).rotateY(yaw), motif, 0.359 * i, broken ? -0.012 : 0.07, 0.359 * j)
    }
  for (const [x, z, angle] of [
    [-1.13, 0.53, 0.31],
    [0.204, 1.075, -0.43],
    [1.18, -0.6, 0.52],
  ]) {
    add(new T.BoxGeometry(0.353, 0.12, 0.353).rotateX(0.075).rotateY(angle), 1, x, -0.044, z)
  }
  return finish()
}

/** Depth makes the procession. At one point on the bridge a smaller
 * black disc near the visitor eclipses the last of the three suns. */
function sunsGeometry() {
  const { add, finish } = assemble()
  const disc = (x: number, y: number, d: number, r: number, face: number, tilt = 0) => {
    const drum = new T.CylinderGeometry(r, r, 0.055, 96).rotateX(Math.PI / 2).rotateY(tilt)
    add(drum, face, x, y, -d)
  }
  const suns = [
    [-1.08, 3.56, 8.2, 1.142, 0.091],
    [0.83, 3.086, 12.63, 1.12, -0.04],
    [4.46, 2.88, 18.8, 1.172, 0.074],
  ]
  for (const [x, y, d, r, angle] of suns) {
    disc(x, y, d, r, 5, angle)
    const h = y + 0.16
    add(
      new T.CylinderGeometry(0.035, 0.054, h, 12).rotateZ(-angle),
      4,
      x - h * 0.5 * Math.sin(angle),
      h * 0.5 - 0.12,
      -d + 0.112,
    )
  }
  // Camera is 44 cm short of the centre of the span.
  const [x, y, d, r] = suns[2]
  const fraction = 0.58
  disc(0.44 + (x - 0.44) * fraction, 1.69 + (y - 1.69) * fraction, d * fraction, r * fraction * 0.925, 6)
  return finish()
}

// The binary path in GLTFExporter only needs these two Blob reads.
class BlobReader {
  result?: ArrayBuffer
  onloadend?: () => void

  async readAsArrayBuffer(blob: Blob) {
    this.result = await blob.arrayBuffer()
    this.onloadend?.()
  }
}

export async function exportOpeningSculptures(outDir = 'collection/art') {
  await mkdir(outDir, { recursive: true })
  const exporter = new GLTFExporter()
  const builders = {
    '2026-12-11': silkGeometry,
    '2026-12-04': chairGeometry,
    '2026-12-03': sunsGeometry,
  }
  const exported = []
  const installReader = typeof FileReader === 'undefined'
  if (installReader) Object.assign(globalThis, { FileReader: BlobReader })
  try {
    for (const [id, build] of Object.entries(builders)) {
      const file = join(outDir, basename(OPENING_ARTIFACTS[id].url))
      const mesh = new T.Mesh(build(), new T.MeshStandardMaterial())
      try {
        const binary = await exporter.parseAsync(mesh, { binary: true })
        if (!(binary instanceof ArrayBuffer)) throw new Error('Expected binary glTF')
        await writeFile(file, new Uint8Array(binary))
        exported.push({ id, file, bytes: binary.byteLength })
      } finally {
        mesh.geometry.dispose()
        mesh.material.dispose()
      }
    }
  } finally {
    if (installReader) Reflect.deleteProperty(globalThis, 'FileReader')
  }
  return exported
}

if (import.meta.main) {
  for (const { file, bytes } of await exportOpeningSculptures()) console.log(file, bytes, 'bytes')
}
