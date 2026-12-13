import * as T from 'three'
import { portalFace } from './chamber'
import { GATES, WIDTH, siteIndex, doorWall, type Tour } from './labyrinth'
import { APOTHEM, HEIGHT, HUB_RADIUS, INTERVAL, LINTEL, OCTANT, PORTAL, SPAN, onAxis } from './plan'
import { grading, horizonFog, horizonUniforms, mistUniforms, type MistUniforms } from './shaders'

/** The rooms just beyond the occupied ones need only facades. Draw their
 * walls, parapets, circular reveals and all the bridges in a handful of calls. */
const sites = WIDTH * WIDTH
const apertures = sites * GATES.length

// The rooms across the water catch the last light between concrete fins.
// Modelled as relief here because a single rib may cover less than a pixel.
const facade = (sky?: Partial<MistUniforms>) =>
  new T.ShaderMaterial({
    side: T.DoubleSide,
    uniforms: mistUniforms(sky),
    vertexShader: `
    #include <colorspace_pars_fragment>
    varying vec2 st;
    varying vec3 colour;
    varying vec3 n;
    varying vec3 world;
    varying float drum;
    void main(){
      colour=sRGBTransferOETF(vec4(instanceColor,1.)).rgb;
      st=uv;
      n=normalize(mat3(instanceMatrix)*normal);
      drum=step(3.6,length(position.xz));
      vec4 w=modelMatrix*instanceMatrix*vec4(position,1.);
      world=w.xyz;
      gl_Position=projectionMatrix*viewMatrix*w;
    }`,
    fragmentShader: `
    varying vec2 st;
    varying vec3 colour;
    varying vec3 n;
    varying vec3 world;
    varying float drum;
    ${grading}
    ${horizonUniforms}
    uniform float hasMist;
    ${horizonFog}
    void main(){
      vec3 N=normalize(n);
      float sun=.5+.5*dot(N,normalize(vec3(.94,.0,.31)));
      vec3 tint=vec3(1.,.78,.53);
      float count=mix(23.,96.,drum);
      float u=st.x*count;
      float fade=1.-smoothstep(.31,.98,fwidth(u));
      float ridge=cos(u*6.283)*fade;
      vec3 wall=colour*(.69+.57*sun+.16*ridge)*(.52+.39*st.y);
      float rim=1.-smoothstep(.0,.016+fwidth(st.y),abs(st.y-.974));
      wall+=tint*rim*.18;
      wall+=tint*.15*exp(-16.*(1.-st.y));
      wall*=.54+.46*smoothstep(.0,.163,st.y);
      if(drum>.5){
        float frame=1.-smoothstep(.33,.43,abs(st.y-.5));
        float light=mix(.38,smoothstep(-.1,.73,ridge),fade);
        wall+=tint*frame*light*(.47-.18*st.y);
      }else{
        wall*=.78+.22*smoothstep(.0,.17,min(st.x,1.-st.x));
        wall+=tint*.066*(1.-smoothstep(.0,.006+fwidth(st.y),abs(st.y-.092)));
      }
      if(hasMist>.5){
        wall=mix(wall,horizonMist(world-cameraPosition),mistFactor(length(cameraPosition.xz-world.xz)));
      }
      wall=gradeHighlight(wall);
      gl_FragColor=sRGBTransferEOTF(vec4(clamp(wall,0.,1.),1.));
      #include <colorspace_fragment>
    }`,
  })

const trimShader = (sky?: Partial<MistUniforms>) =>
  new T.ShaderMaterial({
    side: T.DoubleSide,
    uniforms: mistUniforms(sky),
    vertexShader: `
    #include <colorspace_pars_fragment>
    varying vec3 colour;
    varying vec3 n;
    varying vec3 world;
    void main(){
      colour=sRGBTransferOETF(vec4(instanceColor,1.)).rgb;
      n=normalize(mat3(instanceMatrix)*normal);
      vec4 w=modelMatrix*instanceMatrix*vec4(position,1.);
      world=w.xyz;
      gl_Position=projectionMatrix*viewMatrix*w;
    }`,
    fragmentShader: `
    varying vec3 colour;
    varying vec3 n;
    varying vec3 world;
    ${grading}
    ${horizonUniforms}
    uniform float hasMist;
    ${horizonFog}
    void main(){
      vec3 N=normalize(n);
      if(!gl_FrontFacing) N=-N;
      float sun=.5+.5*dot(N,normalize(vec3(.78,.56,.31)));
      vec3 wall=colour*(.74+.32*sun);
      if(hasMist>.5){
        wall=mix(wall,horizonMist(world-cameraPosition),mistFactor(length(cameraPosition.xz-world.xz)));
      }
      wall=gradeHighlight(wall);
      gl_FragColor=sRGBTransferEOTF(vec4(clamp(wall,0.,1.),1.));
      #include <colorspace_fragment>
    }`,
  })

function normalizedPortalFace(detail = 28) {
  const geometry = portalFace(detail)
  const uv = geometry.attributes.uv
  for (let i = 0; i < uv.count; i++) {
    uv.setXY(i, uv.getX(i) / SPAN + 0.5, uv.getY(i) / HEIGHT)
  }
  uv.needsUpdate = true
  return geometry
}

