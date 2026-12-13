import * as T from 'three'
import { Reflector } from 'three/addons/objects/Reflector.js'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import * as shaders from './atrium-materials'
import {
  Batch,
  Rotunda,
  directory,
  doors,
  northLintel,
  radial,
  tree,
  wellRadius,
} from './atrium-landmark'
import { VoidSky } from './voidSky'
import { skyFragment, skyVertex } from './shaders'
import { fabricMaterial, prepareFabric } from './silk'
import { ringWork } from '../sound'
import { APOTHEM, HEIGHT, INTERVAL, LINTEL, OCTANT, PORTAL, SPAN } from './plan'
import { portalFace } from './chamber'
import type { Exhibition } from '../../shared/museum'

const { PI, sin, cos, hypot, atan2 } = Math
const { clamp, lerp, smoothstep } = T.MathUtils
const V = T.Vector3
const opening = 29.5 + INTERVAL / 2
const handoff = opening - 11.65
const overlook = doors.length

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

// One batch for the actual octagon, the entrance reveal, trim, lantern and
// causeway edging. The aperture and dimensions come from Chamber and Shore.
function openingPavilion() {
  const g = new Batch()
  const h = HEIGHT,
    half = SPAN / 2,
    reveal = APOTHEM + 3.15
  for (let i = 1; i < 8; i++) {
    g.place(new V(0, 0, -opening), i * OCTANT)
    g.quad(
      new V(-half, 0, APOTHEM),
      new V(half, 0, APOTHEM),
      new V(half, h, APOTHEM),
      new V(-half, h, APOTHEM),
      i === 4 ? 3 : 0,
    )
    g.box(0, h - 0.08, APOTHEM, SPAN, 0.065, 0.065, 1)
  }
  g.place(new V(0, 0, -opening))
  const face = portalFace(36)
  const offset = g.positions.length / 3
  for (let i = 0; i < face.attributes.position.count; i++) {
    const x = face.attributes.position.getX(i),
      y = face.attributes.position.getY(i)
    g.positions.push(x, y, reveal - opening)
    g.uv.push(x, y)
    g.finish.push(0, 1)
  }
  for (const index of face.index!.array) g.indices.push(index + offset)
  face.dispose()
  for (const side of [-1, 1]) {
    g.box(side * half, h / 2, APOTHEM + 1.575, 0.05, h, 3.15)
    const length = opening - 29.45 - APOTHEM
    g.box(side * 1.28, 0.015, APOTHEM + length / 2, 0.065, 0.073, length, 1)
  }
  g.box(0, h, APOTHEM + 1.575, SPAN, 0.08, 3.15)
  g.box(0, h - 0.11, reveal, SPAN, 0.05, 0.07, 1)
  // A separate patch in the same batch carries Chamber's gilded inscription.
  const plaque = reveal + 0.009
  g.quad(
    new V(-2.23, 5.074, plaque),
    new V(2.23, 5.074, plaque),
    new V(2.23, 5.586, plaque),
    new V(-2.23, 5.586, plaque),
    4,
    1,
    1,
    [0, 0, 1, 0, 1, 1, 0, 1],
  )
  const rim = (a: number, z: number, r = PORTAL) => new V(r * sin(a), LINTEL + r * cos(a), z)
  const arc = Math.acos(-LINTEL / PORTAL)
  for (let i = 0; i < 96; i++) {
    const a = arc * (i / 48 - 1),
      b = a + arc / 48
    g.quad(rim(a, reveal), rim(b, reveal), rim(b, APOTHEM), rim(a, APOTHEM), 2, 0.45, 1)
    g.quad(
      rim(a, reveal + 0.012),
      rim(b, reveal + 0.012),
      rim(b, reveal + 0.012, PORTAL + 0.075),
      rim(a, reveal + 0.012, PORTAL + 0.075),
      1,
    )
    const u = (i * PI) / 48,
      v = u + PI / 48
    g.quad(
      radial(u, 3.96, h),
      radial(v, 3.96, h),
      radial(v, 3.93, h + 1.12),
      radial(u, 3.93, h + 1.12),
      2,
      i % 2,
    )
    g.quad(
      radial(u, 3.96, h + 1.12),
      radial(v, 3.96, h + 1.12),
      radial(v, 3.96, h + 1.23),
      radial(u, 3.96, h + 1.23),
      1,
    )
    g.quad(radial(u, APOTHEM, h), radial(v, APOTHEM, h), new V(0, h, 0), new V(0, h, 0), 3)
  }
  return g.build(PI / 5, 1)
}

