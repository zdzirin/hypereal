import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import type { Archetype, Ceiling, Exhibition, Finish, Work } from '../../shared/museum'
import { ENTRANCE, randomSource } from '../../shared/rooms'
import { doorWall, type Gate } from './labyrinth'
import { structure } from './interiors'
import { artwork } from '../images'
import { pixelsForWall } from '../printing'
import {
  APOTHEM,
  architecture,
  HEIGHT,
  HANG,
  LINTEL,
  OCTANT,
  PORTAL,
  SPAN,
  direction,
  mount,
  heading,
  hanging,
  PAIR_SPACING,
} from './plan'
import {
  mistUniforms,
  paintingFragment,
  surfaceVertex,
  trimFragment,
  trimVertex,
  wallFragment,
  type MistUniforms,
} from './shaders'

type Colour = string
type TrimKind = 'trim' | 'metal' | 'lamp'
export type Subject =
  { atrium: number } | { work: number } | { gate: Gate } | { floor: true } | { wall: true }
type ChamberOptions = {
  gates: Gate[]
  concrete: T.Texture
  stone: T.Texture
  lowRes: boolean
  compact: boolean
  after?: Promise<void>
  exhibit: Exhibition
  light: boolean
  sky?: Partial<MistUniforms>
  update: () => void
}

const heights = { nave: 20, enfilade: 10.5, rotunda: 18, chamber: HEIGHT }

function portalFace(height: number) {
  const doorway = new T.Shape()
  const base = Math.sqrt(PORTAL ** 2 - LINTEL ** 2)
  doorway.moveTo(-SPAN / 2, 0)
  doorway.lineTo(-base, 0)
  const angle = Math.asin(LINTEL / PORTAL)
  doorway.absarc(0, LINTEL, PORTAL, Math.PI + angle, -angle, true)
  doorway.lineTo(SPAN / 2, 0)
  doorway.lineTo(SPAN / 2, height)
  doorway.lineTo(-SPAN / 2, height)
  doorway.closePath()

  return new T.ShapeGeometry(doorway, 72)
}

// Procedural finishes for exhibitions without commissioned surface maps.
const finishes = [
  { wall: [0.156, 0.166, 0.17], lamp: '#e6d3ae', inlay: '#be9d73' }, // original cast stone
  { wall: [0.073, 0.145, 0.23], lamp: '#e1ebef', inlay: '#b7cad6' }, // blue plaster
  { wall: [0.28, 0.117, 0.064], lamp: '#ffdcab', inlay: '#d59a64' }, // walnut
  { wall: [0.133, 0.265, 0.245], lamp: '#e2f6e3', inlay: '#d7d4b3' }, // sea glass
  { wall: [0.092, 0.093, 0.079], lamp: '#ffcc44', inlay: '#ecba52' }, // eclipse
]
const ceilings: Record<Ceiling, number> = { drum: 0, radial: 1, lattice: 2, ribs: 3, eclipse: 4 }

function finish(id: string) {
  const fitted: Record<string, number> = {
    [ENTRANCE]: 0,
    '2026-12-10': 1,
    '2026-12-09': 2,
    '2026-12-08': 3,
    '2026-12-07': 0,
    '2026-12-06': 4,
    '2026-12-05': 1,
    '2026-12-04': 3,
    '2026-12-03': 4,
    '2026-12-12': 2,
  }
  return fitted[id] ?? Math.floor(randomSource(id + 'paint')() * finishes.length)
}

function plaque(ctx: CanvasRenderingContext2D, work: Work, index: number, light: boolean) {
  ctx.fillStyle = light ? '#dbd6ca' : '#2d2b26'
  ctx.fillRect(0, 0, 900, 480)
  ctx.strokeStyle = light ? '#b5ae9f' : '#4a453b'
  ctx.lineWidth = 3
  ctx.strokeRect(12, 12, 876, 456)
  ctx.fillStyle = light ? '#292721' : '#ece6d8'
  ctx.font = '500 37px "DM Sans Variable", Arial, sans-serif'
  ctx.fillText('H   /   0' + (index + 1), 52, 82)
  ctx.font = '600 54px "Newsreader Variable", Georgia, serif'
  ctx.fillText(work.title, 52, 190, 800)
  ctx.font = '44px "Newsreader Variable", Georgia, serif'
  ctx.fillText(work.artist + ', ' + work.year, 52, 264, 800)
  ctx.font = '33px "DM Sans Variable", Arial, sans-serif'
  ctx.fillText(work.medium, 52, 382, 795)
}

