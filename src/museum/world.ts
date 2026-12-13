import * as T from 'three'
import { Reflector } from 'three/addons/objects/Reflector.js'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import type { Artifact, Exhibition, Finish } from '../../shared/museum'
import {
  atGate,
  HUB,
  siteIndex,
  WIDTH,
  OPPOSITE,
  type Placement,
  type Tile,
  type Tour,
} from './labyrinth'
import { VoidSky, type SkyMode } from './voidSky'
import { Shore } from './shore'
import { Portals, isInsideRoom } from './portal'
import { Chamber } from './chamber'
import { Rotunda } from './atrium-landmark'
import {
  APOTHEM,
  SEA_LEVEL,
  INTERVAL,
  OCTANT,
  span,
  along,
  gatePoint,
  nearest,
  onAxis,
  type Pose,
} from './plan'
import { floorShader, mistUniforms, skyFragment, skyVertex, trimFragment, trimVertex } from './shaders'
import { fabricMaterial, prepareFabric } from './silk'
import { paintedMaterial } from './tides'

class Installation {
  readonly root = new T.Group()
  readonly ready: Promise<void>
  private controller = new AbortController()
  private resources = new Set<{ dispose: () => void }>()
  private material?: T.ShaderMaterial
  artifact: Artifact

  constructor(artifact: Artifact, update: () => void) {
    this.artifact = artifact
    this.ready = this.load(update).catch((error) => {
      if (!this.controller.signal.aborted) console.warn('Installation unavailable', artifact.url, error)
      this.dispose()
    })
  }

  private async load(update: () => void) {
    const { signal } = this.controller
    const { url, shader } = this.artifact
    const response = await fetch(url, { signal })
    if (!response.ok) throw Error(`HTTP ${response.status}`)
    const gltf = await new GLTFLoader().parseAsync(await response.arrayBuffer(), '')
    // Parsing cannot be aborted. Collect even late results and the materials
    // replaced below so each shared GPU resource can be released once.
    if (shader === 'fabric') this.material = fabricMaterial(false)
    if (shader === 'painted') this.material = paintedMaterial()
    if (this.material) this.resources.add(this.material)
    for (const scene of gltf.scenes)
      scene.traverse((node) => {
        if (!(node instanceof T.Mesh || node instanceof T.Line || node instanceof T.Points)) return
        if (node instanceof T.SkinnedMesh) this.resources.add(node.skeleton)
        const geometry = node.geometry
        if (!this.resources.has(geometry)) {
          this.resources.add(geometry)
          const kind = geometry.getAttribute('_kind')
          if (kind) geometry.setAttribute('kind', kind).deleteAttribute('_kind')
          if (shader === 'fabric') prepareFabric(geometry)
        }
        for (const material of Array.isArray(node.material) ? node.material : [node.material]) {
          this.resources.add(material)
          for (const value of Object.values(material)) {
            if (value instanceof T.Texture) this.resources.add(value)
          }
        }
        if (this.material) node.material = this.material
      })
    if (signal.aborted) return this.dispose()
    this.root.add(gltf.scene)
    update()
  }

  place({ tile, artifact }: Placement) {
    this.artifact = artifact
    const [u, height, v] = artifact.offset
    const { x, z } = onAxis(tile.u * INTERVAL + u, tile.v * INTERVAL + v)
    this.root.position.set(x, height, z)
    this.root.rotation.set(0, artifact.yaw ?? 0, 0)
    this.root.scale.setScalar(artifact.scale ?? 1)
  }

  setTime(seconds: number) {
    const { motion, yaw, offset } = this.artifact
    if (motion === 'wind' && this.material?.uniforms.time) this.material.uniforms.time.value = seconds
    if (motion === 'float') {
      const swell = seconds * 0.83
      this.root.position.y = offset[1] + 0.025 * Math.sin(swell) + 0.006 * Math.sin(2.68 * swell)
      this.root.rotation.set(
        0.026 * Math.sin(swell + 0.63),
        (yaw ?? 0) + 0.063 * Math.sin(0.55 * swell),
        0.031 * Math.cos(0.66 * swell),
        'YXZ',
      )
    }
  }

  dispose() {
    this.controller.abort()
    this.root.removeFromParent()
    this.root.clear()
    const images = new Set<ImageBitmap>()
    for (const resource of this.resources) {
      if (resource instanceof T.Texture && resource.image?.close) images.add(resource.image)
      resource.dispose()
    }
    for (const image of images) image.close()
    this.resources.clear()
  }
}

