import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'

const vertex = /*glsl*/ `
attribute vec3 warp;
attribute vec3 weft;
uniform float time;
varying vec3 normalWorld;
varying vec3 point;
varying vec2 coord;
varying float fold;
vec3 wind(vec2 st){
  float s=st.x;
  float t=st.y;
  float slow=s*8.6+t*.9-time*.65;
  float gust=sin(slow);
  float drift=cos(slow*.71+t*1.3);
  float curl=sin(12.5*t + 5.6*s - time*.43 + 2.*gust);
  float ridge=t+.12*sin(9.5*s-.63*time+2.8*t)+.065*cos(5.8*s+1.7*t+time*.22);
  float furrow=sin(32.8*ridge-4.2*s+.37*time);
  float seam=sin(ridge*73.+s*18.-time*.76+1.45*curl);
  float wave=sin(34.*s+11.*t-time*1.1+1.3*drift);
  return vec3(
    .34*drift+.17*curl+.063*furrow,
    .58*gust+.27*curl+.119*furrow+.049*seam+.075*wave+.043*sin(79.*s-12.*t-time*1.2),
    .48*drift+.25*wave+.13*furrow+.15*curl);
}
void main(){
  coord=uv;
  vec3 move=wind(uv);
  const float stepUV=.0006;
  vec3 pu=warp+(wind(uv+vec2(stepUV,0.))-move)/stepUV;
  vec3 pv=weft+(wind(uv+vec2(0.,stepUV))-move)/stepUV;
  normalWorld=normalize(mat3(modelMatrix)*cross(pu,pv));
  point=(modelMatrix*vec4(position+move,1.)).xyz;
  fold=move.y;
  gl_Position=projectionMatrix*viewMatrix*vec4(point,1.);
}`

const fragment = /*glsl*/ `
uniform float day;
varying vec3 normalWorld;
varying vec3 point;
varying vec2 coord;
varying float fold;
void main(){
  vec3 eye=normalize(cameraPosition-point);
  vec3 n=normalize(normalWorld);
  if(dot(n,eye)<0.)n=-n;
  vec3 sun=normalize(vec3(.092,.78,-.86));
  float incidence=dot(n,sun);
  float transmission=max(0.,-incidence);
  float edge=pow(1.-max(dot(n,eye),0.),2.);
  float body=.49+.16*fold+.47*n.y+.22*incidence+.14*transmission+.036*(point.y-6.);
  body+=.125*sin(20.*coord.y+9.*coord.x+fold*.4)-.125*coord.y;
  float sheen=pow(max(dot(n,normalize(sun+eye)),0.),9.);
  float fibres=sin(coord.y*327.+4.*sin(coord.x*32.))*.5+.5;
  vec3 ink=vec3(.247,.045,.041);
  vec3 dye=vec3(.691,.131,.063);
  vec3 scarlet=vec3(.993,.384,.169);
  vec3 tint=mix(ink,dye,smoothstep(-.03,.42,body));
  tint=mix(tint,scarlet,smoothstep(.3,.87,body));
  tint+=vec3(.29,.233,.178)*(sheen+edge*.87);
  vec2 hem=min(coord,1.-coord);
  float lip=1.-smoothstep(.0,.004,min(hem.y,hem.x*3.));
  tint+=vec3(.11,.076,.034)*lip+.018*fibres;
  tint+=vec3(.045,.066,.052)*day;
  gl_FragColor=sRGBTransferEOTF(vec4(tint,.94-.104*transmission));
  #include <colorspace_fragment>
}`

export function fabricMaterial(light: boolean) {
  return new T.ShaderMaterial({
    side: T.DoubleSide,
    transparent: true,
    vertexShader: vertex,
    fragmentShader: fragment,
    uniforms: { time: { value: 0 }, day: { value: Number(light) } },
  })
}

export function prepareFabric(geometry: T.BufferGeometry) {
  for (const name of ['warp', 'weft']) {
    const attribute = geometry.getAttribute('_' + name)
    if (attribute) geometry.setAttribute(name, attribute).deleteAttribute('_' + name)
  }
  geometry.computeBoundingSphere()
  geometry.boundingSphere!.radius += 2
}

// Approach owns and translates its geometry synchronously. Retain that transform
// until the opening GLB arrives, keeping the same disposable geometry object.
class EntranceFabric extends T.BufferGeometry {
  private offset = new T.Vector3()

  override translate(x: number, y: number, z: number) {
    if (this.attributes.position) return super.translate(x, y, z)
    this.offset.set(x, y, z)
    return this
  }

  setSurface(source: T.BufferGeometry) {
    this.copy(source).translate(this.offset.x, this.offset.y, this.offset.z)
    prepareFabric(this)
  }
}

export function scarletSilk(light: boolean) {
  const geometry = new EntranceFabric()
  const silk = new T.Mesh(geometry, fabricMaterial(light))
  silk.visible = false
  const controller = new AbortController()
  geometry.addEventListener('dispose', () => controller.abort())
  const { signal } = controller
  async function load() {
    const response = await fetch('/art/air-silk.glb', { signal })
    if (!response.ok) throw Error(`HTTP ${response.status}`)
    const { scene } = await new GLTFLoader().parseAsync(await response.arrayBuffer(), '')
    const mesh = scene.children[0] as T.Mesh<T.BufferGeometry, T.Material>
    if (!signal.aborted) {
      geometry.setSurface(mesh.geometry)
      silk.visible = true
    }
    mesh.geometry.dispose()
    mesh.material.dispose()
  }
  void load().catch((error) => {
    if (!signal.aborted) console.warn('Entrance silk unavailable', error)
  })
  return silk
}
