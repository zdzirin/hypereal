import * as T from 'three'
import { isSeries } from '../../shared/museum'
import type { Subject } from './chamber'
import type { SkyMode } from './voidSky'
import { atriumHit, atriumStep, hero, landing, local, pathTo, portals } from './atrium'
import { World } from './world'
import { HUB, OPPOSITE, type Gate, type Tour } from './labyrinth'
import { placeSound, ringWork } from '../sound'
import { postcard } from './postcard'
import {
  APOTHEM,
  EYE,
  avoidBench,
  HUB_RADIUS,
  CAUSEWAY,
  span,
  onAxis,
  THRESHOLD,
  axisOf,
  arrival,
  bridgeView,
  lateral,
  limitStep,
  gatePoint,
  along,
  depth,
  nearest,
  heading,
  bridgeAt,
  sightline,
  direction,
  mount,
  origin,
  smooth,
  wrap,
  type Pose,
} from './plan'

export type Guide = {
  composing: () => boolean
  ready: () => void
  lost: () => void
  focus: (index: number | null) => void
  inspect: (index: number) => void
  gate: (step: Gate) => void
  hover: (target: Subject | null) => void
  orient: (yaw: number, facing?: Gate) => void
  mouseMode: (active: boolean) => void
  prompt: (index: number) => void
  moved: () => void
  vista: (active: boolean) => void
}

type Flight = {
  start?: number
  duration: number
  from: Pose
  to: Pose
  after?: () => void
  curve?: (t: number) => Pose
  ease?: (t: number) => number
}
type Pointer = {
  id: number
  x: number
  y: number
  yaw: number
  pitch: number
  moved: boolean
  lastX: number
  lastY: number
  lastTime: number
  vx: number
  vy: number
}

export class Visitor {
  private camera = new T.PerspectiveCamera(55, 1, 0.052, 320)
  private renderer: T.WebGLRenderer
  private observer: ResizeObserver
  private ray = new T.Raycaster()
  private pointer?: Pointer
  private flight?: Flight
  private pose: Pose = origin(false)
  private keys = new Set<string>()
  private sprinting = false
  private moveSpeed = 0
  private jumpY = 0
  private jumpVy = 0
  private clock = 0
  private frame = 0
  private timer = 0
  private active = true
  private paused = false
  private pausedAt = 0
  private current: number | null = null
  private lastWorkClick?: { work: number; at: number }
  private target = -1
  private reduced = window.matchMedia('(prefers-reduced-motion: reduce)')
  private ready = false
  private exiting = false
  private skyMode: SkyMode = 'dark'
  private room: World
  private crossing?: Gate
  private canvas: HTMLCanvasElement
  private tour: Tour
  private guide: Guide
  private listeners = new AbortController()
  private locked = false
  private lockPending = false
  private lockRequestId = 0
  private skipFirstMove = false
  private programmaticUnlock = false
  private escapeGuard = false
  private escapeHeld = false
  private resumeMousePending = false
  private resumingLock = false
  stick = { x: 0, y: 0 }

  private entering = false
  private title = false
  private heroMix = 0
  private balcony?: { ground: Pose; side: Gate; progress: number; rising: boolean; after?: () => void }
  private parallax = new T.Vector2()
  private aim = new T.Vector2()
  private highlighted = -1
  private get inHub() {
    return this.tour.exhibit === HUB
  }
  private get minPitch() {
    return this.inHub ? -Math.PI / 2 : -1.12
  }
  private get ownsLock() {
    return document.pointerLockElement === this.canvas
  }

  constructor(canvas: HTMLCanvasElement, tour: Tour, guide: Guide, title = false) {
    this.canvas = canvas
    this.tour = tour
    this.guide = guide
    const context = canvas.getContext('webgl2', {
      alpha: false,
      antialias: true,
      stencil: true,
      powerPreference: 'high-performance',
    })
    if (!context) throw new Error('WebGL 2 is unavailable')
    this.renderer = new T.WebGLRenderer({ canvas, context, stencil: true })
    this.room = this.makeRoom()
    this.title = title
    this.heroMix = Number(title)
    this.pose = this.inHub
      ? landing()
      : origin(canvas.clientWidth < canvas.clientHeight, this.room.archetype)
    this.resize()
    this.observer = new ResizeObserver(this.resize)
    this.observer.observe(canvas)
    const opts = { signal: this.listeners.signal }
    canvas.addEventListener('pointerdown', this.onPress, opts)
    canvas.addEventListener('pointermove', this.onDrag, opts)
    canvas.addEventListener('pointerup', this.onRelease, opts)
    canvas.addEventListener('pointercancel', this.onCancel, opts)
    canvas.addEventListener('pointerleave', this.clearHover, opts)
    canvas.addEventListener('contextmenu', (e) => e.preventDefault(), opts)
    canvas.addEventListener('wheel', this.onWheel, { ...opts, passive: false })
    canvas.addEventListener('webglcontextlost', this.onContextLost, opts)
    window.addEventListener(
      'pointermove',
      (e) => {
        if (!this.title || this.reduced.matches || this.paused) return
        this.aim.set((2 * e.clientX) / window.innerWidth - 1, 1 - (2 * e.clientY) / window.innerHeight)
        this.request()
      },
      opts,
    )
    window.addEventListener('keydown', this.onKeyDown, opts)
    window.addEventListener('keyup', this.onKeyUp, opts)
    window.addEventListener('blur', this.onBlur, opts)
    document.addEventListener('visibilitychange', this.onVisibilityChange, opts)
    document.addEventListener('pointerlockchange', this.onLockChange, opts)
    document.addEventListener('pointerlockerror', this.onLockError, opts)
    document.addEventListener('mousemove', this.onMouseLook, opts)
  }

