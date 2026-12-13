import * as T from 'three'
import { GATES, HORIZON, siteIndex, type Tile, type Tour } from './labyrinth'
import { Batch } from './atrium-landmark'
import { PORTAL_RANGE, SEA_LEVEL, HUB_RADIUS, INTERVAL, heading, onAxis } from './plan'
import { grading, horizonFog, horizonUniforms, mistUniforms, type MistUniforms } from './shaders'
import type { Chamber } from './chamber'
import { vessel, type Detail } from './vessel'
import { studiesFor } from '../../shared/rooms'
import type { Finish } from '../../shared/museum'

// Colour and relief stream as a pair. Until both arrive use the same patina
// as the horizon instance. Layers stay put when the neighbourhood rebases.
type Slot = { layer: number; finish: Finish; loaded: boolean }
const capacity = 12
const patinas = ['#cfc1ad', '#494c50', '#a5a299', '#65534b']
const vertexShader = /* glsl */ `
  attribute vec2 finish;
  attribute vec4 surface;
  attribute vec4 accent;
  attribute vec3 lamp;
  varying float label;
  varying vec3 world, tint, trim, N;
  varying vec2 st, role;
  varying vec3 mapping;
  void main(){
    vec3 p=position;
    if(-p.z>${INTERVAL / 2 - 0.01}) p.z-=surface.w;
    // Close the recess for the reflected camera and distant shells.
    if((finish.x==4. && accent.w>.5 && cameraPosition.y>0. &&
        distance(modelMatrix[3].xz,cameraPosition.xz)<${PORTAL_RANGE}.) || (finish.x==6. && accent.w<.5)) p=vec3(0.);
    label=accent.w-1.;
    world=(modelMatrix*instanceMatrix*vec4(p,1.)).xyz;
    N=mat3(instanceMatrix)*normal;
    tint=instanceColor;
    trim=finish.x==3.?lamp:accent.rgb;
    st=uv;
    role=finish;
    mapping=surface.xyz;
    gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
  }`
const fragmentShader = /* glsl */ `
  uniform highp sampler2DArray extMap, extNormal;
  uniform sampler2D stone, titles;
  varying float label;
  varying vec3 world, tint, trim, N;
  varying vec2 st, role;
  varying vec3 mapping;
  ${grading}
  ${horizonUniforms}
  ${horizonFog}
  float hash(vec2 p) {
    vec3 q=fract(p.xyx*.1031);
    q+=dot(q,q.yzx+33.33);
    return fract((q.x+q.y)*q.z);
  }
  float joint(float x,float width) {
    float aa=max(.001,fwidth(x));
    return (1.-smoothstep(0.,width+aa,abs(fract(x+.5)-.5)))*min(1.,width*2./aa);
  }
  void main(){
    vec3 n=normalize(N);
    if(!gl_FrontFacing) n=-n;
    vec3 eye=cameraPosition-world;
    vec3 V=normalize(eye);
    vec3 sun=normalize(vec3(.86,.54,.32));
    float y=world.y;
    float d=length(eye.xz);
    float kind=role.x;
    float grain=texture2D(stone,st*.23).r-.61;
    float sky=.78+.22*voidLight;
    float diffuse=.73+.29*dot(n,sun)+.12*n.y;
    vec3 gold=vec3(1.,.62,.29);
    vec3 c;
    if(kind>5.5) {
      float ink=texture2D(titles,vec2(st.x,(label+st.y)/8.)).r;
      c=mix(vec3(.12,.081,.049),vec3(.96,.825,.59),ink);
    } else if(kind<.5) {
      vec3 base=tint*(1.+.54*grain);
      if(mapping.x>=0.) {
        vec3 uvw=vec3(st/mapping.y,mapping.x);
        vec3 tex=texture(extMap,uvw).rgb;
        base=tex*(.76+.38*tint)+.07*tint;
        vec3 bump=texture(extNormal,uvw).xyz*2.-1.;
        vec3 tangent=abs(n.y)>.8 ? vec3(1.,0.,0.) : normalize(cross(n,vec3(0.,1.,0.)));
        vec3 normal=normalize(n*max(.1,bump.z)+(bump.x*tangent+bump.y*cross(tangent,n))*mapping.z*1.65);
        diffuse+=clamp(dot(normal-n,sun),-.37,.37);
        base+=.13*pow(max(0.,dot(normal,normalize(sun+V))),22.);
      }
      // Vertical rain traces and close-grained cedar in the unmapped studies.
      float run=texture2D(stone,st*vec2(.63,.052)).g-.61;
      base*=1.+.18*run;
      if(mapping.x<0. && tint.r>tint.b+.075 && tint.r<.52) {
        base*=.93+.32*run-.18*joint(st.x/.24,.024);
      }
      float row=floor((y+.001)/.8);
      float x=st.x/2.93+mod(row,2.)*.48;
      float seams=joint(x,.004);
      if(abs(n.y)<.5 && y<6.4) seams=max(seams,joint(y/.8,.011));
      float variation=hash(vec2(floor(x),row))-.5;
      c=base*diffuse*sky*(1.+variation*.086-.34*seams);
      c*=.67+.33*smoothstep(0.,.45,y);
      if(y<6.4 && abs(n.y)<.5){
        c*=1.-.22*smoothstep(5.55,6.4,y);
        c*=1.-.17*exp(-abs(st.x+5.83)*6.)*smoothstep(2.3,6.,y);
      }
      c+=vec3(.028,.035,.044);
    } else if(kind<1.5 || kind>4.5) {
      float wet=smoothstep(-.66,-.4,y);
      c=vec3(.165,.18,.196)*(1.+grain*.54)*(.64+wet*.54);
      c*=sky*(.79+.33*n.y)*(1.-.32*joint(st.x/1.78,.008));
      c+=vec3(.1,.107,.104)*exp(-abs(y+.5)*38.);
    } else if(kind<2.5) {
      float brush=texture2D(stone,st*vec2(.35,7.)).r;
      float edge=pow(max(0.,1.-abs(dot(V,n))),3.);
      c=(trim*.32+vec3(.16,.085,.037))*(.63+brush*.55)*diffuse;
      c+=gold*(.24*edge+.08*exp(-y*.87));
      c*=.68+.32*smoothstep(.0,1.5,5.28-y);
      c+=gold*.19*exp(-abs(y-4.95)*2.5);
    } else if(kind<3.5) {
      c=gold*.77+trim*.46;
    } else {
      float side=abs(st.x);
      c=vec3(.067,.049,.035)+gold*(.42*exp(-abs(side-2.28)*5.)+.18*exp(-.67*y));
    }
    c*=role.y;
    c=mix(c,horizonMist(-eye),mistFactor(d));
    gl_FragColor=sRGBTransferEOTF(vec4(gradeHighlight(c),1.));
    #include <colorspace_fragment>
  }`

