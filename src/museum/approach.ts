import * as T from 'three'
import { Reflector } from 'three/addons/objects/Reflector.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { scarletSilk } from './silk'
import { mirrorWater, monolith, mountainSky, pathStone, thresholdVertex } from './approach-materials'

const TAU = Math.PI * 2
const lerp = T.MathUtils.lerp
const clamp = T.MathUtils.clamp

export class Approach {
  private renderer: T.WebGLRenderer
  private scene = new T.Scene()
  private camera = new T.PerspectiveCamera(48, 1, 0.1, 270)
  private resources = new Set<{ dispose(): void }>()
  private canvas: HTMLCanvasElement
  private observer: ResizeObserver
  private controls = new AbortController()
  private silk = scarletSilk(false)
  private day = { value: 0 }
  private clouds = { value: null as T.Texture | null }
  private skies: T.Texture[] = []
  private water!: Reflector
  private frame = 0
  private timer = 0
  private started = 0
  private last = 0
  private x = 0
  private y = 0
  private dx = 0
  private dy = 0
  private ready = false
  private active = true
  private light = false
  private crossing?: number
  private complete?: () => void
  private present: () => void
  constructor(canvas: HTMLCanvasElement, light: boolean, present: () => void, abort: () => void) {
    this.canvas = canvas
    this.light = light
    this.day.value = Number(light)
    this.present = present
    const context = canvas.getContext('webgl2', {
      alpha: false,
      antialias: true,
      powerPreference: 'low-power',
    })
    if (!context) throw Error('WebGL 2 unavailable')
    this.renderer = new T.WebGLRenderer({ canvas, context })
    this.renderer.setClearColor(0x171618)
    const options = { signal: this.controls.signal }
    canvas.addEventListener('webglcontextlost', abort, options)
    document.addEventListener('visibilitychange', this.schedule, options)
    window.addEventListener('pointermove', this.point, options)
    window.addEventListener('pointerdown', this.point, options)
    window.addEventListener('pointerleave', this.rest, options)
    this.observer = new ResizeObserver(this.resize)
    this.observer.observe(canvas)
    this.resize()
    this.make()
      .then(() => {
        if (!this.active) return
        this.ready = true
        this.schedule()
      })
      .catch(() => {
        if (this.active) abort()
      })
  }
  private own<T extends { dispose(): void }>(object: T) {
    if (!this.active) object.dispose()
    else this.resources.add(object)
    return object
  }
  private async texture(name: string) {
    const sky = name.startsWith('horizon-')
    const suffix = sky ? '.webp?v=4k' : '.webp'
    const texture = this.own(await new T.TextureLoader().loadAsync('/architecture/' + name + suffix))
    if (sky) {
      texture.wrapS = texture.wrapT = T.ClampToEdgeWrapping
      texture.generateMipmaps = false
      texture.minFilter = T.LinearFilter
      texture.magFilter = T.LinearFilter
    } else {
      texture.wrapS = texture.wrapT = T.RepeatWrapping
      texture.anisotropy = 4
    }
    return texture
  }
  setLight(light: boolean) {
    this.light = light
    const index = Number(light)
    if (!this.skies[index]) {
      this.texture('horizon-' + (light ? 'light' : 'dark'))
        .then((value) => {
          if (this.active) this.skies[index] = value
        })
        .catch(() => {})
    }
  }