  private makeRoom() {
    const room = new World(this.tour, this.request, this.renderer)
    room.setSkyMode(this.skyMode, true)
    void room.ready.then(() => {
      if (!this.active || room !== this.room) return
      this.ready = true
      this.guide.ready()
      this.request()
    })
    return room
  }

  setSkyMode(mode: SkyMode, immediate = false) {
    this.skyMode = mode
    this.room.setSkyMode(mode, immediate || this.reduced.matches)
    this.request()
  }

  setTitle(title: boolean) {
    if (this.title === title) return
    this.leaveVista()
    this.title = title
    this.entering = false
    this.flight = undefined
    this.exiting = false
    this.stop()
    this.highlighted = -1
    if (title) this.setMouseMode(false)
    else {
      this.pose = landing()
      ringWork('atrium', 5)
    }
    if (this.reduced.matches) this.heroMix = Number(title)
    this.request()
  }

  highlightEntrance(value: boolean) {
    this.highlighted = value ? 0 : -1
    this.request()
  }

  enter() {
    this.setTitle(false)
    this.entering = true
    this.exiting = true
    this.glide(
      { ...gatePoint(-2, span(this.tour, -2).middle), yaw: heading(-2), pitch: 0.03 },
      1850,
      () => this.cross(-2),
      (p) => p * p * (2.7 - 1.7 * p),
    )
  }

  private leaveVista() {
    if (!this.balcony) return
    this.pose = this.balcony.ground
    this.balcony = undefined
    this.guide.vista(false)
  }

  vista() {
    if (!this.inHub || this.title || this.crossing || this.exiting) return
    if (this.balcony) {
      this.balcony.rising = !this.balcony.rising
      this.balcony.after = undefined
    } else {
      this.interrupt()
      this.clearHover()
      const side = nearest(direction(this.pose.yaw))
      this.balcony = { ground: this.pose, side, progress: 0, rising: true }
      this.pose = { ...this.pose, yaw: heading(side), pitch: -0.325 }
      this.guide.vista(true)
    }
    this.stop()
    this.request()
  }

  descend(after?: () => void) {
    if (!this.balcony) return false
    this.balcony.rising = false
    this.balcony.after = after
    this.stop()
    this.request()
    return true
  }

  contemplate() {
    if (this.descend(() => this.contemplate())) return
    if (!this.inHub || this.title) return
    this.interrupt()
    this.stop()
    const { x, z } = this.pose
    const distance = Math.hypot(x, z)
    this.glide(
      {
        ...this.pose,
        yaw: distance < 0.1 ? this.pose.yaw : Math.atan2(-x, z),
        pitch: Math.atan2(58 - 1.72, distance) - 0.065,
      },
      1500,
    )
  }

  replace(tour: Tour) {
    const changed = tour.exhibit.id !== this.tour.exhibit.id || tour.center.key !== this.tour.center.key
    const old = this.tour
    this.tour = tour
    if (!changed) {
      this.room.connect(tour)
      this.guide.focus(this.current)
      // A new catalogue can alter the plan while a visitor is inside. Don't
      // leave the camera standing in the water if a passage moved at midnight.
      if (!this.inHub && old.center.gates.join() !== tour.center.gates.join()) {
        this.interrupt()
        const gate = bridgeAt(this.pose)
        if (this.current !== null) this.pose = this.framed(this.current)
        else if (gate && !tour.center.gates.includes(gate))
          this.pose = origin(this.camera.aspect < 1, this.room.archetype)
      }
      this.request()
      return
    }
    this.leaveVista()
    this.flight = undefined
    this.clearHover()
    this.select(null)
    this.highlighted = -1
    this.title = false
    this.entering = false
    this.heroMix = 0
    this.lastWorkClick = undefined
    const side = this.crossing
    const crossing = side && old.neighbours[side]?.id === tour.exhibit.id
    this.crossing = undefined
    this.room.connect(tour)
    if (crossing) {
      const shift = gatePoint(side, span(old, side).length)
      this.pose.x -= shift.x
      this.pose.z -= shift.z
      if (this.exiting) {
        this.exiting = false
        if (this.inHub)
          this.glide({ ...this.pose, ...gatePoint(side, -22) }, 1500, undefined, (p) => p * (2 - p))
        else this.arrive(side)
      }
    } else {
      this.exiting = false
      this.stop()
      this.pose = this.inHub ? landing() : origin(this.camera.aspect < 1, this.room.archetype)
    }
    this.request()
  }