// The background fleet takes two batches per tier. Each furnished room
// owns its two elevations and a shared batch for sleeves and bridges.
export class Shore {
  private material: T.ShaderMaterial
  private layers: T.InstancedMesh[] = []
  private mounted = new Map<Chamber, T.InstancedMesh[]>()
  private residents = new Map<bigint, Chamber>()
  private titles?: T.CanvasTexture
  private labels = new Map<bigint, number>()
  private slots = new Map<string, Slot>()
  private sites: Tile[] = []

  private maps: T.DataArrayTexture[]
  private last = new T.Vector3(Infinity, 0, 0)
  private view = new T.Matrix4()
  private frustum = new T.Frustum()
  private sphere = new T.Sphere(new T.Vector3(), 16)
  constructor(
    scene: T.Scene,
    sky?: Partial<MistUniforms>,
    stone?: T.Texture,
    private redraw?: () => void,
  ) {
    const size = typeof window !== 'undefined' && window.innerWidth > 900 ? 768 : 512
    this.maps = Array.from({ length: 2 }, () => {
      const map = new T.DataArrayTexture(null, size, size, capacity)
      map.wrapS = map.wrapT = T.RepeatWrapping
      map.magFilter = T.LinearFilter
      map.minFilter = T.LinearMipmapLinearFilter
      map.generateMipmaps = true
      return map
    })
    this.material = new T.ShaderMaterial({
      uniforms: {
        ...mistUniforms(sky),
        stone: { value: stone },
        titles: { value: null },
        extMap: { value: this.maps[0] },
        extNormal: { value: this.maps[1] },
      },
      vertexShader,
      fragmentShader,
      side: T.DoubleSide,
    })
    for (const level of [0, 1, 2] as Detail[])
      for (const open of [false, true]) {
        const mesh = this.batch(vessel(level, open), 4 * (2 * HORIZON + 1) ** 2)
        mesh.name = 'Vessel ' + level + (open ? ' portal' : ' wall')
        scene.add(mesh)
        this.layers.push(mesh)
      }
  }

