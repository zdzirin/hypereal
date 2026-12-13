import * as T from 'three'
import type { Archetype } from '../../shared/museum'
import { Batch, radial } from './atrium-landmark'
import { APOTHEM, OCTANT, SPAN, bench } from './plan'

// Occlusion is baked into the section of each moulding. Batch the whole
// structure, including the head and sill returns, into one indexed draw.
const stone = 0,
  shadow = 1,
  bronze = 2,
  glass = 3,
  basalt = 4
const center = new T.Vector3()
const shell = APOTHEM / Math.cos(OCTANT / 2)

function ring(
  g: Batch,
  r: number,
  y: number,
  R: number,
  Y: number,
  kind: number,
  light: number,
  top = light,
  sides = 96,
) {
  const step = (2 * Math.PI) / sides
  for (let i = 0; i < sides; i++) {
    const a = (i - 0.5) * step,
      b = a + step
    g.quad(radial(a, r, y), radial(b, r, y), radial(b, R, Y), radial(a, R, Y), kind, light, top, [
      i * step * r,
      0,
      (i + 1) * step * r,
      0,
      (i + 1) * step * r,
      Y - y,
      i * step * r,
      Y - y,
    ])
  }
}

function nave(g: Batch) {
  // Two continuous rooflights flank a deep, suspended slab.
  g.box(0, 20.05, 0, 15, 0.1, 15, glass)
  g.box(0, 17.42, 0, 6.2, 1.18, 12.6, stone, 0.67)
  g.box(0, 18.3, 0, 5.96, 0.62, 12.35, shadow)
  for (const z of [-5.35, -2.1, 2.1, 5.35]) {
    g.box(0, 18.1, z, 15, 0.34, 0.18, shadow)
    for (const x of [-2.8, 2.8]) g.box(x, 19, z, 0.095, 2, 0.095, bronze, 0.55)
  }
  for (const sign of [-1, 1]) {
    g.box(0, 19.88, sign * 6.76, 9.4, 0.32, 2.84, stone, 0.86)
    g.box(sign * 6.96, 19.84, 0, 0.24, 0.32, 14, shadow)
    g.box(sign * 2.86, 16.82, 0, 0.044, 0.04, 12.5, shadow)
    for (let i = -2; i <= 2; i++) g.box(sign * 2.86, 16.8, i * 2.6, 0.065, 0.035, 0.1, glass)
  }
  for (let i = 0; i < 8; i++) {
    g.place(radial(i * OCTANT, APOTHEM, 0), -i * OCTANT)
    for (const sign of [-1, 1]) {
      g.box(sign * (SPAN / 2 - 0.16), 10, 0.06, 0.29, 20, 0.2, stone, 0.84)
      g.box(sign * (SPAN / 2 - 0.19), 12.55, 0.22, 0.32, 14.9, 0.27, stone, 0.93)
      g.box(sign * (SPAN / 2 - 0.36), 12.55, 0.04, 0.027, 14.9, 0.086, shadow)
    }
    for (const y of [5, 7.5, 10, 12.5, 15, 17.5]) {
      g.box(0, y, 0.008, SPAN, 0.042, 0.025, shadow, 0.62)
      g.box(0, y - 0.052, 0.026, SPAN, 0.06, 0.072, stone, 0.83)
    }
  }
  g.place()
  g.box(bench.x, 0.39, bench.z, bench.width, 0.12, bench.length, basalt)
  for (const sign of [-1, 1]) {
    g.box(bench.x, 0.165, sign * 1.02, 0.53, 0.33, 0.17, basalt, 0.74)
    g.box(bench.x, 0.018, sign * 1.02, 0.49, 0.036, 0.15, shadow)
  }
}

