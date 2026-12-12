import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { randomSource } from '../../shared/rooms'

// One draw per sculpture. Each section carries a material index, so the
// painted timber, earthenware and glaze remain distinct after batching.
function assemble() {
  const parts: T.BufferGeometry[] = []
  function add(form: T.BufferGeometry, kind: number, x: number, y: number, z: number) {
    const g = form.index ? form.toNonIndexed() : form
    if (g !== form) form.dispose()
    g.translate(x, y, z)
    g.setAttribute(
      'kind',
      new T.BufferAttribute(new Float32Array(g.attributes.position.count).fill(kind), 1),
    )
    parts.push(g)
  }
  function finish() {
    const geometry = mergeGeometries(parts)
    parts.forEach((p) => p.dispose())
    const m = new T.ShaderMaterial({
      vertexShader: vertex,
      fragmentShader: fragment,
    })
    return new T.Mesh(geometry, m)
  }
  return { add, finish }
}

const vertex = /* glsl */ `
  attribute float kind;
  varying float surface;
  varying vec3 p;
  varying vec3 n;
  varying vec2 st;
  varying vec3 view;
  void main(){
    st = uv;
    p = position;
    surface = kind;
    n = normalize(mat3(modelMatrix)*normal);
    vec4 point = modelMatrix*vec4(position,1.);
    view = cameraPosition-point.xyz;
    gl_Position = projectionMatrix*viewMatrix*point;
  }`

const fragment = /* glsl */ `
  varying float surface;
  varying vec3 p;
  varying vec3 n;
  varying vec3 view;
  varying vec2 st;
  float hash(vec2 q) {
    vec3 k=fract(q.xyx*vec3(.1031,.1030,.0973));
    k+=dot(k,k.yzx+33.33);
    return fract((k.x+k.y)*k.z);
  }
  float grain(vec2 q){
    vec2 k=floor(q);
    vec2 f=fract(q);
    f=f*f*(3.-f-f*2.);
    return mix(mix(hash(k),hash(k+vec2(1,0)),f.x),mix(hash(k+vec2(0,1)),hash(k+1.),f.x),f.y);
  }
  // A cobalt rosette and four corner buds. The toothed petals thin
  // toward the centre where the potter lifted the tip of the brush.
  float pigment(vec2 uv){
    vec2 q=uv-.5;
    float r=length(q);
    float a=atan(q.y,q.x);
    float band=abs(r-.225);
    float petal=cos(8.*a)-band*band*63.;
    float ink=smoothstep(-.06,.15,petal);
    ink+=1.-smoothstep(.044,.057,r);
    ink+=1.-smoothstep(.005,.017,abs(r-.40));
    float corner=length(.5-abs(q));
    ink+=1.-smoothstep(.013,.028,abs(corner-.239));
    ink+=1.-smoothstep(.088,.108,corner);
    return clamp(ink,0.,1.);
  }
  void main(){
    vec3 N = normalize(n);
    vec3 L = normalize(vec3(.49,.86,-.085));
    vec3 V = normalize(view);
    float diffuse=.54+.44*max(0.,dot(N,L))+.14*N.y;
    float spec=pow(max(0.,dot(N,normalize(L+V))),16.);
    float edge=pow(1.-max(0.,dot(V,N)),3.);
    float g=grain(st*62.)-.5;
    float fleck=hash(gl_FragCoord.xy)-.5;
    vec3 col;
    if(surface<.5){
      // Vermilion paint burnished by use. The joints are still dark.
      float knots=grain(st*vec2(11.,34.));
      col=vec3(.815,.165,.08)*(.86+.22*knots+.155*g);
      col*=diffuse*(.83+.17*smoothstep(.16,.44,p.y));
      col+=vec3(.85,.64,.38)*(.28*edge+.65*spec);
      col+=vec3(.17,.116,.075)*max(0.,N.y);
      col*=1.-.2*exp(-22.*abs(p.y-.702));
    } else if(surface<3.5){
      vec3 chalk=vec3(.87,.78,.615);
      float face=smoothstep(.51,.92,N.y);
      float dust=grain(.43*st+p.xz*10.);
      float pattern=pigment(st+.015*g+.003*fleck);
      vec3 blue=mix(chalk,vec3(.115,.248,.379),pattern*(.97+.38*g));
      vec3 glaze=surface<1.5?blue:surface<2.5?vec3(.72,.396,.217):chalk;
      col=mix(vec3(.35,.247,.186),glaze,face);
      col*=diffuse*(.745+.32*dust+.245*g);
      col*=.76+.24*smoothstep(.0,.058,min(min(st.x,st.y),min(1.-st.x,1.-st.y)));
      col+=vec3(.46,.42,.31)*(.44*edge+spec);
      // Seat and narrow, splayed shadows falling across the grout.
      vec2 q=(p.xz+vec2(.18,-.135));
      float shadow=.38*exp(-dot(q,q)*6.);
      shadow+=.28*(1.-smoothstep(.237,.329,max(abs(q.x+.075),abs(q.y-.021))));
      for(int i=0;i<4;i++){
        vec2 leg=vec2(i<2?-.241:.241,i%2==0?-.23:.23);
        vec2 v=p.xz-leg;
        vec2 d=vec2(-.22,.15);
        float t=clamp(dot(v,d)/dot(d,d),0.,1.);
        shadow+=.48*(1.-smoothstep(.013,.04+.05*t,length(v-d*t)));
      }
      col*=1.-min(.76,shadow);
      col*=.51+.49*smoothstep(-.03,.14,p.y);
    }else if(surface<4.5){
      col=vec3(.119,.076,.045)*diffuse+vec3(.28,.2,.095)*(edge+.4*spec);
    }else if(surface<5.5){
      // The yellow is paper stretched over a timber hoop. The shadow of
      // the curved ribs shows through it against the sky.
      vec2 d=st-.5;
      float r=length(d);
      float a=atan(d.x,d.y);
      float rib=pow(abs(cos(a*12.)),85.);
      float fibre=grain(st*vec2(229.,7.))-.5;
      col=mix(vec3(1.,.866,.285),vec3(1.,.64,.039),r*1.45);
      col*=.985+.045*g+.045*fibre-.039*rib;
      col*=1.-.12*smoothstep(.482,.496,r);
      col+=.17*max(0.,d.y);
    }else{
      col=vec3(.059,.06,.054)+vec3(.106,.096,.084)*edge+g*.017;
    }
    col+=fleck*.026;
    gl_FragColor=sRGBTransferEOTF(vec4(clamp(col,0.,1.),1.));
    #include <colorspace_fragment>
  }`