  private batch(geometry: T.BufferGeometry, count: number) {
    geometry.computeVertexNormals()
    geometry.setAttribute('lamp', new T.InstancedBufferAttribute(new Float32Array(count * 3), 3))
    for (const name of ['surface', 'accent'])
      geometry.setAttribute(name, new T.InstancedBufferAttribute(new Float32Array(count * 4), 4))
    const mesh = new T.InstancedMesh(geometry, this.material, count)
    mesh.setColorAt(0, new T.Color())
    mesh.frustumCulled = false
    mesh.count = 0
    return mesh
  }

  private mount(residents: Map<bigint, Chamber>) {
    this.residents = residents
    const keep = new Set(residents.values())
    for (const [room, batches] of this.mounted) {
      if (keep.has(room)) continue
      for (const mesh of batches) {
        mesh.geometry.dispose()
        mesh.dispose()
      }
      this.mounted.delete(room)
    }
    for (const room of keep) {
      if (this.mounted.has(room)) continue
      const solid = this.batch(vessel(0, false), 4)
      const lining = new Batch()
      const pierced = this.batch(vessel(0, true, lining), 4)
      const passage = this.batch(lining.build(), 4)
      room.exteriorGroup.add(solid, pierced)
      room.passage.add(passage)
      this.mounted.set(room, [solid, pierced, passage])
    }
  }

  private async load(slot: Slot) {
    const { finish, layer } = slot
    const loader = new T.ImageLoader()
    try {
      const images = await Promise.all([loader.loadAsync(finish.map), loader.loadAsync(finish.normal)])
      if (this.slots.get(finish.map) !== slot) return
      const canvas = document.createElement('canvas')
      const size = this.maps[0].image.width
      canvas.width = canvas.height = size
      const ctx = canvas.getContext('2d', { willReadFrequently: true })!
      ctx.setTransform(1, 0, 0, -1, 0, size)
      this.maps.forEach((map, i) => {
        ctx.drawImage(images[i], 0, 0, size, size)
        const pixels = ctx.getImageData(0, 0, size, size).data
        map.image.data ??= new Uint8Array(pixels.length * capacity)
        map.image.data.set(pixels, pixels.length * layer)
        map.addLayerUpdate(layer)
        map.needsUpdate = true
      })
      slot.loaded = true
      this.last.x = Infinity
      this.redraw?.()
    } catch {
      if (this.slots.get(finish.map) === slot) console.warn('Exterior finish unavailable', finish.map)
    }
  }

  update(tour: Tour, passages: Float32Array, mounted = new Map<bigint, Chamber>()) {
    this.mount(mounted)
    if (mounted && this.redraw) {
      if (!this.titles) {
        const canvas = document.createElement('canvas')
        canvas.width = 1536
        canvas.height = 176 * 8
        this.titles = new T.CanvasTexture(canvas)
        this.titles.anisotropy = 4
        this.material.uniforms.titles.value = this.titles
      }
      const ctx = this.titles.image.getContext('2d')!
      ctx.fillStyle = 'black'
      ctx.fillRect(0, 0, 1536, 176 * 8)
      ctx.fillStyle = 'white'
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.font = 'normal 89px Georgia, serif'
      ctx.letterSpacing = '9px'
      this.labels.clear()
      for (const tile of tour.tiles) {
        if (!mounted.has(tile.rank)) continue
        const title = tile.exhibit?.title ?? studiesFor(tile.key!).title
        const row = this.labels.size
        this.labels.set(tile.rank, row + 1)
        ctx.fillText(title.toUpperCase(), 768, (7 - row) * 176 + 89, 1510)
      }
      this.titles.needsUpdate = true
    }
    this.sites = [...tour.tiles, ...tour.horizon].filter((t) => t !== tour.hub)
    passages.fill(0)
    for (const tile of tour.tiles) {
      if (tile === tour.hub) continue
      for (const gate of tile.gates) passages[siteIndex(tile, tour) * 4 + GATES.indexOf(gate)] = 1
    }
    if (this.redraw) {
      const nearby = new Map<string, Finish>()
      for (const tile of [...tour.tiles].sort((a, b) => a.u * a.u + a.v * a.v - b.u * b.u - b.v * b.v)) {
        const finish = tile.exhibit?.materials?.exterior
        if (finish) nearby.set(finish.map, finish)
        if (nearby.size === capacity) break
      }
      for (const [url, slot] of this.slots)
        if (nearby.get(url)?.normal !== slot.finish.normal) this.slots.delete(url)
      const free = new Set(Array.from({ length: capacity }, (_, i) => i))
      for (const slot of this.slots.values()) free.delete(slot.layer)
      for (const [url, finish] of nearby) {
        if (this.slots.has(url)) continue
        const layer = free.values().next().value!
        free.delete(layer)
        const slot = { layer, finish, loaded: false }
        this.slots.set(url, slot)
        void this.load(slot)
      }
    }
    this.last.x = Infinity
    if (!this.redraw) this.draw()
  }