  private resize = () => {
    const w = this.canvas.clientWidth
    const h = this.canvas.clientHeight
    if (!w || !h) return
    this.camera.aspect = w / h
    this.galleryFov = T.MathUtils.clamp(
      (2 * Math.atan(1.045 / this.camera.aspect) * 180) / Math.PI,
      47,
      76,
    )
    this.syncCamera()
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2, Math.sqrt(5_500_000 / (w * h))))
    this.renderer.setSize(w, h, false)
    if (this.current !== null) {
      this.flight = undefined
      this.pose = this.framed(this.current)
    }
    this.request()
  }

  private framed(index: number): Pose {
    const { width, height, angle, offset, center } = mount(
      index,
      this.tour.exhibit.works[index].ratio,
      this.tour.center.gates,
      this.room.archetype,
    )
    const tan = Math.tan((this.interiorFov * Math.PI) / 360)
    const fraction = this.camera.aspect < 1 ? 0.875 : 0.76
    // Leave room beneath large portrait works for two lines of caption.
    const vertical =
      this.camera.aspect < 1 ? T.MathUtils.clamp(1 - 344 / this.canvas.clientHeight, 0.41, 0.55) : 0.6
    const length =
      Math.max(width / (tan * this.camera.aspect * fraction), height / (tan * vertical)) * 0.5
    const dist = T.MathUtils.clamp(
      length + 0.17,
      this.room.archetype === 'nave' ? 2.4 : 0,
      APOTHEM * 1.6,
    )
    const n = direction(angle)
    return {
      x: n.x * (APOTHEM - dist) - n.z * offset,
      z: n.z * (APOTHEM - dist) + n.x * offset,
      yaw: angle,
      pitch: Math.atan2(center - EYE, dist - 0.14),
    }
  }

  private request = () => {
    if (this.active && !this.frame && !this.paused) this.frame = requestAnimationFrame(this.draw)
  }

  private galleryFov = 55
  private get interiorFov() {
    const style = this.room.archetype
    if (!style || style === 'chamber' || this.camera.aspect < 1) return this.galleryFov
    return Math.min(84, this.galleryFov + (style === 'enfilade' ? 10 : 18))
  }

  private syncCamera() {
    const camera = this.camera
    const pose = this.pose
    const hubGate = this.tour.center.hubGate
    // Use physical distance to the plaza on BOTH sides of the rebase.
    const d = this.inHub
      ? depth(pose)
      : hubGate
        ? span(this.tour, hubGate).length - along(hubGate, pose)
        : Infinity
    const k = smooth((d - HUB_RADIUS) / CAUSEWAY)
    const mix = smooth(this.heroMix)
    const h = hero(camera.aspect, this.parallax)
    const { lerp } = T.MathUtils
    camera.position.set(
      lerp(pose.x, h.x, mix),
      lerp(lerp(1.72, EYE, k) + this.jumpY, h.height, mix),
      lerp(pose.z, h.z, mix),
    )
    camera.rotation.set(
      lerp(pose.pitch, h.pitch, mix),
      -pose.yaw - wrap(h.yaw - pose.yaw) * mix,
      0,
      'YXZ',
    )
    // Keep the water visible between the nearer piers and blades. Match
    // both endpoint lenses and their derivatives across the bridge rebase.
    // Broaden the view under the tall ceilings. Match the original bridge
    // lens before the shared passage so adjacent rooms rebase identically.
    const roomLens = lerp(
      this.interiorFov,
      this.galleryFov,
      T.MathUtils.smoothstep(depth(pose), 5.55, APOTHEM),
    )
    const lens = lerp(camera.aspect < 0.92 ? 88 : 76, roomLens, k)
    const spanLens = camera.aspect < 0.92 ? lens : Math.min(lens, 58)
    camera.fov = lerp(lerp(lens, spanLens, Math.sin(Math.PI * k) ** 2), h.fov, mix)
    if (this.balcony) {
      const { ground, side, progress: p } = this.balcony
      // Rise inside the drum, then clear the inner balustrade horizontally.
      const t = smooth(p)
      const outward = smooth((p - 0.68) / 0.32)
      const dest = gatePoint(side, lerp(22.8, 29.17, outward), 0.84 * outward)
      const travel = smooth(p / 0.76)
      camera.position.set(
        lerp(ground.x, dest.x, travel),
        1.72 + 24.25 * smooth(p / 0.83),
        lerp(ground.z, dest.z, travel),
      )
      camera.rotation.set(
        lerp(ground.pitch, pose.pitch, t),
        -ground.yaw - wrap(pose.yaw - ground.yaw) * t,
        0,
        'YXZ',
      )
      camera.fov = lerp(camera.fov, camera.aspect < 0.92 ? 93 : 67, t)
    }
    if (mix) {
      const w = this.canvas.clientWidth,
        hgt = this.canvas.clientHeight
      camera.setViewOffset(w, hgt, -h.shift * w * mix, 0, w, hgt)
    } else if (camera.view?.enabled) camera.clearViewOffset()
    else camera.updateProjectionMatrix()
    camera.updateMatrixWorld()
  }

  private draw = (now: number) => {
    this.frame = 0
    clearTimeout(this.timer)
    if (!this.active || this.paused) return
    const elapsed = now - this.clock
    const dt = Math.min(0.05, elapsed * 0.001)
    this.clock = now
    if (this.title) this.parallax.lerp(this.aim, 1 - Math.exp(-dt * 3.4))
    if (this.heroMix !== Number(this.title)) {
      this.heroMix = T.MathUtils.clamp(this.heroMix + (this.title ? dt : -dt) / 0.75, 0, 1)
      this.request()
    }
    if (this.balcony) {
      const b = this.balcony
      const step = this.reduced.matches ? 1 : dt / 2.35
      b.progress = T.MathUtils.clamp(b.progress + (b.rising ? step : -step), 0, 1)
      if (!b.rising && b.progress === 0) {
        this.leaveVista()
        b.after?.()
      } else if (b.progress < 1) this.request()
    }
    if (this.inHub) {
      const warmth = this.room.atrium.warmth.value
      portals.forEach((gate, i) => {
        const door = gatePoint(gate, 26.1)
        const near =
          1 - T.MathUtils.smoothstep(Math.hypot(this.pose.x - door.x, this.pose.z - door.z), 1.6, 6.5)
        warmth[i] = T.MathUtils.lerp(
          warmth[i],
          Math.max(Number(i === this.highlighted), this.title ? 0 : near),
          this.reduced.matches ? 1 : 1 - Math.exp(-8 * dt),
        )
      })
    }
    if (this.flight) {
      // Match the walking time step on a bridge. A long frame while furnishing
      // the next room must not skip a section of the pose-driven sky wave.
      if (
        this.flight.start !== undefined &&
        elapsed > 50 &&
        depth(this.pose) > (this.inHub ? HUB_RADIUS : THRESHOLD)
      )
        this.flight.start += elapsed - 50
      this.flight.start ??= now
      const { start, duration, from, to, after, curve, ease } = this.flight
      const p = duration ? Math.max(0, Math.min(1, (now - start) / duration)) : 1
      const k = ease ? ease(p) : smooth(p)
      this.pose = curve
        ? curve(p)
        : {
            x: T.MathUtils.lerp(from.x, to.x, k),
            z: T.MathUtils.lerp(from.z, to.z, k),
            yaw: from.yaw + wrap(to.yaw - from.yaw) * k,
            pitch: T.MathUtils.lerp(from.pitch, to.pitch, k),
          }
      if (p >= 1) {
        this.flight = undefined
        after?.()
      } else this.request()
    } else if (this.keys.size || this.stick.x || this.stick.y) {
      const axis = (a: string, b: string) => Number(this.keys.has(a)) - Number(this.keys.has(b))
      const dx = axis('d', 'a') + this.stick.x,
        dy = axis('w', 's') - this.stick.y
      this.pose.yaw += axis('arrowright', 'arrowleft') * dt * 1.35
      const pitchAxis = axis('arrowup', 'arrowdown')
      if (pitchAxis) {
        this.pose.pitch = T.MathUtils.clamp(
          this.pose.pitch + pitchAxis * dt * 0.87,
          this.inHub || this.locked ? this.minPitch : -1,
          this.locked ? 1.22 : 1,
        )
      }
      const magnitude = Math.hypot(dx, dy)
      if (magnitude > 0.001) {
        const targetSpeed = this.sprinting ? 9.2 : 5.2
        const initialSpeed = this.sprinting ? 2.8 : 2.4
        if (this.moveSpeed < initialSpeed) this.moveSpeed = initialSpeed
        const rate = this.moveSpeed < targetSpeed ? (this.sprinting ? 5.2 : 6.8) : 11
        this.moveSpeed += (targetSpeed - this.moveSpeed) * (1 - Math.exp(-dt * rate))
        const step = (dt * this.moveSpeed) / Math.max(1, magnitude)
        this.walk(dx * step, dy * step)
      } else {
        this.moveSpeed = 0
      }
      this.request()
    } else {
      this.moveSpeed = 0
    }
    if (this.jumpY > 0 || this.jumpVy !== 0) {
      this.jumpY += this.jumpVy * dt
      this.jumpVy -= 13.5 * dt
      if (this.jumpY <= 0) {
        this.jumpY = 0
        this.jumpVy = 0
      } else {
        this.request()
      }
    }
    this.syncCamera()
    if (this.ready) {
      const facing =
        !this.inHub && !this.flight && !this.crossing && !this.exiting && this.current === null
          ? sightline(
              this.pose,
              { ...direction(this.pose.yaw), y: Math.tan(this.pose.pitch) },
              this.tour.center.gates,
              1.61,
              this.tour.center.hubGate,
            )
          : undefined
      this.guide.orient(this.pose.yaw, facing)
      placeSound(
        this.title ? '' : this.tour.exhibit.id,
        this.inHub ? smooth((depth(this.pose) - 24) / 6) : smooth((depth(this.pose) - 5) / 5.7),
      )
      this.room.setTime(this.reduced.matches ? 0 : now * 0.001)
      this.room.setPose(this.pose, this.tour, this.camera)
      if (this.room.skyTransitioning) {
        if (this.reduced.matches) this.room.setSkyMode(this.skyMode, true)
        else this.request()
      }
      this.room.render(this.renderer, this.camera, this.pose)
      if (this.locked && this.ownsLock) {
        if (!this.flight && !this.crossing && !this.exiting && !this.guide.composing()) {
          this.updateHover(this.pickCenter()?.subject ?? null)
        } else {
          this.clearHover()
        }
      }
      // Keep animating water and outdoor installations whenever the tab is
      // visible (including when looking through doorways from indoors).
      if (!this.frame && !this.reduced.matches && !document.hidden) {
        const outlook = this.tour.outlook
        const viewing =
          depth(this.pose) > APOTHEM &&
          outlook &&
          along(outlook.side, this.pose) > 10 &&
          Math.abs(
            wrap(this.pose.yaw - bridgeView(outlook.side, 1, outlook.view, this.camera.aspect).yaw),
          ) < 1.32
        this.timer = window.setTimeout(this.request, viewing ? 22 : 33)
      }
    }
  }

  private walk(strafe: number, advance: number) {
    if (this.exiting || this.balcony) return
    const f = direction(this.pose.yaw)
    const to = {
      x: this.pose.x + advance * f.x - strafe * f.z,
      z: this.pose.z + advance * f.z + strafe * f.x,
    }
    const next = this.inHub
      ? atriumStep(this.pose, to)
      : limitStep(this.pose, to, this.tour.center.gates)
    if (this.crossing) return
    if (this.room.archetype === 'nave') avoidBench(next)
    Object.assign(this.pose, next)
    const gate = nearest(this.pose)
    if (depth(this.pose) > span(this.tour, gate).middle) this.cross(gate)
  }

  private cross(side: Gate) {
    this.crossing = side
    this.guide.gate(side)
  }

  private select(index: number | null) {
    if (index === this.current) return
    this.current = index
    if (index !== null) ringWork(this.tour.exhibit.id, index)
    this.guide.focus(index)
  }
  private glide(to: Pose, duration: number, after?: () => void, ease?: (t: number) => number) {
    this.flight = {
      duration: this.reduced.matches ? 0 : duration,
      from: { ...this.pose },
      to,
      after,
      ease,
    }
    this.clearHover()
    this.request()
  }
  private arrive(side: Gate) {
    const series = isSeries(this.tour.exhibit) || !!this.tour.center.hubGate
    const curve = arrival(
      this.camera.aspect < 1,
      side,
      false,
      series,
      span(this.tour, OPPOSITE[side]).middle,
      this.room.archetype,
    )
    const angle = Math.abs(wrap(curve(1).yaw - curve(0).yaw))
    this.exiting = false
    this.pose = curve(0)
    this.flight = {
      duration: this.reduced.matches ? 0 : Math.max(1920, 1230 + angle * 683),
      from: this.pose,
      to: curve(1),
      curve,
    }
    this.request()
  }
  private interrupt() {
    this.flight = undefined
    if (this.inHub && !this.title) this.guide.moved()
    this.exiting = false
  }
  focus(index: number, immediate = false) {
    if (this.crossing) return
    this.interrupt()
    this.stop()
    const target = this.framed(index)
    this.select(index)
    if (immediate) {
      this.pose = target
      this.request()
      return
    }
    this.returnInside(() =>
      this.glide(target, Math.abs(wrap(this.pose.yaw - target.yaw)) > 1.9 ? 1240 : 900),
    )
  }
  home() {
    if (this.crossing) return
    this.interrupt()
    this.stop()
    this.select(null)
    this.returnInside(() => this.glide(origin(this.camera.aspect < 1, this.room.archetype), 800))
  }
  private returnInside(after: () => void) {
    const gate = bridgeAt(this.pose)
    if (!gate) {
      after()
      return
    }
    this.glide(
      { ...this.pose, ...gatePoint(gate, THRESHOLD - 0.2), yaw: heading(OPPOSITE[gate]) },
      850,
      after,
    )
  }
  async overlook(immediate = false) {
    if (this.crossing || !this.tour.outlook) return
    this.interrupt()
    this.stop()
    this.select(null)
    this.clearHover()
    const { side, view: viewpoint } = this.tour.outlook
    const view = (t: number) =>
      bridgeView(side, t, viewpoint, this.camera.aspect, span(this.tour, side).middle)
    const to = view(1)
    if (immediate || this.reduced.matches) {
      this.pose = to
      this.request()
    } else if (along(side, this.pose) > THRESHOLD) {
      this.glide(to, 1300)
    } else
      this.returnInside(() => {
        const from = view(0)
        this.glide(from, 970, () => {
          this.flight = { duration: 2130, from, to, curve: view }
          this.request()
        })
      })
    // Keep the approach responsive while the sculpture finishes loading.
    await this.room.outlookReady
    this.request()
  }
  exit(side: Gate) {
    if (this.descend(() => this.exit(side))) return
    if (this.exiting || this.crossing || !this.tour.center.gates.includes(side)) return
    this.stop()
    this.exiting = true
    this.select(null)
    const yaw = heading(side)
    const step = (u: number, duration: number, then: () => void, ease?: (t: number) => number) => {
      this.glide({ yaw, pitch: 0.03, ...gatePoint(side, u) }, duration, then, ease)
    }
    const { middle } = span(this.tour, side)
    const cross = () =>
      step(
        middle,
        Math.max(340, 125 * (middle - along(side, this.pose))),
        () => this.cross(side),
        (p) => p * p * (2 - p),
      )
    if (this.inHub) {
      if (
        along(side, this.pose) > 25 &&
        Math.hypot(this.pose.x, this.pose.z) - along(side, this.pose) < 0.025
      )
        cross()
      else this.routeTo(local(gatePoint(side, 25.32)), cross, yaw)
      return
    }
    if (along(side, this.pose) > THRESHOLD) {
      if (Math.abs(wrap(yaw - this.pose.yaw)) > 0.92)
        this.glide({ ...this.pose, yaw, pitch: 0.03 }, 930, cross)
      else cross()
    } else this.returnInside(() => step(APOTHEM - 0.46, 920, cross))
  }
  private routeTo(end: T.Vector3, after?: () => void, yaw = this.pose.yaw) {
    const route = pathTo(local(this.pose), end)
    const next = () => {
      const node = route.shift()
      if (!node) {
        after?.()
        return
      }
      const { x, z } = onAxis(node.x, node.z)
      this.glide(
        { ...this.pose, x, z, yaw, pitch: after ? 0.03 : this.pose.pitch },
        Math.max(250, Math.hypot(x - this.pose.x, z - this.pose.z) * 105),
        next,
      )
    }
    if (route.length) next()
    else this.exiting = false
  }

  setPaused(paused: boolean) {
    if (this.paused === paused) return
    this.paused = paused
    if (paused) {
      this.pausedAt = performance.now()
      cancelAnimationFrame(this.frame)
      clearTimeout(this.timer)
      this.frame = 0
      this.resumingLock = false
      this.releaseLock(true)
      this.stop()
    } else {
      this.resumingLock = false
      if (this.flight?.start !== undefined) {
        const duration = performance.now() - this.pausedAt
        this.flight.start += duration
        this.clock += duration
      }
      this.request()
    }
  }
  suspendMouseForViewer() {
    if (this.locked || this.ownsLock || this.lockPending) this.resumeMousePending = true
    this.resumingLock = false
    this.releaseLock(true)
  }
  resumeMouseMode() {
    if (
      !this.resumeMousePending ||
      !this.active ||
      !this.ready ||
      this.crossing ||
      this.guide.composing()
    )
      return
    if (
      this.locked ||
      this.lockPending ||
      typeof this.canvas.requestPointerLock !== 'function' ||
      typeof document.exitPointerLock !== 'function'
    )
      return
    const requestId = ++this.lockRequestId
    this.lockPending = true
    this.resumingLock = true
    this.programmaticUnlock = false
    try {
      const result = this.canvas.requestPointerLock()
      void Promise.resolve(result).catch(() => this.handleLockError(requestId))
    } catch {
      this.handleLockError(requestId)
    }
  }
  setMouseMode(enabled: boolean) {
    if (enabled) {
      if (
        !this.active ||
        this.paused ||
        !this.ready ||
        this.crossing ||
        this.guide.composing() ||
        this.locked ||
        this.lockPending ||
        typeof this.canvas.requestPointerLock !== 'function' ||
        typeof document.exitPointerLock !== 'function'
      )
        return
      const requestId = ++this.lockRequestId
      this.lockPending = true
      this.programmaticUnlock = false
      try {
        const result = this.canvas.requestPointerLock()
        void Promise.resolve(result).catch(() => this.handleLockError(requestId))
      } catch {
        this.handleLockError(requestId)
      }
      return
    }
    this.resumeMousePending = false
    this.resumingLock = false
    this.releaseLock(true)
  }
  consumeMouseEscape() {
    if (this.resumeMousePending) {
      this.resumeMousePending = false
      this.resumingLock = false
    }
    if (this.locked || this.lockPending) {
      this.escapeGuard = false
      this.escapeHeld = true
      this.releaseLock(false)
      return true
    }
    if (this.escapeHeld) return true
    if (this.escapeGuard) {
      this.escapeGuard = false
      this.escapeHeld = true
      return true
    }
    return false
  }
  private releaseLock(clearEscapeState: boolean) {
    this.lockPending = false
    this.lockRequestId++
    if (clearEscapeState) {
      this.escapeGuard = false
      this.escapeHeld = false
    }
    if (this.ownsLock && typeof document.exitPointerLock === 'function') {
      this.programmaticUnlock = true
      try {
        document.exitPointerLock()
      } catch {
        this.programmaticUnlock = false
      }
      return
    }
    if (this.locked) {
      this.locked = false
      this.skipFirstMove = false
      this.keys.clear()
      this.pointer = undefined
      this.clearHover()
      this.guide.mouseMode(false)
      this.request()
    }
  }
  private handleLockError(requestId?: number) {
    if (requestId !== undefined && requestId !== this.lockRequestId) return
    if (!this.lockPending) return
    this.lockPending = false
    this.resumingLock = false
    this.programmaticUnlock = false
  }
  private onLockError = () => {
    this.handleLockError()
  }
  private onLockChange = () => {
    if (this.ownsLock) {
      if (
        !this.active ||
        (this.paused && !this.resumingLock) ||
        !this.ready ||
        this.guide.composing() ||
        (!this.lockPending && !this.locked)
      ) {
        this.releaseLock(true)
        return
      }
      if (this.locked) return
      this.lockPending = false
      this.resumingLock = false
      this.resumeMousePending = false
      this.locked = true
      this.skipFirstMove = true
      this.programmaticUnlock = false
      this.escapeGuard = true
      this.escapeHeld = false
      this.interrupt()
      this.pointer = undefined
      this.clearHover()
      this.select(null)
      this.canvas.focus({ preventScroll: true })
      this.guide.mouseMode(true)
      this.request()
      return
    }
    const wasLocked = this.locked
    const wasProgrammatic = this.programmaticUnlock
    this.programmaticUnlock = false
    this.lockPending = false
    if (!wasLocked) return
    this.locked = false
    this.skipFirstMove = false
    if (wasProgrammatic) {
      this.escapeGuard = false
    } else if (!this.escapeHeld) {
      this.escapeGuard = true
    }
    this.keys.clear()
    this.pointer = undefined
    this.clearHover()
    this.guide.mouseMode(false)
    this.request()
  }
  private onMouseLook = (e: MouseEvent) => {
    if (
      !this.locked ||
      !this.ownsLock ||
      this.paused ||
      !this.ready ||
      this.crossing ||
      this.guide.composing()
    )
      return
    if (this.skipFirstMove) {
      this.skipFirstMove = false
      return
    }
    const { movementX: x, movementY: y } = e
    if (!Number.isFinite(x) || !Number.isFinite(y)) return
    if ((!x && !y) || Math.abs(x) > 300 || Math.abs(y) > 300) return
    const dx = T.MathUtils.clamp(x, -80, 80)
    const dy = T.MathUtils.clamp(y, -80, 80)
    const speed = 0.0022
    this.interrupt()
    this.select(null)
    this.pose.yaw += dx * speed
    this.pose.pitch = T.MathUtils.clamp(this.pose.pitch - dy * speed, this.minPitch, 1.22)
    this.request()
  }
  private onBlur = () => {
    this.setMouseMode(false)
    this.stop()
  }
  private onVisibilityChange = () => {
    if (document.hidden) {
      this.setMouseMode(false)
      this.stop()
    } else {
      this.request()
    }
  }
  private onContextLost = () => {
    this.setMouseMode(false)
    this.setPaused(true)
    this.guide.lost()
  }
  steer(x: number, y: number) {
    if ((x || y) && (this.title || this.entering || this.paused || this.crossing)) return
    this.stick = { x, y }
    if (x || y) {
      this.interrupt()
      this.select(null)
      this.request()
    }
  }

  get viewpoint() {
    const vertical = (this.camera.fov * Math.PI) / 180
    const field = 2 * Math.atan(Math.tan(vertical / 2) * this.camera.aspect)
    return { ...this.pose, field }
  }

  async photograph() {
    // A WebGL canvas may be cleared by the compositor after any frame.
    // Expose a fresh frame synchronously, without asking the renderer to
    // preserve every drawing buffer during a normal visit.
    const room = this.room
    const tour = this.tour
    await Promise.all([room.ready, room.outlookReady, document.fonts.ready])
    if (!this.active || room !== this.room || tour !== this.tour || !this.ready)
      throw new Error('Room changed')
    // An immediate overlook can finish between two animation frames.
    this.syncCamera()
    room.setTime(this.reduced.matches ? 0 : this.clock * 0.001)
    room.setPose(this.pose, tour, this.camera)
    const { id, title } = this.tour.exhibit
    const old = this.renderer.getSize(new T.Vector2())
    const ratio = this.renderer.getPixelRatio()
    const scale = Math.min(2200 / Math.max(old.x, old.y), Math.sqrt(3_200_000 / (old.x * old.y)))
    let paper: HTMLCanvasElement
    try {
      this.renderer.setDrawingBufferSize(old.x, old.y, scale)
      room.render(this.renderer, this.camera, this.pose)
      paper = postcard(this.canvas, this.tour.exhibit)
    } finally {
      this.renderer.setDrawingBufferSize(old.x, old.y, ratio)
      room.render(this.renderer, this.camera, this.pose)
    }
    const blob = await new Promise<Blob | null>((resolve) => paper.toBlob(resolve, 'image/jpeg', 0.96))
    paper.width = paper.height = 0
    if (!blob) throw new Error('No photograph')
    return { blob, id, title }
  }

  private pick(clientX: number, clientY: number) {
    const rect = this.canvas.getBoundingClientRect()
    const mouse = new T.Vector2(
      ((clientX - rect.left) / rect.width) * 2 - 1,
      1 - ((clientY - rect.top) / rect.height) * 2,
    )
    return this.pickAt(mouse)
  }
  private pickCenter() {
    return this.pickAt(new T.Vector2(0, 0))
  }
  private pickAt(ndc: T.Vector2) {
    if (this.balcony) return null
    this.ray.setFromCamera(ndc, this.camera)
    if (this.inHub) {
      const hit = atriumHit(this.ray.ray)
      if (!hit) return null
      if (hit.door !== undefined)
        return { subject: { atrium: hit.door } as Subject, point: this.ray.ray.origin }
      return { subject: { floor: true } as Subject, point: hit.ground }
    }
    if (bridgeAt(this.pose)) {
      const gate = sightline(
        this.pose,
        this.ray.ray.direction,
        this.tour.center.gates,
        undefined,
        this.tour.center.hubGate,
      )
      if (gate) return { subject: { gate } as Subject, point: this.ray.ray.origin }
    }
    const hit = this.ray.intersectObjects(this.room.targets, false)[0]
    if (!hit) return null
    const subject: Subject = hit.object.userData.hit
    if ('wall' in subject) return null
    if (
      'floor' in subject &&
      depth(hit.point) > APOTHEM &&
      (Math.min(Math.abs(axisOf(hit.point)), Math.abs(lateral(hit.point))) > 1.32 ||
        !this.tour.center.gates.includes(nearest(hit.point)))
    )
      return null
    return { subject, point: hit.point }
  }
  private updateHover(item: Subject | null) {
    const target =
      item && 'atrium' in item
        ? item.atrium
        : item && 'work' in item
          ? item.work
          : item && 'gate' in item
            ? item.gate + 9
            : -1
    if (target !== this.target) {
      this.target = target
      if (this.inHub) {
        this.highlighted = target
        this.guide.prompt(target)
        if (target >= 0) ringWork('atrium', target)
        this.request()
      } else this.guide.hover(target === -1 ? null : item)
    }
    return target
  }
  private clearHover = () => {
    if (this.target !== -1) {
      this.updateHover(null)
    }
    if (!this.locked) this.canvas.style.cursor = 'grab'
  }
  private activate(hit: { subject: Subject; point: T.Vector3 } | null) {
    if (!hit) return
    const { subject, point } = hit
    if (this.inHub) {
      this.interrupt()
      this.stop()
      if ('atrium' in subject) {
        if (subject.atrium === portals.length) this.contemplate()
        else this.exit(portals[subject.atrium])
      } else {
        const dest = onAxis(point.x, point.z)
        const side = nearest(dest)
        if (depth(dest) >= span(this.tour, side).middle) this.exit(side)
        else this.routeTo(point)
      }
      return
    }
    if ('work' in subject) {
      const now = performance.now()
      const rapid = this.lastWorkClick?.work === subject.work && now - this.lastWorkClick.at < 480
      if (this.current === subject.work || rapid) {
        this.lastWorkClick = undefined
        this.suspendMouseForViewer()
        this.guide.inspect(subject.work)
      } else {
        this.lastWorkClick = { work: subject.work, at: now }
        this.focus(subject.work)
      }
    } else if ('gate' in subject) {
      this.lastWorkClick = undefined
      this.exit(subject.gate)
    } else {
      this.lastWorkClick = undefined
      this.select(null)
      const gate = bridgeAt(point)
      if (gate && depth(point) >= span(this.tour, gate).middle) {
        this.exit(gate)
        return
      }
      const target = limitStep(this.pose, { x: point.x, z: point.z }, this.tour.center.gates)
      const { x, z } = this.room.archetype === 'nave' ? avoidBench(target) : target
      if (bridgeAt(this.pose) && bridgeAt(this.pose) !== bridgeAt({ x, z })) {
        this.returnInside(() => this.glide({ ...this.pose, x, z }, 750))
        return
      }
      this.glide(
        { ...this.pose, x, z },
        Math.min(1420, 360 + Math.hypot(x - this.pose.x, z - this.pose.z) * 102),
      )
    }
  }
  private onPress = (e: PointerEvent) => {
    if (!this.locked) {
      this.escapeGuard = false
      this.escapeHeld = false
    }
    if (this.title || this.entering || this.paused || e.button !== 0 || this.pointer || this.crossing)
      return
    if (
      !this.locked &&
      this.resumeMousePending &&
      this.ready &&
      !this.exiting &&
      !this.guide.composing()
    ) {
      this.resumeMouseMode()
      return
    }
    if (this.locked && this.ownsLock) {
      if (!this.ready || this.exiting || this.guide.composing()) return
      this.activate(this.pickCenter())
      return
    }
    this.canvas.setPointerCapture(e.pointerId)
    this.canvas.focus({ preventScroll: true })
    this.pointer = {
      id: e.pointerId,
      x: e.clientX,
      y: e.clientY,
      yaw: this.pose.yaw,
      pitch: this.pose.pitch,
      moved: false,
      lastX: e.clientX,
      lastY: e.clientY,
      lastTime: e.timeStamp,
      vx: 0,
      vy: 0,
    }
  }
  private onDrag = (e: PointerEvent) => {
    if (this.title || this.entering || this.paused || this.crossing || !this.ready || this.locked) return
    if (!this.pointer) {
      if (e.pointerType === 'touch' || this.flight || this.guide.composing()) return
      const item = this.pick(e.clientX, e.clientY)?.subject ?? null
      const target = this.updateHover(item)
      this.canvas.style.cursor = target !== -1 ? 'pointer' : item ? 'crosshair' : 'grab'
    } else if (e.pointerId === this.pointer.id) {
      const dx = e.clientX - this.pointer.x
      const dy = e.clientY - this.pointer.y
      if (Math.hypot(dx, dy) < 5 && !this.pointer.moved) return
      this.interrupt()
      this.select(null)
      this.pointer.moved = true
      this.clearHover()
      this.canvas.style.cursor = 'grabbing'
      const speed = T.MathUtils.clamp(
        (this.viewpoint.field / this.canvas.clientWidth) * 1.72,
        0.00155,
        0.0048,
      )
      const point = this.pointer
      const gap = Math.max(6, e.timeStamp - point.lastTime)
      const weight = Math.min(1, gap / 30)
      point.vx = T.MathUtils.lerp(point.vx, ((point.lastX - e.clientX) * speed) / gap, weight)
      point.vy = T.MathUtils.lerp(point.vy, ((e.clientY - point.lastY) * speed) / gap, weight)
      point.lastX = e.clientX
      point.lastY = e.clientY
      point.lastTime = e.timeStamp
      this.pose.yaw = this.pointer.yaw - dx * speed
      this.pose.pitch = T.MathUtils.clamp(this.pointer.pitch + dy * speed, this.minPitch, 1.22)
      this.request()
    }
  }
  private onRelease = (e: PointerEvent) => {
    if (this.locked || !this.pointer || e.pointerId !== this.pointer.id) return
    const { moved, lastTime, vx, vy } = this.pointer
    this.onCancel()
    if (
      moved &&
      e.pointerType === 'touch' &&
      !this.reduced.matches &&
      e.timeStamp - lastTime < 70 &&
      Math.hypot(vx, vy) > 0.0007
    ) {
      const yaw = this.pose.yaw + T.MathUtils.clamp(vx * 64, -0.27, 0.27)
      const pitch = T.MathUtils.clamp(
        this.pose.pitch + T.MathUtils.clamp(vy * 42, -0.13, 0.13),
        this.minPitch,
        1.22,
      )
      this.glide({ ...this.pose, yaw, pitch }, 215, undefined, (t) => 1 - (1 - t) ** 3)
    }
    if (moved || this.exiting || this.paused || this.guide.composing()) return
    this.activate(this.pick(e.clientX, e.clientY))
  }
  private onCancel = () => {
    this.pointer = undefined
    if (!this.locked) this.canvas.style.cursor = 'grab'
  }
  private onKeyDown = (e: KeyboardEvent) => {
    if (!this.locked && e.key !== 'Escape') {
      this.escapeGuard = false
      this.escapeHeld = false
    }
    if (
      this.title ||
      this.entering ||
      this.paused ||
      this.crossing ||
      e.altKey ||
      e.ctrlKey ||
      e.metaKey
    )
      return
    if (this.balcony && !e.key.startsWith('Arrow')) return
    this.sprinting = e.shiftKey
    if (e.key === 'Shift') return
    if (
      (e.code === 'Space' || e.key === ' ') &&
      !e.repeat &&
      this.jumpY === 0 &&
      this.jumpVy === 0 &&
      !this.guide.composing() &&
      (this.locked || document.activeElement === this.canvas || document.activeElement === document.body)
    ) {
      e.preventDefault()
      this.interrupt()
      this.select(null)
      this.jumpVy = 4.3
      this.request()
      return
    }
    const key = e.key.toLowerCase()
    if (!['w', 'a', 's', 'd', 'arrowleft', 'arrowright', 'arrowup', 'arrowdown'].includes(key)) return
    e.preventDefault()
    this.interrupt()
    this.select(null)
    this.keys.add(key)
    this.request()
  }
  private onKeyUp = (e: KeyboardEvent) => {
    if (e.key === 'Escape') {
      this.escapeGuard = false
      this.escapeHeld = false
    }
    this.sprinting = e.shiftKey
    if (e.key === 'Shift') return
    this.keys.delete(e.key.toLowerCase())
  }
  private onWheel = (e: WheelEvent) => {
    if (!this.locked) {
      this.escapeGuard = false
      this.escapeHeld = false
    }
    if (this.title || this.entering || this.paused || this.crossing || e.ctrlKey) return
    e.preventDefault()
    this.interrupt()
    this.select(null)
    this.walk(
      T.MathUtils.clamp(e.deltaX * 0.007, -0.9, 0.9),
      T.MathUtils.clamp(-e.deltaY * 0.007, -0.9, 0.9),
    )
    this.request()
  }
  private stop = () => {
    this.keys.clear()
    this.sprinting = false
    this.moveSpeed = 0
    this.jumpY = 0
    this.jumpVy = 0
    this.stick = { x: 0, y: 0 }
    this.pointer = undefined
  }
  dispose() {
    this.active = false
    this.releaseLock(true)
    placeSound('', 1)
    this.stop()
    this.listeners.abort()
    this.observer.disconnect()
    cancelAnimationFrame(this.frame)
    clearTimeout(this.timer)
    this.room.dispose()
    this.renderer.dispose()
    if (!this.canvas.isConnected) this.renderer.forceContextLoss()
  }
}
