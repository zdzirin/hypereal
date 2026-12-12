import * as T from 'three'
import { Reflector } from 'three/addons/objects/Reflector.js'
import { atGate, type Tour } from './labyrinth'
import { Shore } from './shore'
import { Chamber } from './chamber'
import { APOTHEM, INTERVAL, OCTANT, onAxis } from './plan'
import { floorShader, skyFragment, surfaceVertex } from './shaders'
import { scarletSilk } from './silk'
import { procession, tenant } from './tides'

/** Keep only the rooms within a single bridge furnished. Rebase coordinates
 * at the midpoint of the bridge to keep distant rooms in floating point range. */
export class World {
  readonly scene = new T.Scene()
  readonly ready: Promise<void>
  private chambers = new Map<string, Chamber>()
  private center!: Chamber
  private resources = new Set<{ dispose: () => void }>()
  private jobs: Promise<void>[] = []
  private compact = matchMedia('(max-width: 900px), (pointer: coarse)').matches
  private stone: T.Texture
  private concrete: T.Texture
  private floor: Reflector
  private shore: Shore
  private entry = new T.Group()
  private silk?: ReturnType<typeof scarletSilk>
  private chair?: ReturnType<typeof tenant>
  private suns?: ReturnType<typeof procession>
  private fixed: T.Mesh[] = []
  private update: () => void

  constructor(tour: Tour, update: () => void) {
    this.update = update
    this.stone = this.texture('stone')
    this.concrete = this.texture('concrete')
    this.scene.background = new T.Color('#35353a')
    const panorama = this.texture('horizon-dark', false)
    this.sky(false, panorama)
    this.floor = this.pavement(false, panorama)
    this.shore = this.own(new Shore(this.scene))
    this.vista()
    this.connect(tour)
    this.ready = Promise.all([...this.jobs, this.center.ready]).then(() => undefined)
  }

  get targets() {
    return [...this.fixed, ...this.center.targets]
  }

  connect(tour: Tour) {
    const keep = new Set<string>()
    const hang = (tile: Tour['center'], exhibit: Tour['exhibit']) => {
      const near = tile === tour.center
      const id = exhibit.id
      keep.add(id)
      let chamber = this.chambers.get(id)
      // After midnight a new exhibition can take the position next door.
      if (chamber && chamber.gates.join() !== tile.gates.join()) {
        this.scene.remove(chamber.scene)
        chamber.dispose()
        chamber = undefined
      }
      if (!chamber) {
        chamber = new Chamber({
          exhibit,
          concrete: this.concrete,
          stone: this.stone,
          light: false,
          gates: tile.gates,
          update: this.update,
          lowRes: !near,
          compact: this.compact,
          after: near ? undefined : this.center.ready,
        })
        this.chambers.set(id, chamber)
        this.scene.add(chamber.scene)
      }
      const p = onAxis(tile.u * INTERVAL, tile.v * INTERVAL)
      chamber.scene.position.set(p.x, 0, p.z)
      if (near) {
        this.center = chamber
        chamber.approach()
      }
    }
    hang(tour.center, tour.exhibit)
    for (const gate of tour.center.gates) {
      const room = tour.neighbours[gate]
      if (room) hang(atGate(tour, gate)!, room)
    }
    for (const [id, old] of this.chambers) {
      if (keep.has(id)) continue
      this.scene.remove(old.scene)
      old.dispose()
      this.chambers.delete(id)
    }
    const uniforms = (this.floor.material as T.ShaderMaterial).uniforms
    this.shore.update(tour, uniforms.passages.value)
    const origin = tour.tiles.find((tile) => tile.rank === 0n)
    if (origin && !this.silk) {
      this.silk = scarletSilk(false)
      this.chair = tenant()
      this.suns = procession()
      this.suns.rotation.y = -OCTANT
      for (const work of [this.silk, this.chair, this.suns]) {
        this.own(work.geometry)
        this.own(work.material)
        this.scene.add(work)
      }
    }
    this.entry.visible = !!origin
    for (const work of [this.silk, this.chair, this.suns]) if (work) work.visible = !!origin
    if (origin) {
      const { u, v } = origin
      const at = onAxis(INTERVAL * (u + 0.5), INTERVAL * v)
      this.silk!.position.set(at.x, 0, at.z)
      const position = onAxis(INTERVAL * (u - 0.5), INTERVAL * v)
      this.entry.position.set(position.x, 0, position.z)
      const landing = onAxis(INTERVAL * u - 4.4, INTERVAL * (v + 0.5) + 0.2)
      this.chair!.position.set(landing.x, 0, landing.z)
      const promenade = onAxis(INTERVAL * (u + 1), INTERVAL * (v + 0.5))
      this.suns!.position.set(promenade.x, 0, promenade.z)
    }
  }