function canvasTexture(
  width: number,
  height: number,
  draw: (context: CanvasRenderingContext2D) => void,
) {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  draw(canvas.getContext('2d')!)
  const texture = new T.CanvasTexture(canvas)
  texture.colorSpace = T.SRGBColorSpace
  texture.anisotropy = 4
  return texture
}

function wallGroup(yaw: number) {
  const normal = direction(yaw)
  const wall = new T.Group()
  wall.position.set(normal.x * APOTHEM, 0, normal.z * APOTHEM)
  wall.rotation.y = -yaw
  return wall
}

export class Chamber {
  readonly scene = new T.Group()
  readonly exteriorGroup = new T.Group()
  readonly interiorGroup = new T.Group()
  readonly passage = new T.Group()
  readonly archetype: Archetype
  private readonly height: number
  readonly targets: T.Mesh[] = []
  readonly ready: Promise<void>
  private active = true
  private printing = new AbortController()
  private loader = new T.TextureLoader()
  private resources = new Set<{ dispose: () => void }>()
  private jobs: Promise<void>[] = []
  private upgrades: number[] = []
  private trim = new Map<string, T.BufferGeometry[]>()
  private options: ChamberOptions
  private concrete: T.Texture
  private stone: T.Texture
  private panels: T.ShaderMaterial[] = []
  private finish: number
  private ceilingStyle: number
  private materialKey?: string
  private wall: ReturnType<Chamber['surface']>

  constructor(options: ChamberOptions) {
    this.options = options
    const { exhibit } = options
    this.archetype = architecture(exhibit)
    this.height = heights[this.archetype]
    this.scene.add(this.exteriorGroup, this.interiorGroup)
    this.exteriorGroup.add(this.passage)
    this.interiorGroup.visible = false
    this.finish = finish(exhibit.id)
    const { materials } = exhibit
    this.materialKey = JSON.stringify(materials)
    this.ceilingStyle = materials ? ceilings[materials.ceiling] : this.finish
    this.wall = this.surface(materials?.wall)
    this.concrete = options.concrete
    this.stone = options.stone

    if (this.archetype === 'chamber') this.ceiling()
    else {
      const { geometry, material } = structure(this.archetype, this.concrete, this.stone)
      this.mesh(this.interiorGroup, geometry, material)
    }
    exhibit.works.forEach((work, i) => this.hang(work, i))
    for (const gate of options.gates) this.opening(gate)
    // A terminal pavilion has seven solid walls, but only six paintings.
    if (options.gates.length === 1) {
      const hung = hanging(options.gates)
      for (let i = 0; i < 8; i++) {
        if (doorWall[options.gates[0]] === i || hung.some((frame) => frame.wall === i)) continue
        const wall = wallGroup(i * OCTANT)
        this.interiorGroup.add(wall)
        this.plaster(wall, new T.Vector4())
      }
    }
    // Coalesce all the frames, mouldings and brass details by finish and shading role.
    for (const [key, buffers] of this.trim) {
      const [colour, kind] = key.split('|') as [Colour, TrimKind]
      const merged = mergeGeometries(buffers)
      buffers.forEach((g) => g.dispose())
      this.mesh(this.interiorGroup, merged, this.trimMaterial(colour, kind))
    }
    this.trim.clear()
    this.ready = Promise.all(this.jobs).then(() => {
      if (this.active) for (const index of this.upgrades) void this.loadImage(index, false)
    })
  }

  private trimMaterial(colour: Colour, kind: TrimKind) {
    const c = new T.Color(colour).convertLinearToSRGB()
    return new T.ShaderMaterial({
      vertexShader: trimVertex,
      fragmentShader: trimFragment,
      side: T.DoubleSide,
      uniforms: {
        uColor: { value: new T.Vector3(c.r, c.g, c.b) },
        uKind: { value: kind === 'lamp' ? 2 : kind === 'metal' ? 1 : 0 },
        day: { value: Number(this.options.light) },
        ...mistUniforms(this.options.sky),
      },
    })
  }