type FloorSlot = {
  layer: number
  index: number
  loaded: boolean
  finish: Finish
  ready?: Promise<void>
}

/** Keep only the rooms within a single bridge furnished. Rebase coordinates
 * at the midpoint of the bridge to keep distant rooms in floating point range. */
export class World {
  readonly scene = new T.Scene()
  readonly ready: Promise<void>
  private chambers = new Map<string, Chamber>()
  private center?: Chamber
  private resources = new Set<{ dispose: () => void }>()
  private jobs: Promise<void>[] = []
  private compact = matchMedia('(max-width: 900px), (pointer: coarse)').matches
  private stone: T.Texture
  private concrete: T.Texture
  private voidSky = this.own(new VoidSky())
  private skies = new Map<string, { texture: T.Texture; loadedAt?: number }>()
  private floor: Reflector
  private gallery!: Reflector
  private portals = this.own(new Portals())
  private dry!: T.Mesh<T.PlaneGeometry, T.ShaderMaterial>
  private shore: Shore
  private entry = new T.Group()
  readonly atrium: Rotunda
  private installations = new Map<string, Installation>()
  private lights?: T.Group
  outlookReady: Promise<void> = Promise.resolve()
  private floors = new Map<string, FloorSlot>()
  private fixed: T.Mesh[] = []
  private update: () => void

  constructor(
    tour: Tour,
    update: () => void,
    private renderer: T.WebGLRenderer,
  ) {
    this.update = update
    this.stone = this.texture('stone')
    this.concrete = this.texture('concrete')
    this.sky()
    this.atrium = this.own(new Rotunda(this.update))
    this.floor = this.pavement()
    this.shore = this.own(new Shore(this.scene, this.voidSky.uniforms, this.stone, this.update))
    this.atrium.root.rotation.y = OCTANT
    this.atrium.root.visible = false
    this.scene.add(this.atrium.root)
    this.vista()
    this.connect(tour)
    // Open with the central finish in place. Neighbouring floors can stream in later.
    const floorReady = this.floors.get(tour.center.key ?? tour.exhibit.id)?.ready
    this.ready = Promise.all([
      ...this.jobs,
      tour.hub && this.atrium.ready,
      this.center?.ready,
      floorReady,
      this.outlookReady,
    ]).then(() => undefined)
  }

  get archetype() {
    return this.center?.archetype
  }

  render(renderer: T.WebGLRenderer, camera: T.PerspectiveCamera, pose: Pose) {
    const previous = renderer.autoClear
    renderer.autoClear = false
    // A Scene.background colour forces a full clear even with autoClear off.
    renderer.setClearColor(this.voidSky.background)
    renderer.clear(true, true, true)
    this.portals.begin(camera)
    const inside = isInsideRoom(pose) ? this.center : undefined
    const interior = (room: Chamber) => {
      const group = room.interiorGroup
      group.visible = true
      group.add(this.gallery, room.passage)
      const uniforms = (this.gallery.material as T.ShaderMaterial).uniforms
      uniforms.galleryStyle.value = room.style
      try {
        renderer.render(group, camera)
      } finally {
        group.visible = false
        group.remove(this.gallery)
        room.exteriorGroup.add(room.passage)
      }
    }
    try {
      if (inside) {
        inside.scene.updateMatrixWorld()
        interior(inside)
        const visible = this.portals.through(renderer, camera, inside, 'out', () => {
          inside.exteriorGroup.visible = false
          try {
            renderer.render(this.scene, camera)
            // The bridge and landing continue beyond the outer mask.
            renderer.render(inside.passage, camera)
          } finally {
            inside.exteriorGroup.visible = true
          }
        })
        if (!visible) return
      } else renderer.render(this.scene, camera)

      // Far first: the colour through an aligned second opening must be
      // there before the near mask restores its own aperture depth.
      const distance = (room: Chamber) => camera.position.distanceToSquared(room.scene.position)
      const rooms = [...this.chambers.values()].sort((a, b) => distance(b) - distance(a))
      for (const room of rooms) {
        if (room === inside) continue
        this.portals.through(renderer, camera, room, inside ? 'neighbour' : 'in', () => interior(room))
      }
    } finally {
      const stencil = renderer.state.buffers.stencil
      stencil.setTest(false)
      stencil.setMask(0xff)
      renderer.autoClear = previous
    }
  }