// Each portal has a face and a trim ring at both ends.
export class Shore {
  private material: T.ShaderMaterial
  private facade: T.ShaderMaterial
  private wall: T.InstancedMesh
  private opening: T.InstancedMesh
  private rim: T.InstancedMesh
  private beam: T.InstancedMesh
  private casing: T.InstancedMesh
  private lantern: T.InstancedMesh
  private layers: T.InstancedMesh[]
  constructor(scene: T.Scene, sky?: Partial<MistUniforms>) {
    this.material = trimShader(sky)
    this.facade = facade(sky)
    this.wall = this.layer(
      new T.PlaneGeometry(SPAN + 0.006, HEIGHT + 0.08).translate(0, HEIGHT / 2 - 0.04, 0),
      sites * 8,
      this.facade,
    )
    this.opening = this.layer(normalizedPortalFace(28), apertures * 2, this.facade)
    this.rim = this.layer(
      new T.RingGeometry(PORTAL - 0.05, PORTAL + 0.026, 64).translate(0, LINTEL, 0.025),
      apertures * 2,
    )
    this.beam = this.layer(new T.BoxGeometry(1, 1, 1), apertures * 7)
    this.casing = this.layer(new T.BoxGeometry(1, 1, 1), apertures * 3, this.facade)
    this.lantern = this.layer(new T.CylinderGeometry(3.93, 3.96, 1, 48, 1, true), sites, this.facade)
    this.layers = [this.wall, this.opening, this.rim, this.beam, this.casing, this.lantern]
    for (const layer of this.layers) scene.add(layer)
  }
  private layer(geometry: T.BufferGeometry, total: number, material: T.Material = this.material) {
    const m = new T.InstancedMesh(geometry, material, total)
    m.frustumCulled = false
    // Pre-allocate instanceColor so the facade shader always receives the attribute even when count is 0.
    m.setColorAt(0, new T.Color('#ffffff'))
    m.count = 0
    m.visible = false
    return m
  }
  update(tour: Tour, passages: Float32Array, mounted?: ReadonlySet<bigint>) {
    for (const layer of this.layers) layer.count = 0
    passages.fill(0)
    const base = new T.Matrix4(),
      matrix = new T.Matrix4(),
      scale = new T.Vector3(),
      tone = new T.Color()
    const part = (
      layer: T.InstancedMesh,
      colour: string,
      x: number,
      y: number,
      z: number,
      w = 1,
      h = 1,
      d = 1,
    ) => {
      matrix
        .makeTranslation(x, y, z)
        .scale(scale.set(w, h, d))
        .premultiply(base)
      layer.setMatrixAt(layer.count, matrix)
      layer.setColorAt(layer.count++, tone.set(colour))
    }
    for (const tile of tour.tiles) {
      if (tile === tour.hub) continue
      const { u, v, rank, gates, exteriorTint } = tile
      const { x, z } = onAxis(u * INTERVAL, v * INTERVAL)
      const full =
        Boolean(mounted?.has(rank)) ||
        rank === tour.center.rank ||
        (Math.abs(u) + Math.abs(v) === 1 &&
          tour.center.gates.some((gate) => {
            const step = gate === 1 ? u : gate === -1 ? -u : gate === 2 ? v : -v
            return step === 1
          }))
      const near = Math.hypot(u - tour.window.u, v - tour.window.v) < 1.8
      const roof = Number(rank % 3n) * 0.38 + 1.12
      base.makeTranslation(x, 0, z)
      part(
        this.lantern,
        exteriorTint ?? (near ? '#39342e' : '#574e44'),
        0,
        HEIGHT + roof / 2,
        0,
        1,
        roof,
      )
      const start = siteIndex(tile, tour) * 4
      for (const gate of gates) passages[start + GATES.indexOf(gate)] = 1
      for (let k = 0; k < 8; k++) {
        const angle = OCTANT * k
        base.makeRotationY(-angle).setPosition(x, 0, z)
        const open = gates.some((g) => doorWall[g] === k)
        if (!full) {
          const tint =
            exteriorTint ?? (near ? (k < 3 ? '#393330' : '#302d2b') : k < 3 ? '#554d45' : '#443f3b')
          if (open) {
            part(this.opening, tint, 0, 0, -APOTHEM - 3.15)
            part(this.opening, '#292623', 0, 0, -APOTHEM)
            for (const side of [-1, 1])
              part(
                this.casing,
                tint,
                side * SPAN * 0.5,
                HEIGHT / 2,
                -APOTHEM - 1.575,
                0.05,
                HEIGHT,
                3.15,
              )
            part(this.casing, tint, 0, HEIGHT, -APOTHEM - 1.575, SPAN, 0.1, 3.15)
            part(this.rim, near ? '#b9905f' : '#a58c72', 0, 0, -APOTHEM - 3.19)
            part(this.rim, '#a07d55', 0, 0, -APOTHEM - 0.05)
          } else part(this.wall, tint, 0, 0, -APOTHEM)
        }
        if (!open) continue
        // Only this half of each causeway belongs to this pavilion.
        const d =
          (tile.hubGate && doorWall[tile.hubGate] === k ? 2 * INTERVAL - HUB_RADIUS : INTERVAL * 0.5) -
          APOTHEM
        for (const side of [-1, 1]) {
          part(this.beam, '#614831', side * 1.28, 0, -APOTHEM - d * 0.5, 0.068, 0.073, d)
          part(this.beam, '#c9ae7b', side * 1.28, 0.039, -APOTHEM - d * 0.5, 0.022, 0.009, d)
        }
      }
    }
    for (const layer of this.layers) {
      layer.visible = layer.count > 0
      layer.instanceMatrix.needsUpdate = true
      if (layer.instanceColor) layer.instanceColor.needsUpdate = true
    }
  }
  dispose() {
    for (const m of this.layers) {
      m.geometry.dispose()
      m.dispose()
    }
    this.material.dispose()
    this.facade.dispose()
  }
}