  matches(gates: Gate[], exhibit: Exhibition) {
    return (
      this.gates.join() === gates.join() &&
      this.archetype === architecture(exhibit) &&
      this.materialKey === JSON.stringify(exhibit.materials)
    )
  }

  get style() {
    return { chamber: 0, nave: 1, rotunda: 2, enfilade: 3 }[this.archetype]
  }

  get gates() {
    return this.options.gates
  }
  private own<T extends { dispose: () => void }>(thing: T) {
    if (this.active) this.resources.add(thing)
    else thing.dispose()
    return thing
  }

  dispose() {
    this.active = false
    this.printing.abort()
    this.resources.forEach((r) => r.dispose())
    this.resources.clear()
    this.scene.clear()
    this.targets.length = 0
  }

  // Share the uniform objects across every face. A partial pair must never
  // switch a room away from its procedural finish.
  private surface(finish?: Finish) {
    const surface = {
      map: { value: null as T.Texture | null },
      normal: { value: null as T.Texture | null },
      repeat: { value: finish?.repeat ?? 1 },
      strength: { value: finish?.strength ?? 0 },
      loaded: { value: false },
    }
    if (!finish?.map || !finish.normal) return surface
    const load = async (url: string) => {
      const texture = this.own(await this.loader.loadAsync(url))
      texture.colorSpace = T.NoColorSpace
      texture.wrapS = texture.wrapT = T.RepeatWrapping
      texture.anisotropy = 4
      return texture
    }
    this.jobs.push(
      Promise.all([load(finish.map), load(finish.normal)])
        .then(([map, normal]) => {
          if (!this.active) return
          surface.map.value = map
          surface.normal.value = normal
          surface.loaded.value = true
          this.options.update()
        })
        .catch(() => {
          if (this.active) console.warn('Surface finish unavailable', finish.map)
        }),
    )
    return surface
  }

  private mesh(
    parent: T.Object3D,
    geometry: T.BufferGeometry,
    material: T.Material,
    x = 0,
    y = 0,
    z = 0,
    subject?: Subject,
  ) {
    const m = new T.Mesh(this.own(geometry), this.own(material))
    m.position.set(x, y, z)
    parent.add(m)
    if (subject) {
      m.userData.hit = subject
      this.targets.push(m)
    }
    return m
  }

  private detail(
    parent: T.Object3D,
    geometry: T.BufferGeometry,
    colour: Colour,
    x: number,
    y: number,
    z: number,
    kind: TrimKind = 'trim',
  ) {
    parent.updateWorldMatrix(true, false)
    geometry.translate(x, y, z).applyMatrix4(parent.matrixWorld)
    const key = colour + '|' + kind
    const collection = this.trim.get(key) ?? []
    collection.push(geometry)
    this.trim.set(key, collection)
  }

  private box(
    parent: T.Object3D,
    colour: Colour,
    w: number,
    h: number,
    d: number,
    x: number,
    y: number,
    z: number,
    kind: TrimKind = 'trim',
  ) {
    this.detail(parent, new T.BoxGeometry(w, h, d), colour, x, y, z, kind)
  }