function enfilade(g: Batch) {
  g.box(0, 10.55, 0, 15, 0.1, 15, glass)
  for (let i = 0; i < 8; i++) {
    g.place(radial(i * OCTANT, APOTHEM, 0), -i * OCTANT)
    // Three nested post-and-lintel frames. Splay the piers towards the
    // room, leaving the labels on paired walls and every door clear.
    for (let j = 0; j < 3; j++) {
      const z = 0.12 + j * 0.22,
        h = 6.75 + j * 0.55,
        x = 2.75 - j * 0.052
      for (const s of [-1, 1]) {
        g.box(s * (x + 0.068), h / 2, z, 0.136, h, 0.24, stone, 0.82 + 0.07 * j)
        g.box(s * x, h / 2, z + 0.114, 0.034, h, 0.044, bronze)
        g.box(s * (x + 0.131), h / 2, z + 0.115, 0.018, h, 0.026, shadow)
      }
      g.box(0, h + 0.27, z, 2 * x + 0.27, 0.54, 0.24, stone, 0.79 + j * 0.08)
      g.box(0, h, z + 0.114, 2 * x, 0.042, 0.05, bronze)
      g.box(0, h + 0.529, z + 0.115, 2 * x, 0.018, 0.025, shadow)
    }
    g.box(0, 8.73, 0.38, SPAN, 0.72, 0.87, stone, 0.9)
    g.box(0, 9.1, 0.38, SPAN, 0.055, 0.9, bronze)
    g.box(0, 9.24, 0.43, SPAN, 0.21, 0.96, stone, 1.1)
    g.box(0, 9.38, 0.42, SPAN, 0.045, 0.92, glass)
    g.box(0, 9.77, 0.18, SPAN, 0.82, 0.43, stone, 1.32)
  }
  g.place()
  for (const x of [-5.475, -1.825, 1.825, 5.475]) {
    for (const turn of [0, Math.PI / 2]) {
      g.place(center, turn)
      g.box(x, 9.96, 0, 0.46, 1.08, 14.8, stone, 1.12)
      g.box(x, 9.41, 0, 0.5, 0.11, 14.8, stone, 0.9)
      g.box(x, 9.342, 0, 0.043, 0.03, 14.8, bronze, 0.74)
    }
  }
}

function rotunda(g: Batch) {
  // Above the eight hanging walls an annular cornice carries a sixteen
  // sided drum. The two rings overlap at the ledge to close the spandrels.
  ring(g, 6.27, 5.48, shell + 0.02, 5.48, stone, 0.86, 0.59)
  ring(g, 6.28, 5.48, 6.28, 5.61, bronze, 1.1)
  ring(g, 6.28, 5.61, 6.83, 5.76, stone, 1.1, 0.56)
  ring(g, 6.83, 5.76, 6.83, 6.51, shadow, 0.54)
  ring(g, 6.79, 6.32, 6.79, 6.38, glass, 0.78)
  ring(g, 6.83, 6.5, 6.42, 6.55, bronze, 0.77)
  ring(g, 6.42, 6.55, 6.42, 6.9, stone, 0.61, 1.12)
  ring(g, 6.42, 6.9, 7.21, 6.9, stone, 0.72, 0.29)
  ring(g, 7.2, 6.88, 7.2, 16.12, stone, 0.42, 1.44, 16)
  for (let i = 0; i < 16; i++) {
    const a = (i * Math.PI) / 8
    g.place(radial(a, 7, 0), -a)
    for (const s of [-1, 1]) {
      g.box(s * 1.24, 11.45, 0.15, 0.31, 9.1, 0.51, stone, 0.85)
      g.box(s * 1.23, 11.45, 0.434, 0.15, 9.1, 0.07, stone, 1.15)
      g.box(s * 1.084, 11.45, 0.399, 0.026, 9.1, 0.036, bronze)
    }
    for (let j = -5; j <= 5; j++) g.box(j * 0.178, 11.45, -0.011, 0.073, 9.1, 0.12, stone, 0.82)
  }
  g.place()
  ring(g, 7.32, 16, 6.33, 16, shadow, 0.64)
  ring(g, 6.33, 15.96, 6.33, 16.13, bronze, 1.13)
  ring(g, 6.33, 16.13, 4.28, 17.33, stone, 0.77, 1.6)
  ring(g, 4.28, 17.33, 4.28, 17.43, shadow, 1)
  ring(g, 4.28, 17.43, 4.18, 17.5, bronze, 1.36)
  ring(g, 4.18, 17.5, 4.18, 18, glass, 1.14)
  ring(g, 4.18, 18, 0, 18, glass, 0.98)
  ring(g, 4.37, 17.24, 4.45, 17.19, bronze, 1)
  ring(g, 5.94, 16.34, 5.99, 16.31, bronze, 0.8)
}