  draw(camera?: T.PerspectiveCamera) {
    if (camera) {
      const view = new T.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)
      if (this.last.distanceToSquared(camera.position) < 0.0001 && this.view.equals(view)) return
      this.last.copy(camera.position)
      this.view.copy(view)
      this.frustum.setFromProjectionMatrix(view)
    }
    const batches = [...this.layers, ...Array.from(this.mounted.values()).flat()]
    for (const layer of batches) layer.count = 0
    const matrix = new T.Matrix4(),
      tone = new T.Color(),
      accent = new T.Color(),
      lamp = new T.Color()
    for (const tile of this.sites) {
      const { x, z } = onAxis(tile.u * INTERVAL, tile.v * INTERVAL)
      this.sphere.center.set(x, 4, z)
      const d = camera ? Math.hypot(camera.position.x - x, camera.position.z - z) : Math.hypot(x, z)
      if (d > 238) continue
      if (camera && !this.frustum.intersectsSphere(this.sphere)) {
        // A roof just above the main frustum may still be reflected below it.
        this.sphere.center.y = -4 + 2 * SEA_LEVEL
        if (!this.frustum.intersectsSphere(this.sphere)) continue
      }
      const tier = d < 39 ? 0 : d < 96 ? 1 : 2
      const seed = Number(tile.rank % 65521n)
      const family = (Math.imul(seed, 2654435761) >>> 29) % 4
      const materials = tile.exhibit?.materials
      const finish = materials?.exterior
      const slot = finish && this.slots.get(finish.map)
      tone.set(tile.exteriorTint ?? patinas[family]).convertLinearToSRGB()
      lamp.set(materials?.lamp ?? '#ffc58b').convertLinearToSRGB()
      accent
        .set(materials?.inlay ?? ['#b58857', '#717782', '#78a494', '#ae7449'][family])
        .convertLinearToSRGB()
      const room = this.residents.get(tile.rank)
      const local = room && this.mounted.get(room)
      const place = (mesh: T.InstancedMesh, gate: (typeof GATES)[number]) => {
        const i = mesh.count++
        mesh.setMatrixAt(
          i,
          matrix.makeRotationY(-heading(gate)).setPosition(local ? 0 : x, 0, local ? 0 : z),
        )
        mesh.setColorAt(i, tone)
        const attr = mesh.geometry.attributes
        attr.surface.setXYZW(
          i,
          slot?.loaded ? slot.layer : -1,
          finish?.repeat ?? 1,
          finish?.strength ?? 0,
          tile.hubGate === gate ? 1.5 * INTERVAL - HUB_RADIUS : 0,
        )
        attr.lamp.setXYZ(i, lamp.r, lamp.g, lamp.b)
        attr.accent.setXYZW(i, accent.r, accent.g, accent.b, this.labels.get(tile.rank) ?? 0)
      }
      for (const gate of GATES) {
        const open = tile.gates.includes(gate)
        place(local ? local[Number(open)] : this.layers[tier * 2 + Number(open)], gate)
        if (local && open) place(local[2], gate)
      }
    }
    for (const mesh of batches) {
      mesh.visible = mesh.count > 0
      if (!mesh.visible) continue
      const { surface, accent, lamp } = mesh.geometry.attributes
      for (const attr of [mesh.instanceMatrix, mesh.instanceColor!, surface, accent, lamp]) {
        if (attr instanceof T.BufferAttribute) {
          attr.clearUpdateRanges()
          attr.addUpdateRange(0, mesh.count * attr.itemSize)
        }
        attr.needsUpdate = true
      }
    }
  }
  dispose() {
    this.mount(new Map())
    this.titles?.dispose()
    this.slots.clear()
    for (const mesh of this.layers) {
      mesh.geometry.dispose()
      mesh.dispose()
    }
    this.material.dispose()
    this.maps.forEach((map) => map.dispose())
  }
}