  private ceiling() {
    const { light } = this.options
    const { materials } = this.options.exhibit
    const style = materials ?? finishes[this.ceilingStyle]
    const shell = this.mesh(
      this.interiorGroup,
      new T.RingGeometry(3.655, (APOTHEM + 0.025) / Math.cos(OCTANT / 2), 8, 1, Math.PI / 8),
      new T.ShaderMaterial({
        vertexShader: surfaceVertex,
        uniforms: { day: { value: Number(light) }, stone: { value: this.concrete } },
        fragmentShader: `
          varying vec3 world;
          uniform mat4 modelMatrix;
          uniform sampler2D stone;
          uniform float day;
          void main(){
            vec2 p=world.xz-modelMatrix[3].xz;
            float t=texture2D(stone,p*.19).r;
            float r=length(p);
            vec3 col=mix(vec3(.15,.145,.135),vec3(.62,.585,.52),day);
            col+=vec3(.49,.425,.34)*exp(-max(0.,r-3.3)*.82);
            gl_FragColor=sRGBTransferEOTF(vec4(col*(.32+t*.87),1.));
            #include <colorspace_fragment>
          }`,
      }),
      0,
      HEIGHT + 0.045,
      0,
    )
    shell.rotation.x = Math.PI / 2
    const ring = (
      inside: number,
      outside: number,
      level: number,
      tone: string,
      kind: TrimKind = 'trim',
    ) => {
      this.detail(
        this.interiorGroup,
        new T.RingGeometry(inside, outside, 96).rotateX(Math.PI / 2),
        tone,
        0,
        level,
        0,
        kind,
      )
    }
    // Layered drum skylight, with a bronze reveal.
    ring(0, 3.36, HEIGHT + 1.5, style.lamp, 'lamp')
    const drum = this.mesh(
      this.interiorGroup,
      new T.CylinderGeometry(3.34, 3.36, 1.68, 96, 1, true),
      new T.ShaderMaterial({
        side: T.BackSide,
        uniforms: { day: { value: Number(light) } },
        vertexShader: surfaceVertex,
        fragmentShader: `varying vec2 tex;
        uniform float day;
        void main(){
          float f=tex.y;
          vec3 col=mix(vec3(.5,.42,.31),vec3(.73,.68,.61),day)*(1.35-.82*f);
          float rib=smoothstep(.006,.065,abs(fract(tex.x*72.)-.5));
          col*=.7+.3*rib;
          gl_FragColor=sRGBTransferEOTF(vec4(col,1.));
          #include <colorspace_fragment>
        }`,
      }),
      0,
      HEIGHT + 0.74,
      0,
    )
    drum.renderOrder = 1
    for (let i = 1; i < 5; i++) ring(0.77 * i, 0.77 * i + 0.044, HEIGHT + 1.39, '#b8a281', 'metal')
    for (let i = 0; i < 24; i++) {
      this.detail(
        this.interiorGroup,
        new T.BoxGeometry(0.038, 0.07, 3.36).translate(0, 0, 1.68).rotateY((i * Math.PI) / 12),
        '#a29177',
        0,
        HEIGHT + 1.37,
        0,
        'metal',
      )
    }
    ring(0, 0.38, HEIGHT + 1.31, '#927956', 'metal')
    ring(3.32, 3.68, HEIGHT - 0.09, light ? '#d7c9b3' : '#817362')
    ring(3.65, 3.7, HEIGHT - 0.1, '#ab916c', 'metal')
    ring(3.7, 3.8, HEIGHT - 0.12, light ? '#a59986' : '#392e22')
    ring(3.48, 3.52, HEIGHT - 0.095, '#b8a381', 'metal')
    // The eclipse room has an opaque disc hanging under a gold oculus.
    if (this.ceilingStyle === 4) {
      ring(0, 2.94, HEIGHT - 0.32, '#151715')
      ring(2.94, 3.28, HEIGHT - 0.3, materials?.lamp ?? '#ffc33c', 'lamp')
      ring(3.28, 3.32, HEIGHT - 0.31, materials?.inlay ?? '#f9eac1', 'metal')
      for (let i = 0; i < 48; i++) {
        const m = i % 2 ? 0.65 : 1.45
        this.detail(
          this.interiorGroup,
          new T.BoxGeometry(0.032, 0.04, m).translate(0, 0, 3.47 + m / 2).rotateY((i * Math.PI) / 24),
          '#b28e4b',
          0,
          HEIGHT - 0.29,
          0,
          'metal',
        )
      }
    }
    // An oak lattice under the light well, or a series of vaulted ribs.
    if (this.ceilingStyle === 2 || this.ceilingStyle === 3) {
      const spacing = this.ceilingStyle === 2 ? 0.67 : 1.23
      const shade = materials?.trim ?? (this.ceilingStyle === 2 ? '#28150e' : '#36544f')
      for (let i = -Math.floor(6.9 / spacing); i <= Math.floor(6.9 / spacing); i++) {
        const x = i * spacing
        const length = 2 * Math.min(APOTHEM, APOTHEM * Math.SQRT2 - Math.abs(x))
        this.box(this.interiorGroup, shade, 0.13, 0.32, length, x, HEIGHT - 0.34, 0)
        if (this.ceilingStyle === 2)
          this.box(this.interiorGroup, '#683d25', 0.08, 0.025, length, x, HEIGHT - 0.506, 0)
        else this.box(this.interiorGroup, '#b7ccc2', length, 0.091, 0.05, 0, HEIGHT - 0.545, x)
      }
    }
    if (this.ceilingStyle === 1) {
      for (let i = 0; i < 32; i++) {
        const theta = (i * Math.PI) / 16
        const d = APOTHEM / Math.cos(theta - Math.round(theta / OCTANT) * OCTANT)
        const length = Math.hypot(d - 3.55, 0.44)
        this.detail(
          this.interiorGroup,
          new T.BoxGeometry(0.12, 0.39, length)
            .rotateX(0.12)
            .translate(0, 0, (d + 3.55) * 0.5)
            .rotateY(theta),
          materials?.trim ?? '#182e41',
          0,
          HEIGHT - 0.38,
          0,
        )
      }
    }
    for (let i = 0; i < 8; i++) {
      const group = wallGroup(i * OCTANT)
      const deep = light ? '#534d44' : '#100f0e'
      this.box(group, deep, SPAN, 0.081, 0.08, 0, HEIGHT - 0.025, 0.02)
      this.box(
        group,
        materials?.trim ?? (light ? '#81786b' : '#302921'),
        SPAN,
        0.16,
        0.22,
        0,
        HEIGHT - 0.15,
        0.095,
      )
      this.box(group, style.inlay, SPAN, 0.027, 0.16, 0, HEIGHT - 0.244, 0.049, 'metal')
      this.box(group, deep, SPAN, 0.024, 0.05, 0, HEIGHT - 0.274, 0.013)
      if (this.ceilingStyle === 2) {
        this.box(group, '#351c13', SPAN, 0.33, 0.25, 0, HEIGHT - 0.459, 0.11)
        this.box(group, '#a8854b', SPAN, 0.02, 0.26, 0, HEIGHT - 0.63, 0.11, 'metal')
      }
      if (this.ceilingStyle === 1 || this.ceilingStyle === 3) {
        this.box(
          group,
          this.ceilingStyle === 1 ? '#344857' : '#5b6d66',
          SPAN,
          0.285,
          0.152,
          0,
          HEIGHT - 0.44,
          0.068,
        )
        this.box(group, style.inlay, SPAN, 0.037, 0.17, 0, HEIGHT - 0.6, 0.084, 'metal')
      }
      // Recessed light track. Tilt the cans toward the painting.
      if (!this.gates.some((gate) => doorWall[gate] === i)) {
        this.box(group, deep, 4.45, 0.038, 0.085, 0, HEIGHT - 0.018, 1.75)
        for (const x of [-1.13, 1.13]) {
          this.detail(
            group,
            new T.CylinderGeometry(0.064, 0.074, 0.23, 16).rotateX(0.48),
            deep,
            x,
            HEIGHT - 0.135,
            1.715,
          )
          this.detail(
            group,
            new T.CylinderGeometry(0.059, 0.059, 0.014, 16).rotateX(0.48),
            materials?.lamp ?? '#ffebc6',
            x,
            HEIGHT - 0.238,
            1.661,
            'lamp',
          )
        }
      }
    }
  }