export function structure(
  style: Exclude<Archetype, 'chamber'>,
  concrete: T.Texture,
  stoneMap: T.Texture,
) {
  const g = new Batch()
  const build = { nave, rotunda, enfilade }[style]
  build(g)
  const geometry = g.build()
  geometry.computeVertexNormals()
  const material = new T.ShaderMaterial({
    side: T.DoubleSide,
    defines: { [style.toUpperCase()]: 1 },
    uniforms: { grainMap: { value: style === 'nave' ? concrete : stoneMap } },
    vertexShader: /* glsl */ `
      attribute vec2 finish;
      varying vec3 local, wallN, eyeRay;
      varying vec2 tex, role;
      void main() {
        role=finish;
        tex=uv;
        local=position;
        wallN=mat3(modelMatrix)*normal;
        vec4 world=modelMatrix*vec4(position,1.);
        eyeRay=world.xyz-cameraPosition;
        gl_Position=projectionMatrix*viewMatrix*world;
      }`,
    fragmentShader: /* glsl */ `
      uniform sampler2D grainMap;
      varying vec3 local, wallN, eyeRay;
      varying vec2 tex, role;
      void main(){
        vec3 N=normalize(wallN)*(gl_FrontFacing?1.:-1.);
        vec3 V=normalize(-eyeRay);
        float grain=texture2D(grainMap,tex*.27).r-.61;
        float edge=pow(1.-clamp(dot(N,V),0.,1.),3.);
        float y=local.y;
        float key=dot(N,normalize(vec3(.66,.48,-.48)));
        float shade=.86+.21*key+.09*N.y;
        vec3 c;
        if(role.x<.5){
          #ifdef NAVE
            c=mix(vec3(.33,.32,.30),vec3(.78,.85,.92),pow(y/20.,2.8));
            if(N.y<-.8) c=vec3(.4,.39,.37);
          #elif defined(ROTUNDA)
            c=mix(vec3(.27,.35,.4),vec3(.69,.79,.85),smoothstep(5.,18.,y));
            shade+=.19*N.y;
          #else
            c=vec3(.86,.785,.68)*(.82+.28*smoothstep(4.,10.,y));
          #endif
          vec2 joint=abs(fract(tex/vec2(2.3,1.25)+.5)-.5);
          float aa=max(.001,max(fwidth(tex.x),fwidth(tex.y)));
          float seam=(1.-smoothstep(.001,.004+aa,min(joint.x,joint.y)))*min(1.,.012/aa);
          c*=shade*(1.+grain*.86-.26*seam);
        }else if(role.x<1.5) c=vec3(.086,.081,.071)*shade;
        else if(role.x<2.5) c=vec3(.56,.406,.25)*shade+vec3(.46,.39,.29)*edge;
        else if(role.x<3.5){
          c=vec3(1.08,1.1,1.14);
          #ifdef ENFILADE
            vec2 bay=abs(fract(local.xz/3.65+.5)-.5);
            c=mix(vec3(1.035,1.035,1.01),vec3(.8,.855,.91),smoothstep(.15,.5,max(bay.x,bay.y)));
          #endif
          #ifdef ROTUNDA
            c=mix(vec3(.66,.81,.92),vec3(1.12),smoothstep(0.,4.2,length(local.xz)));
          #endif
        }else c=vec3(.139,.15,.156)*(shade+.35*N.y+grain)+.09*edge;
        gl_FragColor=sRGBTransferEOTF(vec4(c*role.y,1.));
        #include <colorspace_fragment>
      }`,
  })
  return { geometry, material }
}