  private async make() {
    const index = Number(this.light)
    const [sky, stone, slate] = await Promise.all([
      this.texture('horizon-' + (index ? 'light' : 'dark')),
      this.texture('concrete-compact'),
      this.texture('slate-compact'),
    ])
    if (!this.active) return
    this.skies[index] = sky
    this.clouds.value = sky
    const common = { sky: this.clouds, day: this.day, stone: { value: stone }, slate: { value: slate } }
    const material = (fragmentShader: string, uniforms: Record<string, T.IUniform> = {}) =>
      this.own(
        new T.ShaderMaterial({
          vertexShader: thresholdVertex,
          fragmentShader,
          uniforms: { ...common, ...uniforms },
          side: T.DoubleSide,
        }),
      )
    const skyMesh = new T.Mesh(this.own(new T.SphereGeometry(183, 48, 24)), material(mountainSky))
    skyMesh.material.side = T.BackSide
    skyMesh.renderOrder = -1
    this.scene.add(skyMesh)
    const shape = new T.Shape()
    shape.moveTo(-12.24, -1)
    shape.lineTo(12.24, -1)
    shape.lineTo(12.24, 18.55)
    shape.lineTo(-12.24, 18.55)
    shape.closePath()
    const hole = new T.Path()
    hole.absarc(0, 7.4, 7.23, 0, TAU, true)
    shape.holes.push(hole)
    const cast = this.own(
      new T.ExtrudeGeometry(shape, { depth: 2.2, bevelEnabled: false, curveSegments: 128 }),
    )
    const lip = this.own(new T.TorusGeometry(7.235, 0.041, 8, 176))
    const gold = this.own(new T.MeshBasicMaterial({ color: '#bd9265' }))
    for (let i = 0; i < 6; i++) {
      const wall = new T.Mesh(cast, material(monolith, { radius: { value: 7.23 }, index: { value: i } }))
      wall.position.z = -i * 10.25 - 2.2
      for (const edge of [0.04, 2.18]) {
        const rim = new T.Mesh(lip, gold)
        rim.position.set(0, 7.4, edge)
        wall.add(rim)
      }
      this.scene.add(wall)
    }
    const slabs: T.BoxGeometry[] = []
    const width = 4.72
    for (let i = 0; i < 5; i++) {
      const z = 11.6 - i * 0.43
      const height = 0.29 + i * 0.17
      const length = i === 4 ? 72 : i === 0 ? 32 : 0.43
      slabs.push(
        new T.BoxGeometry(width, height, length).translate(
          0,
          height / 2,
          i === 0 ? z - 0.43 + length / 2 : z - length / 2,
        ),
      )
    }
    this.scene.add(new T.Mesh(this.own(mergeGeometries(slabs)), material(pathStone)))
    slabs.forEach((g) => g.dispose())
    const coping = this.own(new T.BoxGeometry(0.14, 0.18, 70))
    const seam = this.own(new T.BoxGeometry(0.033, 0.019, 70))
    const rock = material(pathStone)
    for (const side of [1, -1]) {
      const edge = new T.Mesh(coping, rock)
      edge.position.set((width / 2 - 0.07) * side, 0.961, -25.12)
      const inlay = new T.Mesh(seam, gold)
      inlay.position.set((width / 2 - 0.07) * side, 1.064, -25.12)
      this.scene.add(edge, inlay)
    }

    // The silk in the entrance painting is also the first object to catch
    // the offshore wind. Give it enough clearance to pass through the eye.
    this.own(this.silk.geometry).translate(0, -5.6, 27)
    this.own(this.silk.material)
    this.silk.material.uniforms.day = this.day
    this.silk.scale.setScalar(0.56)
    this.scene.add(this.silk)

    const size = this.canvas.clientWidth < 750 ? 448 : 768
    this.water = this.own(
      new Reflector(this.own(new T.PlaneGeometry(382, 382)), {
        shader: mirrorWater,
        textureWidth: size,
        textureHeight: size,
        clipBias: 0.0008,
        multisample: 0,
      }),
    )
    this.water.rotation.x = -Math.PI / 2
    const u = (this.water.material as T.ShaderMaterial).uniforms
    u.sky = this.clouds
    u.day = this.day
    u.slate = common.slate
    this.scene.add(this.water)
  }
  private resize = () => {
    const { clientWidth: w, clientHeight: h } = this.canvas
    if (!(w * h)) return
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 2, Math.sqrt(2_020_000 / (w * h))))
    this.renderer.setSize(w, h, false)
  }
  private point = (e: PointerEvent) => {
    this.dx = clamp(e.clientX / window.innerWidth - 0.5, -0.5, 0.5) * 2
    this.dy = clamp(e.clientY / window.innerHeight - 0.5, -0.5, 0.5) * 2
  }
  private rest = () => {
    this.dx = this.dy = 0
  }
  reset() {
    this.crossing = undefined
    this.complete = undefined
  }
  enter(done: () => void) {
    if (!this.ready || !this.last || !this.active) return false
    this.crossing = performance.now()
    this.complete = done
    this.schedule()
    return true
  }
  private schedule = () => {
    clearTimeout(this.timer)
    if (!this.active || this.frame || !this.ready || document.hidden) return
    this.frame = requestAnimationFrame(this.render)
  }
  private render = (now: number) => {
    this.frame = 0
    if (!this.active || document.hidden) return
    if (!this.started) this.started = now
    const dt = Math.min(0.09, (now - this.last) * 0.001)
    const first = !this.last
    this.last = now
    const t = (now - this.started) * 0.001
    const scene = this.skies[Number(this.light)]
    if (scene) {
      this.day.value = lerp(this.day.value, Number(this.light), 1 - Math.exp(-dt * 5.2))
      this.clouds.value = scene
    }
    this.x = lerp(this.x, this.dx, 1 - Math.exp(-dt * 2.75))
    this.y = lerp(this.y, this.dy, 1 - Math.exp(-dt * 2.75))
    const { clientWidth: w, clientHeight: h } = this.canvas
    if (!(w * h)) {
      this.timer = window.setTimeout(this.schedule, 150)
      return
    }
    const a = w / h,
      narrow = a < 0.8
    const q = this.crossing ? clamp((now - this.crossing) / 1880, 0, 1) : 0
    const ease = q * q * (3 - 2 * q)
    const approach = 1 - Math.exp(-0.45 * t)
    const movement = 1.14 * Math.sin(t * 0.215) + this.x * (narrow ? 3.25 : 3.8)
    const x = lerp((narrow ? 5.28 : 7.95) + movement, 0, ease)
    const z = lerp(34.8 - 3.85 * approach + 0.52 * Math.sin(t * 0.18), -7, q * q * (2 - q))
    const y = lerp((narrow ? 3.9 : 4.24) + 0.28 * Math.sin(t * 0.29) - this.y * 0.95, 2.95, ease)
    const cx = lerp(narrow ? 0.644 : 0.732, 0.5, ease)
    const cy = lerp(narrow ? 0.675 : 0.495, 0.5, ease)
    const r = narrow ? clamp(a * 0.301, 0.128, 0.188) : clamp(a * 0.184, 0.2, 0.284)
    this.camera.fov = lerp((2 * Math.atan(7.23 / (2 * 32 * r)) * 180) / Math.PI, 56, ease)
    this.camera.position.set(x, y, z)
    this.camera.rotation.set(
      lerp(Math.atan2(7.38 - y, Math.hypot(x, z)), 0.009, ease),
      lerp(Math.atan2(x, Math.max(0.5, z)), 0, ease),
      0,
      'YXZ',
    )
    this.camera.setViewOffset(w, h, w * (0.5 - cx), h * (0.5 - cy), w, h)
    this.camera.updateProjectionMatrix()
    this.silk.rotation.y = 0.17 + 0.14 * Math.sin(t * 0.33) + 0.1 * this.x
    this.silk.position.set(
      0.32 + 0.31 * Math.sin(t * 0.44),
      7.13 + 0.48 * Math.sin(t * 0.675) + 3.7 * ease,
      1.39 + 1.26 * Math.sin(t * 0.59),
    )
    this.silk.material.uniforms.time.value = t * 1.32 + 0.72
    ;(this.water.material as T.ShaderMaterial).uniforms.time.value = t
    this.renderer.render(this.scene, this.camera)
    if (first) this.present()
    if (q === 1 && this.complete) {
      const done = this.complete
      this.complete = undefined
      done()
      return
    }
    // The mostly still approach can idle at film speed. Use the display
    // refresh rate when the visitor moves or walks through the opening.
    if (this.crossing || Math.abs(this.x - this.dx) > 0.1 || Math.abs(this.y - this.dy) > 0.1)
      this.schedule()
    else this.timer = window.setTimeout(this.schedule, Math.max(1, 30 - (performance.now() - now)))
  }
  dispose() {
    this.active = false
    clearTimeout(this.timer)
    cancelAnimationFrame(this.frame)
    this.observer.disconnect()
    this.controls.abort()
    this.resources.forEach((r) => r.dispose())
    this.resources.clear()
    this.renderer.dispose()
    if (!this.canvas.isConnected) this.renderer.forceContextLoss()
  }
}