/** The surviving square of floor from 14 Rua da Dobra. The back legs of
 * the chair continue upward to form the two stiles of its sloping back. */
export function tenant() {
  const { add, finish } = assemble()
  const rng = randomSource('14 Rua da Dobra')
  const rail = (w: number, h: number, d: number, x: number, y: number, z: number, tilt = 0) =>
    add(new RoundedBoxGeometry(w, h, d, 1, 0.0065).rotateX(tilt), 0, x, y, z)
  const foot = 0.168
  for (const side of [-1, 1]) {
    const x = side * 0.241
    for (const z of [-0.23, 0.23]) rail(0.049, 0.533, 0.049, x, foot + 0.26, z)
    rail(0.04, 0.065, 0.467, x, 0.652, 0)
    rail(0.04, 0.029, 0.445, x, 0.385, 0)
    rail(0.052, 0.651, 0.049, x, 0.984, 0.258, 0.095)
    rail(0.061, 0.04, 0.057, x, 1.311, 0.289, 0.095)
    rail(0.486, 0.067, 0.046, 0, 0.648, 0.23 * side)
    rail(0.481, 0.038, 0.035, 0, 0.352, 0.23 * side)
  }
  for (let i = -2; i <= 2; i++) rail(0.566, 0.061, 0.109, 0, 0.708, i * 0.111)
  for (let i = -1; i <= 1; i++) rail(0.048, 0.442, 0.027, i * 0.108, 0.996, 0.263, 0.095)
  rail(0.442, 0.05, 0.044, 0, 0.784, 0.244, 0.095)
  rail(0.46, 0.105, 0.043, 0, 1.233, 0.282, 0.095)
  rail(0.368, 0.03, 0.042, 0, 1.285, 0.287)
  for (let i = -2; i <= 2; i++)
    for (let j = -2; j <= 2; j++) {
      const broken = (i === 2 && j === 2) || (i === -2 && j === -1)
      const motif = (i + j) % 2 === 0 ? 1 : rng() > 0.6 ? 2 : 3
      const tile = new T.BoxGeometry(0.352, 0.196, 0.352)
      const pitch = broken ? 0.74 : (rng() - 0.5) * 0.014
      const yaw = broken ? -0.15 : (rng() - 0.5) * 0.029
      add(tile.rotateX(pitch).rotateY(yaw), motif, 0.359 * i, broken ? -0.012 : 0.07, 0.359 * j)
    }
  for (const [x, z, angle] of [
    [-1.13, 0.53, 0.31],
    [0.204, 1.075, -0.43],
    [1.18, -0.6, 0.52],
  ]) {
    add(new T.BoxGeometry(0.353, 0.12, 0.353).rotateX(0.075).rotateY(angle), 1, x, -0.044, z)
  }
  const seat = finish()
  seat.rotation.y = 0.57
  return seat
}

/** Depth makes the procession. At one point on the bridge a smaller
 * black disc near the visitor eclipses the last of the three suns. */
export function procession() {
  const { add, finish } = assemble()
  const disc = (x: number, y: number, d: number, r: number, face: number, tilt = 0) => {
    const drum = new T.CylinderGeometry(r, r, 0.055, 96).rotateX(Math.PI / 2).rotateY(tilt)
    add(drum, face, x, y, -d)
  }
  const suns = [
    [-1.08, 3.56, 8.2, 1.142, 0.091],
    [0.83, 3.086, 12.63, 1.12, -0.04],
    [4.46, 2.88, 18.8, 1.172, 0.074],
  ]
  for (const [x, y, d, r, angle] of suns) {
    disc(x, y, d, r, 5, angle)
    const h = y + 0.16
    add(
      new T.CylinderGeometry(0.035, 0.054, h, 12).rotateZ(-angle),
      4,
      x - h * 0.5 * Math.sin(angle),
      h * 0.5 - 0.12,
      -d + 0.112,
    )
  }
  // Camera is 44 cm short of the centre of the span.
  const [x, y, d, r] = suns[2]
  const fraction = 0.58
  disc(0.44 + (x - 0.44) * fraction, 1.69 + (y - 1.69) * fraction, d * fraction, r * fraction * 0.925, 6)
  return finish()
}