  setTime(seconds: number) {
    ;(this.floor.material as T.ShaderMaterial).uniforms.time.value = seconds
    if (this.silk) this.silk.material.uniforms.time.value = seconds
    if (this.chair?.visible) {
      const swell = seconds * 0.83
      this.chair.position.y = 0.025 * Math.sin(swell) + 0.006 * Math.sin(2.68 * swell)
      this.chair.rotation.set(
        0.026 * Math.sin(swell + 0.63),
        3 * OCTANT + 0.57 + 0.063 * Math.sin(0.55 * swell),
        0.031 * Math.cos(0.66 * swell),
        'YXZ',
      )
    }
  }

  private own<T extends { dispose: () => void }>(object: T) {
    this.resources.add(object)
    return object
  }

  private texture(name: string, repeat = true) {
    let done!: () => void
    this.jobs.push(
      new Promise<void>((resolve) => {
        done = resolve
      }),
    )
    const suffix = repeat && this.compact ? '-compact.webp' : '.webp'
    const texture = this.own(
      new T.TextureLoader().load('/architecture/' + name + suffix, done, undefined, done),
    )
    if (repeat) texture.wrapS = texture.wrapT = T.RepeatWrapping
    texture.anisotropy = 4
    return texture
  }

  private sky(light: boolean, panorama: T.Texture) {
    const sky = new T.Mesh(
      this.own(new T.SphereGeometry(94, 48, 24)),
      this.own(
        new T.ShaderMaterial({
          uniforms: { horizon: { value: panorama }, day: { value: Number(light) } },
          vertexShader: surfaceVertex,
          fragmentShader: skyFragment,
          side: T.BackSide,
          depthWrite: false,
        }),
      ),
    )
    sky.renderOrder = -1
    this.scene.add(sky)
  }

  private pavement(light: boolean, panorama: T.Texture) {
    const size = window.innerWidth < 750 ? 448 : 768
    const g = this.own(new T.PlaneGeometry(172, 172))
    const floor = this.own(
      new Reflector(g, {
        shader: floorShader,
        textureWidth: size,
        textureHeight: size,
        multisample: 0,
        clipBias: 0.0005,
      }),
    )
    const u = (floor.material as T.ShaderMaterial).uniforms
    u.slate.value = this.texture('slate')
    u.horizon.value = panorama
    u.stone.value = this.stone
    u.day.value = Number(light)
    u.radius.value = APOTHEM
    u.interval.value = INTERVAL
    floor.rotation.x = -Math.PI / 2
    floor.position.y = -0.002
    this.fixed.push(floor)
    floor.userData.hit = { floor: true }
    this.scene.add(floor)
    return floor
  }

  private vista() {
    // The entrance sculpture is the museum's four ellipses, seen edge-on
    // from across the building and at full scale on the way out.
    this.scene.add(this.entry)
    this.entry.rotation.y = -OCTANT
    const band = this.own(new T.TorusGeometry(1.5, 0.037, 12, 112))
    const brass = this.own(
      new T.ShaderMaterial({
        vertexShader: `varying vec3 n; void main(){ n=normal; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
        fragmentShader: `varying vec3 n;
      void main(){
        float shine=.5+.5*dot(n,normalize(vec3(.75,.42,.65)));
        vec3 rgb=mix(vec3(.042,.031,.016),vec3(.75,.51,.245),shine*shine)+vec3(.72,.51,.3)*pow(shine,18.);
        gl_FragColor=vec4(rgb,1.);
        #include <colorspace_fragment>
      }`,
      }),
    )
    for (let i = 0; i < 4; i++) {
      const hoop = new T.Mesh(band, brass)
      hoop.scale.set(1, 1.5, 1)
      hoop.position.set(0.62 * (i - 1.5), 2.23, 0.25 * i)
      this.entry.add(hoop)
    }
  }

  dispose() {
    this.resources.forEach((r) => r.dispose())
    this.chambers.forEach((room) => room.dispose())
    this.resources.clear()
    this.chambers.clear()
    this.scene.clear()
  }
}