  private plasterMaterial(parent: T.Object3D, frame?: T.Vector4, center = HANG) {
    const { light } = this.options
    const uniforms = {
      wallMap: this.wall.map,
      wallNormal: this.wall.normal,
      wallRepeat: this.wall.repeat,
      wallStrength: this.wall.strength,
      hasWall: this.wall.loaded,
      day: { value: Number(light) },
      gate: { value: frame ? 0 : 1 },
      offset: { value: parent.rotation.y * 0.1504 },
      stone: { value: light ? this.stone : this.concrete },
      tint: { value: new T.Vector3(...finishes[this.finish].wall) },
      finish: { value: this.finish },
      w: { value: SPAN },
      h: { value: this.height },
      pictureY: { value: center },
      galleryStyle: { value: this.style },
      frame: { value: frame ?? new T.Vector4() },
      ...mistUniforms(this.options.sky),
    }
    return new T.ShaderMaterial({
      vertexShader: surfaceVertex,
      fragmentShader: wallFragment,
      uniforms,
      side: T.DoubleSide,
    })
  }

  private plaster(parent: T.Object3D, frame?: T.Vector4, center = HANG) {
    const { light } = this.options
    const { materials } = this.options.exhibit
    const material = this.plasterMaterial(parent, frame, center)
    this.mesh(
      parent,
      frame ? new T.PlaneGeometry(SPAN + 0.006, this.height) : portalFace(this.height),
      material,
      0,
      frame ? this.height / 2 : 0,
      0,
      { wall: true },
    )
    // Corner reveal and two small base grooves.
    if (frame && this.archetype === 'chamber' && this.ceilingStyle) {
      const wood = this.ceilingStyle === 2
      const trim =
        materials?.trim ??
        (wood
          ? '#482315'
          : this.ceilingStyle === 4
            ? '#775a26'
            : this.ceilingStyle === 3
              ? '#6e8880'
              : '#2f4b61')
      for (const side of [-1, 1]) {
        this.box(parent, trim, 0.115, HEIGHT, 0.13, side * (SPAN / 2 - 0.075), HEIGHT / 2, 0.05)
        this.box(
          parent,
          materials?.inlay ?? finishes[this.ceilingStyle].inlay,
          0.014,
          HEIGHT,
          0.024,
          side * (SPAN / 2 - 0.151),
          HEIGHT / 2,
          0.02,
          'metal',
        )
      }
      if (wood || this.ceilingStyle === 3) {
        this.box(parent, trim, SPAN, 0.066, 0.078, 0, 0.514, 0.03)
        this.box(
          parent,
          materials?.inlay ?? finishes[this.ceilingStyle].inlay,
          SPAN,
          0.01,
          0.086,
          0,
          0.549,
          0.035,
          'metal',
        )
      }
    }
    const seam = light ? '#6e685d' : '#2a2826'
    this.box(parent, seam, 0.022, this.height, 0.012, SPAN / 2 - 0.011, this.height / 2, 0.005)
    const portalOuter = Math.sqrt((PORTAL + 0.034) ** 2 - LINTEL ** 2)
    const width = frame ? SPAN : (SPAN - 2 * portalOuter) / 2
    const sides = frame ? [0] : [-1, 1]
    for (const side of sides) {
      const x = side * (SPAN - width) * 0.5
      this.box(
        parent,
        materials?.trim ?? (light ? '#675d4d' : '#090907'),
        width,
        0.074,
        0.027,
        x,
        0.037,
        0.007,
      )
      this.box(
        parent,
        materials?.inlay ?? (light ? '#b8a688' : '#634e38'),
        width,
        0.008,
        0.036,
        x,
        0.078,
        0.009,
        'metal',
      )
    }
  }