  get targets() {
    return [...this.fixed, ...(this.center?.targets ?? [])]
  }

  connect(tour: Tour) {
    this.connectSkies(tour)
    this.center = undefined
    const keep = new Map<string, { tile: Tile; exhibit: Exhibition }>()
    const mounted = new Map<bigint, Chamber>()
    const hang = (tile: Tile, exhibit: Exhibition) => {
      const near = tile === tour.center
      if (exhibit === HUB) return
      const id = tile.key ?? exhibit.id
      if (keep.has(id)) return
      keep.set(id, { tile, exhibit })
      let chamber = this.chambers.get(id)
      // After midnight a new exhibition can take the position next door.
      if (chamber && !chamber.matches(tile.gates, exhibit)) {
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
          sky: this.voidSky.uniforms,
          update: this.update,
          lowRes: !near,
          compact: this.compact,
          after: near ? undefined : this.center?.ready,
        })
        this.chambers.set(id, chamber)
        this.scene.add(chamber.scene)
      }
      mounted.set(tile.rank, chamber)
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
    // Keep the four real entrances resident across the long rebase.
    if (tour.window.u || tour.window.v)
      for (const tile of tour.tiles) if (tile.hubGate && tile.exhibit) hang(tile, tile.exhibit)
    for (const [id, old] of this.chambers) {
      if (keep.has(id)) continue
      this.scene.remove(old.scene)
      old.dispose()
      this.chambers.delete(id)
      this.floors.delete(id)
    }
    const uniforms = this.pavementMaterial.uniforms
    uniforms.gridOrigin.value.set(tour.window.u, tour.window.v)
    this.shore.update(tour, uniforms.passages.value, mounted)
    uniforms.floorLayers.value.fill(0)
    for (const { tile, exhibit } of keep.values()) {
      this.furnishFloor(tile, exhibit, tour)
    }
    this.syncFloorShader()
    this.connectInstallations(tour)
    const hub = tour.hub
    this.entry.visible = this.atrium.root.visible = !!hub
    uniforms.hub.value.set(1000, 1000)
    if (hub) {
      const u = INTERVAL * hub.u,
        v = INTERVAL * hub.v
      const position = onAxis(u, v)
      uniforms.hub.value.set(u, v)
      this.atrium.root.position.set(position.x, 0, position.z)
      this.entry.position.copy(this.atrium.root.position)
      const today = tour.tiles.find((tile) => tile.hubGate === 2)?.exhibit
      if (today) this.atrium.setTitle(today.title)
    }
  }

  // Retain both endpoints across a rebase, but never stream diagonal shells.
  // Sky loads are independent of ready, including on an initial bridge visit.
  private connectSkies(tour: Tour) {
    const urls = new Set([tour.exhibit.sky, ...tour.center.gates.map((g) => tour.neighbours[g]?.sky)])
    for (const [url, slot] of this.skies) {
      if (urls.has(url)) continue
      slot.texture.dispose()
      this.skies.delete(url)
    }
    for (const url of urls) {
      if (!url || this.skies.has(url)) continue
      const texture = new T.TextureLoader().load(url, async (loaded) => {
        // A load event can precede WebP decoding. Avoid forcing that work
        // synchronously during the upload, especially on a new neighbourhood.
        try {
          await (loaded.image as HTMLImageElement).decode()
        } catch {
          return
        }
        const slot = this.skies.get(url)
        if (slot?.texture !== loaded) return
        // Upload while approaching, outside the first frame on the bridge.
        this.renderer.initTexture(loaded)
        slot.loadedAt = this.voidSky.uniforms.time.value
        this.update()
      })
      texture.wrapS = T.RepeatWrapping
      texture.wrapT = T.ClampToEdgeWrapping
      texture.generateMipmaps = false
      texture.minFilter = texture.magFilter = T.LinearFilter
      texture.colorSpace = T.NoColorSpace
      this.skies.set(url, { texture })
    }
  }

  setPose(pose: Pose, tour: Tour, camera: T.PerspectiveCamera) {
    this.shore.draw(camera)
    const gate = nearest(pose)
    const distance = along(gate, pose)
    const u = this.voidSky.uniforms
    const { start, end } = span(tour, gate)
    const neighbour = distance > start ? tour.neighbours[gate] : undefined
    const reverse = neighbour && tour.exhibit.id > neighbour.id
    const a = reverse ? neighbour : tour.exhibit
    const b = reverse ? tour.exhibit : neighbour
    u.hasSkyA.value = this.bindSky(u.skyA, a.sky)
    u.hasSkyB.value = this.bindSky(u.skyB, b?.sky)
    if (!neighbour) {
      u.bridgeMix.value = 0
      u.bridgeDir.value.set(0, 0)
      return
    }
    const forward = gatePoint(reverse ? OPPOSITE[gate] : gate, 1)
    u.bridgeDir.value.set(forward.x, forward.z)
    const p = (distance - start) / (end - start)
    // Round at shader precision to remove diagonal projection error at the midpoint.
    u.bridgeMix.value = Math.fround(T.MathUtils.clamp(reverse ? 1 - p : p, 0, 1))
  }

  private bindSky(sampler: { value: T.Texture | null }, url?: string) {
    const slot = url ? this.skies.get(url) : undefined
    if (slot?.loadedAt === undefined) {
      sampler.value = null
      return 0
    }
    sampler.value = slot.texture
    const now = this.voidSky.uniforms.time.value
    return now && slot.loadedAt ? T.MathUtils.smoothstep(now - slot.loadedAt, 0, 0.35) : 1
  }

  private connectInstallations(tour: Tour) {
    const visible = new Set<string>()
    let standard = false
    for (const placement of tour.installations) {
      const { id, artifact } = placement
      visible.add(id)
      standard ||= (artifact.shader ?? 'standard') === 'standard'
      let work = this.installations.get(id)
      if (!work || work.artifact.url !== artifact.url || work.artifact.shader !== artifact.shader) {
        work?.dispose()
        work = new Installation(artifact, this.update)
        this.installations.set(id, work)
        this.scene.add(work.root)
      }
      work.place(placement)
    }
    for (const [id, work] of this.installations) {
      if (visible.has(id)) continue
      work.dispose()
      this.installations.delete(id)
    }
    const outlook = tour.outlook && this.installations.get(tour.outlook.owner)
    this.outlookReady = outlook?.ready ?? Promise.resolve()
    if (standard && !this.lights) {
      this.lights = new T.Group()
      const key = new T.DirectionalLight(0xffe2bc, 1.65)
      key.position.set(4, 8, -2)
      this.lights.add(new T.HemisphereLight(0xfff5e4, 0x605564, 1.15), key)
      this.scene.add(this.lights)
    }
    if (this.lights) this.lights.visible = standard
  }

  get skyTransitioning() {
    return this.voidSky.transitioning
  }

  setSkyMode(mode: SkyMode, immediate = false) {
    this.voidSky.setMode(mode, immediate)
    this.atrium.setLight(this.voidSky.uniforms.voidLight.value)
  }

  setTime(seconds: number) {
    this.voidSky.setTime(seconds)
    this.atrium.setTime(seconds)
    this.atrium.setLight(this.voidSky.uniforms.voidLight.value)
    for (const work of this.installations.values()) work.setTime(seconds)
  }

  private own<T extends { dispose: () => void }>(object: T) {
    this.resources.add(object)
    return object
  }

  private texture(name: string) {
    let done!: () => void
    this.jobs.push(
      new Promise<void>((resolve) => {
        done = resolve
      }),
    )
    const suffix = this.compact ? '-compact.webp' : '.webp'
    const texture = this.own(
      new T.TextureLoader().load('/architecture/' + name + suffix, done, undefined, done),
    )
    texture.wrapS = texture.wrapT = T.RepeatWrapping
    texture.anisotropy = 4
    return texture
  }

  private sky() {
    const sky = new T.Mesh(
      this.own(new T.SphereGeometry(94, 48, 24)),
      this.own(
        new T.ShaderMaterial({
          uniforms: this.voidSky.uniforms,
          vertexShader: skyVertex,
          fragmentShader: skyFragment,
          side: T.BackSide,
          depthWrite: false,
        }),
      ),
    )
    // Let opaque geometry reject hidden sky fragments in both camera passes.
    sky.renderOrder = 1
    this.scene.add(sky)
  }

  private get pavementMaterial() {
    return this.floor.material as T.ShaderMaterial
  }

  private pavement() {
    const size = window.innerWidth < 750 ? 448 : 768
    const g = this.own(new T.PlaneGeometry(580, 580))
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
    const dimension = this.compact ? 512 : 1024
    const array = () => {
      const texture = this.own(new T.DataArrayTexture(null, dimension, dimension, 6))
      texture.colorSpace = T.NoColorSpace
      texture.wrapS = texture.wrapT = T.RepeatWrapping
      texture.magFilter = T.LinearFilter
      texture.minFilter = T.LinearMipmapLinearFilter
      texture.generateMipmaps = true
      texture.anisotropy = 4
      return texture
    }
    u.passages.value = new Float32Array(WIDTH * WIDTH * 4)
    u.floorMaps.value = array()
    u.floorNormals.value = array()
    u.floorLayers.value = new Float32Array(WIDTH * WIDTH)
    u.floorRepeats.value = new Float32Array(6).fill(1)
    u.floorStrengths.value = new Float32Array(6)
    u.floorInlays.value = new Float32Array(6 * 3)
    u.floorInlays.value.set([0.81, 0.66, 0.42])
    u.slate.value = this.texture('slate')
    Object.assign(u, this.voidSky.uniforms)
    const { basalt, basaltNormal, concrete, treeOrigin, warmth } = this.atrium.uniforms
    Object.assign(u, { basalt, basaltNormal, concrete, treeOrigin, warmth })
    u.stone.value = this.stone
    u.radius.value = APOTHEM
    u.interval.value = INTERVAL
    floor.rotation.x = -Math.PI / 2
    floor.position.y = SEA_LEVEL
    const ocean = floor.material as T.ShaderMaterial
    ocean.defines.OCEAN = 1
    // As a child the pavement is hidden automatically during the mirror pass.
    const dry = this.own(new T.ShaderMaterial({ ...floorShader, uniforms: u }))
    this.dry = new T.Mesh(g, dry)
    this.dry.position.z = -0.002 - SEA_LEVEL
    this.dry.userData.hit = { floor: true }
    floor.add(this.dry)
    this.fixed.push(this.dry)
    this.scene.add(floor)
    // Keep the sea mirror on its own plane and show every vessel in it,
    // even the shell omitted from the outward doorway view.
    const reflect = floor.onBeforeRender
    floor.onBeforeRender = (...args) => {
      const group = this.center?.exteriorGroup
      const visible = group?.visible
      if (group) group.visible = true
      try {
        reflect.apply(floor, args)
      } finally {
        if (group) group.visible = visible!
      }
    }

    // One reusable local mirror for the active floor. Its reflected scene is
    // just the room group, never the world or another Reflector.
    this.gallery = this.own(
      new Reflector(this.own(new T.PlaneGeometry(21, 21)), {
        shader: floorShader,
        textureWidth: size / 2,
        textureHeight: size / 2,
        multisample: 0,
        clipBias: 0.0005,
      }),
    )
    this.gallery.rotation.x = -Math.PI / 2
    this.gallery.position.y = -0.002
    const gallery = this.gallery.material as T.ShaderMaterial
    gallery.defines.GALLERY = 1
    gallery.uniforms = {
      ...u,
      tDiffuse: gallery.uniforms.tDiffuse,
      textureMatrix: gallery.uniforms.textureMatrix,
      galleryStyle: { value: 0 },
    }
    return floor
  }

  // Keep legacy rooms on the procedural shader without allocating array storage.
  private syncFloorShader() {
    const material = this.dry.material
    const enabled = material.uniforms.floorLayers.value.some((layer: number) => layer > 0)
    if (enabled === !!material.defines.CUSTOM_FLOORS) return
    if (enabled) material.defines.CUSTOM_FLOORS = 1
    else delete material.defines.CUSTOM_FLOORS
    material.needsUpdate = true
    const gallery = this.gallery.material as T.ShaderMaterial
    gallery.defines = { ...material.defines, GALLERY: 1 }
    gallery.needsUpdate = true
  }

  // Keep the same layer when rebasing, even if its images are still in flight.
  private furnishFloor(tile: Tile, exhibit: Exhibition, tour: Tour) {
    const { materials } = exhibit
    const id = tile.key ?? exhibit.id
    if (!materials?.floor?.map || !materials.floor.normal) {
      this.floors.delete(id)
      return
    }
    const u = this.pavementMaterial.uniforms
    const finish = materials.floor
    const index = siteIndex(tile, tour)
    let slot = this.floors.get(id)
    if (!slot || slot.finish.map !== finish.map || slot.finish.normal !== finish.normal) {
      let layer = slot?.layer
      if (!layer) {
        const used = new Set(Array.from(this.floors.values(), (s) => s.layer))
        layer = 1
        while (used.has(layer)) layer++
      }
      slot = { layer, index, loaded: false, finish }
      this.floors.set(id, slot)
      slot.ready = this.loadFloor(id, slot)
    }
    slot.index = index
    const { layer } = slot
    u.floorRepeats.value[layer] = finish.repeat
    u.floorStrengths.value[layer] = finish.strength
    new T.Color(materials.inlay).convertLinearToSRGB().toArray(u.floorInlays.value, layer * 3)
    if (slot.loaded) u.floorLayers.value[index] = layer
  }

  private async loadFloor(id: string, slot: FloorSlot) {
    const { layer, finish } = slot
    const loader = new T.ImageLoader()
    try {
      const [map, normal] = await Promise.all([
        loader.loadAsync(finish.map),
        loader.loadAsync(finish.normal),
      ])
      if (this.floors.get(id) !== slot) return
      const u = this.pavementMaterial.uniforms
      const canvas = document.createElement('canvas')
      const size = u.floorMaps.value.image.width
      canvas.width = canvas.height = size
      const ctx = canvas.getContext('2d', { willReadFrequently: true })!
      // Array textures use raw rows. Match the vertical flip of TextureLoader.
      ctx.setTransform(1, 0, 0, -1, 0, size)
      const upload = (texture: T.DataArrayTexture, image: HTMLImageElement) => {
        ctx.drawImage(image, 0, 0, size, size)
        const pixels = ctx.getImageData(0, 0, size, size).data
        texture.image.data ??= new Uint8Array(pixels.length * texture.image.depth)
        texture.image.data.set(pixels, layer * pixels.length)
        texture.addLayerUpdate(layer)
        texture.needsUpdate = true
      }
      upload(u.floorMaps.value, map)
      upload(u.floorNormals.value, normal)
      canvas.width = canvas.height = 0
      slot.loaded = true
      u.floorLayers.value[slot.index] = layer
      this.syncFloorShader()
      this.update()
    } catch {
      if (this.floors.get(id) === slot) console.warn('Floor finish unavailable', id)
    }
  }

  private vista() {
    // Frame the entrance causeway from open water off to the side so the
    // walkway back to the Grand Atrium stays completely unobstructed.
    this.scene.add(this.entry)
    this.entry.rotation.y = OCTANT
    const monument = new T.Group()
    monument.position.set(-14, 0, -40)
    monument.rotation.y = 0.24
    this.entry.add(monument)
    const plinth = this.own(new T.BoxGeometry(4.76, 0.96, 1.96))
    const plinthLip = this.own(new T.BoxGeometry(4.8, 0.024, 2.0))
    const plinthCap = this.own(new T.BoxGeometry(4.84, 0.06, 2.04))
    const basalt = this.own(
      new T.ShaderMaterial({
        vertexShader: trimVertex,
        fragmentShader: trimFragment,
        uniforms: {
          uColor: { value: new T.Vector3(0.11, 0.12, 0.13) },
          uKind: { value: 0 },
          day: { value: 0 },
          ...mistUniforms(this.voidSky.uniforms),
        },
      }),
    )
    const collar = this.own(
      new T.ShaderMaterial({
        vertexShader: trimVertex,
        fragmentShader: trimFragment,
        uniforms: {
          uColor: { value: new T.Vector3(0.68, 0.54, 0.34) },
          uKind: { value: 1 },
          day: { value: 0 },
          ...mistUniforms(this.voidSky.uniforms),
        },
      }),
    )
    const base = new T.Mesh(plinth, basalt)
    base.position.y = -0.22
    const lip = new T.Mesh(plinthLip, collar)
    lip.position.y = 0.27
    const cap = new T.Mesh(plinthCap, basalt)
    cap.position.y = 0.31
    monument.add(base, lip, cap)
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
      hoop.position.set(0.62 * (i - 1.5), 2.51, 0.25 * i)
      monument.add(hoop)
    }
  }

  dispose() {
    this.skies.forEach(({ texture }) => texture.dispose())
    this.skies.clear()
    this.resources.forEach((r) => r.dispose())
    this.chambers.forEach((room) => room.dispose())
    this.installations.forEach((work) => work.dispose())
    this.installations.clear()
    this.floors.clear()
    this.resources.clear()
    this.chambers.clear()
    this.scene.clear()
  }
}