const outer = 25.42,
  pool = 17.32,
  bridge = 2.46
const walkable = (v: T.Vector3) =>
  (v.length() <= outer + 0.001 && (Math.abs(v.x) <= bridge || v.length() >= pool - 0.001)) ||
  (v.z <= -25 && v.z >= -handoff && Math.abs(v.x) <= 1.08)
const obstacles = [
  { center: tree, radius: wellRadius },
  { center: directory, radius: 0.64 },
]
function constrain(next: T.Vector3, prev: T.Vector3) {
  if (next.z < -25 && (Math.abs(next.x) <= 1.08 || prev.z < -outer)) {
    next.x = clamp(next.x, -1.08, 1.08)
    next.z = Math.max(next.z, -handoff)
  } else next.clampLength(0, outer)
  if (!walkable(next)) {
    if (Math.abs(prev.x) <= bridge && Math.abs(prev.z) < pool) next.x = clamp(next.x, -bridge, bridge)
    else next.setLength(pool)
  }
  for (const { center, radius } of obstacles) {
    if (next.distanceTo(center) < radius) next.sub(center).setLength(radius).add(center)
  }
  if (!walkable(next)) next.copy(prev)
}

// Only compute a route on a floor click. Visibility edges include both bridge
// entrances, so a destination across the water needn't require a whole lap.
function pathTo(start: T.Vector3, end: T.Vector3) {
  const nodes = [start, end, new V(0, 0, 18.6), new V(0, 0, -18.6), new V(0, 0, -25.32)]
  for (let i = 0; i < 32; i++) nodes.push(radial((i * PI) / 16, 21.3))
  const point = new V()
  const segment = new T.Line3()
  const visible = (a: T.Vector3, b: T.Vector3) => {
    segment.set(a, b)
    if (Math.min(a.z, b.z) < -outer && Math.abs(a.x - b.x) > 1.08) return false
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
  private rotunda: Rotunda
  private sky: VoidSky
  private gaze?: { start: number; bearing: number; elevation: number }
  private gazeOffset = new T.Vector2()
  private focusDoor = -1
  private heroHover = false
  private lastTone = -Infinity
  private light = false
  private canvas: HTMLCanvasElement
  private events: Events
  private foot = new V(0, 0, 25.2)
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
    center: radial(angle, 26.1),
    plane: new T.Plane(radial(angle, 1), -26.1),
    width: index === 0 ? 3.06 : 2,
  }))
  private directoryBounds = new T.Box3(new V(-0.54, 0, -0.12), new V(0.54, 2.44, 0.12))
  private directoryLocal = new T.Matrix4().makeRotationY(0.34).setPosition(directory).invert()
  private mix = 0
  private transition?: { start: number; from: number; position: T.Vector3; yaw: number; pitch: number }
  private crossing?: { start: number; done: () => void }

  constructor(
    canvas: HTMLCanvasElement,
    light: boolean,
    title: string,
    events: Events,
    first: Exhibition,
    returning: boolean,
  ) {
    this.canvas = canvas
    this.events = events
    this.light = light

    const context = canvas.getContext('webgl2', {
      alpha: false,
      antialias: true,
      powerPreference: 'high-performance',
    })
    if (!context) throw Error('WebGL2 unavailable')
    this.renderer = new T.WebGLRenderer({ canvas, context })
    this.renderer.info.autoReset = false
    this.rotunda = this.own(new Rotunda(this.schedule, true))
    this.sky = this.own(new VoidSky())
    this.sky.setMode(light ? 'light' : 'dark', true)
    this.scene.background = this.sky.background
    if (returning) {
      this.live = true
      this.mix = 1
      this.yaw = PI
      this.foot.z = -23.2
      this.tone(5)
    }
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
    this.make(first)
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
    this.rotunda.setTitle(value)
  }
  setLight(light: boolean) {
    this.light = light
    this.schedule()
  }
  private async silk() {
    const gltf = await new GLTFLoader().loadAsync('/art/air-silk.glb')
    const mesh = gltf.scene.children[0] as T.Mesh<T.BufferGeometry, T.Material>
    mesh.material.dispose()
    const geometry = this.own(mesh.geometry)
    if (!this.active) return
    prepareFabric(geometry)
    // Centre the original hanging cloth beside the north causeway.
    geometry.translate(0, -5.6, 27)
    const mat = this.own(fabricMaterial(false))
    mat.forceSinglePass = true
    mat.uniforms.day = this.rotunda.day
    mat.uniforms.time = this.rotunda.time
    const fabric = new T.Mesh(geometry, mat)
    fabric.position.set(15.85, 5, -36)
    fabric.rotation.y = 0.24
    fabric.scale.setScalar(0.74)
    this.scene.add(fabric)
    this.schedule()
  }
  private async make(first: Exhibition) {
    void this.silk().catch(() => {
      if (this.active) console.warn('Entrance silk unavailable')
    })
    const finish = first.materials?.exterior
    const load = async (url?: string) => {
      if (!url) return
      const map = await new T.TextureLoader().loadAsync(url).catch(() => undefined)
      if (!map) return
      map.wrapS = map.wrapT = T.RepeatWrapping
      return this.own(map)
    }
    const loadSky = async () => {
      const skyMap = await new T.TextureLoader()
        .loadAsync('/architecture/atrium-sky.webp')
        .catch(() => undefined)
      if (!skyMap) return
      try {
        await (skyMap.image as HTMLImageElement).decode()
      } catch {
        skyMap.dispose()
        return
      }
      skyMap.wrapS = T.RepeatWrapping
      skyMap.wrapT = T.ClampToEdgeWrapping
      skyMap.generateMipmaps = false
      skyMap.minFilter = skyMap.magFilter = T.LinearFilter
      skyMap.colorSpace = T.NoColorSpace
      return this.own(skyMap)
    }
    const [map, normal, atriumSky] = await Promise.all([
      load(finish?.map),
      load(finish?.normal),
      loadSky(),
      this.rotunda.ready,
    ])
    if (!this.active) return
    if (atriumSky) {
      this.sky.uniforms.skyA.value = atriumSky
      this.sky.uniforms.hasSkyA.value = 1
    }
    const uniforms = this.rotunda.uniforms
    const inscription = document.createElement('canvas')
    inscription.width = 1024
    inscription.height = 118
    const ctx = inscription.getContext('2d')!
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.font = '60px Georgia, serif'
    ctx.letterSpacing = '6px'
    ctx.fillStyle = '#fff'
    ctx.fillText(first.title.toUpperCase(), 512, 59, 1008)
    const pavilion = new T.Mesh(
      this.own(openingPavilion()),
      this.own(
        new T.ShaderMaterial({
          uniforms: {
            ...uniforms,
            inscription: { value: this.own(new T.CanvasTexture(inscription)) },
            exterior: { value: map ?? uniforms.concrete.value },
            exteriorNormal: { value: normal ?? uniforms.concreteNormal.value },
            repeatMetres: { value: finish?.repeat ?? 4.8 },
            strength: { value: finish?.strength ?? 0.75 },
          },
          side: T.DoubleSide,
          vertexShader: shaders.vertex,
          fragmentShader: shaders.pavilion,
        }),
      ),
    )
    const sky = new T.Mesh(
      this.own(new T.SphereGeometry(215, 48, 24)),
      this.own(
        new T.ShaderMaterial({
          uniforms: this.sky.uniforms,
          vertexShader: skyVertex,
          fragmentShader: skyFragment,
          side: T.BackSide,
          depthWrite: false,
        }),
      ),
    )
    sky.renderOrder = 1
    this.scene.add(this.rotunda.root, pavilion, sky)
    const dust = this.own(new T.BufferGeometry())
    dust.setFromPoints(
      Array.from(
        { length: 490 },
        () => new V(Math.random() * 20 - 4, Math.random() * 42, Math.random() * 18 - 9),
      ),
    )
    this.scene.add(
      new T.Points(
        dust,
        this.own(
          new T.ShaderMaterial({
            uniforms,
            vertexShader: shaders.dustVertex,
            fragmentShader: shaders.dustFragment,
            transparent: true,
            depthWrite: false,
            blending: T.AdditiveBlending,
          }),
        ),
      ),
    )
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
    Object.assign((mirror.material as T.ShaderMaterial).uniforms, uniforms, {
      voidHorizon: this.sky.uniforms.voidHorizon,
      skyA: this.sky.uniforms.skyA,
      hasSkyA: this.sky.uniforms.hasSkyA,
    })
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
      this.heroHover = false
      this.foot.copy(this.camera.position).setY(0)
      // Re-entering partway through a return flight can leave the camera over water.
      if (!walkable(this.foot)) this.foot.set(0, 0, 25.2)
      this.pitch = this.yaw = 0
      this.tone(5)
    } else {
      this.unlock()
      this.setPrompt(-1)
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
  highlightEntrance(active: boolean) {
    this.heroHover = active
    if (active && !this.live) this.tone(0)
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
    this.gaze = undefined
    this.gazeOffset.set(0, 0)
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
  private tone(index: number) {
    const now = performance.now()
    if (now - this.lastTone < 420) return
    this.lastTone = now
    ringWork('atrium', index)
  }
  contemplate = () => {
    if (!this.live) return
    if (this.gaze) this.gaze = undefined
    else {
      this.cancel()
      const { x, z } = this.foot
      const angle = atan2(x, z) - this.yaw
      this.gaze = {
        start: performance.now(),
        bearing: hypot(x, z) < 0.1 ? 0 : atan2(sin(angle), cos(angle)),
        elevation: atan2(58 - 1.72, hypot(x, z)) - 0.065 - this.pitch,
      }
      this.markMoved()
    }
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
    if (e.code === 'KeyO' && !e.repeat) {
      this.contemplate()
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
    this.gaze = undefined
    this.keys.add(e.code)
    this.route = []
    this.schedule()
  }
  private keyUp = (e: KeyboardEvent) => {
    this.keys.delete(e.code)
    if (e.key === 'Escape') this.unlockTime = -Infinity
  }
  private look(dx: number, dy: number, scale: number) {
    this.gaze = undefined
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
    if (e.type === 'pointermove') this.gaze = undefined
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
    this.focusDoor = -1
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
      // The plaque opens today's exhibition. The passage beneath it leads
      // straight to the opening chamber, even on days when the shows differ.
      const lintel = i === 0 ? northLintel : 5.7
      const passage = i === 0 && hit.y < lintel
      if (passage && ray.direction.z >= 0) continue
      const halfWidth = hit.y > lintel ? 2.65 : width
      if (hit.y >= 0 && hit.y <= lintel + 1.43 && hit.setY(0).distanceTo(center) < halfWidth) {
        nearest = t
        selected = passage ? 1 : i
        this.focusDoor = i
      }
    }
    if (selected < 0 && ray.direction.z < 0) {
      const t = (-opening + APOTHEM + 3.15 - ray.origin.z) / ray.direction.z
      ray.at(t, hit)
      if (t > 0 && hit.y >= 0 && hit.y <= HEIGHT && Math.abs(hit.x) <= SPAN / 2) {
        nearest = t
        selected = 1
      }
    }
    const local = ray.clone().applyMatrix4(this.directoryLocal)
    if (local.intersectBox(this.directoryBounds, hit) && local.origin.distanceTo(hit) < nearest) {
      this.focusDoor = -1
      if (hit.z < 0.119 || hit.y < 1.179 || hit.y > 2.207) return -1
      this.focusDoor = [0, 2, 3, 4][clamp(Math.floor((2.207 - hit.y) / 0.257), 0, 3)]
      return this.focusDoor
    }
    if (selected < 0 && ray.intersectPlane(this.floor, hit)) {
      if (Math.abs(hit.length() - 17.2) < 0.54 && Math.abs(hit.x) > 2.56) return overlook
      if (hit.z <= -handoff && Math.abs(hit.x) < 1.32 && hit.z >= -opening) return 1
    }
    return selected
  }
  private select() {
    const door = this.aim()
    if (door === overlook) return this.contemplate()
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
      if (index >= 0 && index < doors.length) this.tone(index)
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
    if (this.foot.z <= -handoff) {
      this.cancel()
      this.events.visit(1)
      return
    }
    for (let i = 1; i < this.targets.length; i++) {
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
    const seconds = this.rotunda.time.value + (still ? 0 : dt)
    this.sky.setMode(this.light ? 'light' : 'dark', still)
    this.sky.setTime(seconds)
    this.rotunda.setTime(seconds)
    this.rotunda.setLight(this.sky.uniforms.voidLight.value)
    if (!this.live && !still) {
      this.parallax.lerp(this.pointer.x > 1 ? new T.Vector2() : this.pointer, 1 - Math.exp(-dt * 3.4))
    } else if (still) this.parallax.set(0, 0)
    const aspect = w / h,
      portrait = aspect < 0.92
    const heroFov = portrait
      ? clamp(135 - aspect * 20, 120, 127)
      : clamp(104 + (1.6 - aspect) * 6, 101, 109)
    const heroPitch = (portrait ? 0.63 : 0.543) + this.parallax.y * 0.009
    const heroYaw = -this.parallax.x * 0.009
    const hero = new V(
      this.parallax.x * 0.17 + (portrait ? 0.66 : 0),
      portrait ? 1.92 : 2.2,
      portrait ? 29.4 : 25.2,
    )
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
      if (this.gaze) {
        const { start, bearing, elevation } = this.gaze
        const t = still ? 1 : smoothstep(now - start, 0, 1800)
        this.gazeOffset.set(bearing * t, elevation * t)
      } else this.gazeOffset.multiplyScalar(still ? 0 : Math.exp(-dt * 10))
      camera.position.copy(this.foot)
      if (from) camera.position.lerpVectors(from.position, this.foot, ease)
      camera.position.y = lerp(from?.position.y ?? 2.2, 1.72, ease) + this.lift
      camera.rotation.set(
        lerp(from?.pitch ?? heroPitch, 0.065, ease) + this.pitch + this.gazeOffset.y,
        lerp(from?.yaw ?? heroYaw, 0, ease) + this.yaw + this.gazeOffset.x,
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
      camera.position.lerp(new V(0, 1.69, -handoff), flight)
    }
    if (ease === 1) this.transition = undefined
    camera.fov = lerp(lerp(heroFov, portrait ? 88 : 76, this.mix), 62, flight)
    const shift = (portrait ? 0 : 0.07) * (1 - this.mix) * (1 - flight)
    camera.setViewOffset(w, h, -shift * w, 0, w, h)
    camera.updateMatrixWorld()
    if (this.live) {
      const hit = this.aim()
      const near = this.targets.findIndex(
        ({ center, plane }) =>
          center.distanceTo(this.foot) < 4.1 &&
          plane.distanceToPoint(this.foot) < 0 &&
          -sin(this.yaw) * plane.normal.x - cos(this.yaw) * plane.normal.z > 0.2,
      )
      this.setPrompt(this.gaze ? -1 : hit >= 0 ? hit : near === 0 ? 1 : near)
      this.canvas.style.cursor = hit >= 0 ? 'pointer' : this.drag ? 'grabbing' : 'grab'
    }
    const warmth = this.rotunda.warmth.value
    this.targets.forEach(({ center }, i) => {
      const distance = center.distanceTo(this.foot)
      const approach = this.live ? 1 - smoothstep(distance, 1.6, 6.5) : 0
      const selected = this.live ? this.focusDoor === i : i === 0 && (this.heroHover || flight > 0)
      warmth[i] = lerp(
        warmth[i],
        Math.max(approach, Number(selected)),
        still ? 1 : 1 - Math.exp(-dt * 8),
      )
    })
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