  private hang(work: Work, index: number) {
    const { light } = this.options
    const {
      width: w,
      height: h,
      angle: yaw,
      offset,
      center,
    } = mount(index, work.ratio, this.gates, this.archetype)
    const wall = wallGroup(yaw)
    this.interiorGroup.add(wall)
    if (offset >= 0) {
      const pair = offset
        ? mount(index + 1, this.options.exhibit.works[index + 1].ratio, this.gates)
        : undefined
      this.plaster(
        wall,
        new T.Vector4(
          w * 0.5 + 0.052,
          h * 0.5 + 0.052,
          pair ? pair.width * 0.5 + 0.052 : 0,
          pair ? pair.height * 0.5 + 0.052 : 0,
        ),
        center,
      )
    }
    const dark = light ? '#322a21' : '#130f0a'
    this.box(wall, dark, w + 0.126, h + 0.126, 0.113, offset, center, 0.072)
    this.box(
      wall,
      light ? '#907550' : '#ac9163',
      w + 0.095,
      h + 0.095,
      0.12,
      offset,
      center,
      0.073,
      'metal',
    )
    this.box(wall, '#2b2117', w + 0.063, h + 0.063, 0.127, offset, center, 0.074)
    const baseColor = new T.Color(light ? '#a9a394' : '#403932').convertLinearToSRGB()
    const surface = new T.ShaderMaterial({
      vertexShader: surfaceVertex,
      fragmentShader: paintingFragment,
      uniforms: {
        map: { value: null },
        hasMap: { value: 0 },
        day: { value: Number(light) },
        placeholder: { value: new T.Vector3(baseColor.r, baseColor.g, baseColor.b) },
        size: { value: new T.Vector2(w, h) },
        isPlaque: { value: 0 },
      },
    })
    this.mesh(wall, new T.PlaneGeometry(w, h), surface, offset, center, 0.14, { work: index })
    this.panels.push(surface)
    // On a phone, hang small prints behind the visitor while the first wall
    // loads. The room can open as soon as all six frames have a picture.
    const { compact, lowRes } = this.options
    const behind = compact && index >= 2 && index <= 4 && !work.image.startsWith('seed:')
    if (behind && !lowRes) this.upgrades.push(index)
    this.jobs.push(this.loadImage(index, lowRes || behind))
    const label = this.own(canvasTexture(900, 480, (ctx) => plaque(ctx, work, index, light)))
    label.anisotropy = 8
    const below = offset && this.archetype === 'enfilade'
    const labelY = below ? 0.79 : 1.35
    const mx = below ? offset : offset ? Math.sign(offset) * (PAIR_SPACING + w / 2 + 0.32) : w / 2 + 0.44
    this.box(wall, dark, 0.392, 0.21, 0.02, mx, labelY, 0.012)
    const plaqueBase = new T.Color(light ? '#dbd6ca' : '#2d2b26').convertLinearToSRGB()
    this.mesh(
      wall,
      new T.PlaneGeometry(0.39, 0.208),
      new T.ShaderMaterial({
        vertexShader: surfaceVertex,
        fragmentShader: paintingFragment,
        uniforms: {
          map: { value: label },
          hasMap: { value: 1 },
          day: { value: Number(light) },
          placeholder: { value: new T.Vector3(plaqueBase.r, plaqueBase.g, plaqueBase.b) },
          size: { value: new T.Vector2(0.39, 0.208) },
          isPlaque: { value: 1 },
        },
      }),
      mx,
      labelY,
      0.025,
      { work: index },
    )
  }

