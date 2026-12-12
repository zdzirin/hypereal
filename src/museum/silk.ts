import * as T from 'three'
import { OCTANT } from './plan'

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
function surface() {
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
  // Tangents to the rest surface. Differentiate the travelling waves below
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
  mesh.computeBoundingSphere()
  mesh.boundingSphere!.radius += 2
  return mesh
}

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

export function scarletSilk(light: boolean) {
  const material = new T.ShaderMaterial({
    side: T.DoubleSide,
    transparent: true,
    vertexShader: vertex,
    fragmentShader: fragment,
    uniforms: { time: { value: 0 }, day: { value: Number(light) } },
  })
  const silk = new T.Mesh(surface(), material)
  silk.rotation.y = OCTANT
  return silk
}