  private async loadImage(index: number, lowRes: boolean) {
    const { exhibit, update } = this.options
    const surface = this.panels[index]
    try {
      const work = exhibit.works[index]
      let texture: T.Texture
      if (work.image.startsWith('seed:')) {
        const print = await pixelsForWall(work.image.slice(5), work.ratio, !lowRes, this.printing.signal)
        if (!this.active || !print) return
        texture = new T.DataTexture(print.data, print.width, print.height)
        texture.flipY = true
        texture.minFilter = T.LinearMipmapLinearFilter
        texture.magFilter = T.LinearFilter
        texture.generateMipmaps = true
        texture.needsUpdate = true
      } else {
        if (lowRes && this.options.lowRes && this.options.after && index !== 0 && index !== 5) {
          await this.options.after
          if (!this.active || !this.options.lowRes) return
        }
        const src = await artwork(work, lowRes ? 'small' : 'gallery')
        if (!this.active) return
        texture = await this.loader.loadAsync(src)
      }
      const current = surface.uniforms.map.value as T.Texture | null
      if (!this.active || (lowRes && current)) {
        texture.dispose()
        return
      }
      if (current) {
        current.dispose()
        this.resources.delete(current)
      }
      texture.colorSpace = T.SRGBColorSpace
      texture.anisotropy = 8
      surface.uniforms.map.value = this.own(texture)
      surface.uniforms.hasMap.value = 1
      update()
    } catch {
      if (this.active && !lowRes) void this.loadImage(index, true)
      else if (this.active) console.warn('Artwork unavailable', index + 1)
    }
  }

  approach() {
    if (!this.options.lowRes) return
    this.options.lowRes = false
    for (let i = 0; i < this.panels.length; i++) void this.loadImage(i, false)
  }

  private opening(side: Gate) {
    const { light } = this.options
    const wall = wallGroup(heading(side))
    this.interiorGroup.add(wall)
    // The circular plaster cut and its picking target sit inside the
    // rectangular bronze lining shared by the two portal passes.
    this.plaster(wall)
    this.detail(
      wall,
      new T.RingGeometry(PORTAL - 0.006, PORTAL + 0.034, 144),
      light ? '#826746' : '#a38a68',
      0,
      LINTEL,
      0.008,
      'metal',
    )
    this.mesh(
      wall,
      new T.CircleGeometry(PORTAL - 0.008, 96),
      new T.MeshBasicMaterial({ visible: false }),
      0,
      LINTEL,
      0.01,
      { gate: side },
    )
  }
}
