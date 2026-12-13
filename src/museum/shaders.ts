import * as T from 'three'
import { plaza } from './atrium-materials'
import { WIDTH, WINDOW } from './labyrinth'
import { bench, CROSS_HALF, HUB_RADIUS, INTERVAL, SEA_LEVEL, REVEAL, VOID_RADIUS } from './plan'

// Work in display colours for the hand-graded materials, then return to linear light
// before the renderer writes to either the reflection buffer or the screen.
const output = /* glsl */ `
  gl_FragColor = sRGBTransferEOTF(vec4(clamp(result,0.,1.),1.));
  #include <colorspace_fragment>
`

export const surfaceVertex = /* glsl */ `
  varying vec2 tex;
  varying vec3 local;
  varying vec3 world;
  varying vec3 wallT;
  varying vec3 wallN;
  varying vec3 eyeRay;
  void main(){
    wallT=normalize(modelMatrix[0].xyz);
    wallN=normalize(mat3(modelMatrix)*normal);
    tex=uv;
    local=position;
    world=(modelMatrix * vec4(position,1.)).xyz;
    eyeRay=world-cameraPosition;
    gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
  }`

// Ignore camera translation, including the bridge rebase and the reflected eye.
// Draw at the far plane so every opaque surface occludes the projection.
export const skyVertex = /* glsl */ `
  varying vec3 eyeRay;
  void main(){
    eyeRay=position;
    vec4 clip=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);
    gl_Position=clip.xyww;
  }`

const noise = /* glsl */ `
  float fleck(vec2 xy){
    vec3 p = fract(xy.xyx*0.1031);
    p += dot(p,p.yzx+33.33);
    return fract((p.x+p.y)*p.z)-.5;
  }
  float gaussian(vec2 x) { return exp(-dot(x,x)); }
  float shadow(vec2 p,vec2 halfSize,float spread) {
    vec2 q = abs(p)-halfSize;
    return 1.-smoothstep(0.,spread,length(max(q,0.)));
  }
`

export const grading = /* glsl */ `
  vec3 gradeHighlight(vec3 c) {
    float l = max(c.r, max(c.g, c.b));
    if (l <= .78) return c;
    float shoulder = .78 + .22 * (1. - exp(-(l - .78) / .22));
    return c * (shoulder / l);
  }
`

export const horizonUniforms = /* glsl */ `
  uniform float voidLight;
  uniform vec3 voidHorizon;
  uniform sampler2D skyA, skyB;
  uniform float hasSkyA, hasSkyB, bridgeMix;
  uniform vec2 bridgeDir;
`

export type MistUniforms = {
  voidLight: T.IUniform<number>
  voidHorizon: T.IUniform<T.Color>
  skyA: T.IUniform<T.Texture | null>
  skyB: T.IUniform<T.Texture | null>
  hasSkyA: T.IUniform<number>
  hasSkyB: T.IUniform<number>
  bridgeMix: T.IUniform<number>
  bridgeDir: T.IUniform<T.Vector2>
}

export function mistUniforms(sky?: Partial<MistUniforms>) {
  return {
    voidLight: sky?.voidLight ?? { value: 0 },
    voidHorizon: sky?.voidHorizon ?? { value: new T.Color(0x0e1412) },
    skyA: sky?.skyA ?? { value: null },
    skyB: sky?.skyB ?? { value: null },
    hasSkyA: sky?.hasSkyA ?? { value: 0 },
    hasSkyB: sky?.hasSkyB ?? { value: 0 },
    bridgeMix: sky?.bridgeMix ?? { value: 0 },
    bridgeDir: sky?.bridgeDir ?? { value: new T.Vector2() },
    hasMist: { value: sky ? 1 : 0 },
  }
}

export const horizonFog = /* glsl */ `
  const float horizonTau = 6.2831853;
  float mistFactor(float d) {
    return 1. - exp(-max(0., d - 42.) * .009) * (1.-smoothstep(177.,228.,d));
  }
  vec3 horizonMist(vec3 dir) {
    vec2 xz = dir.xz;
    float len = length(xz);
    float u = len > .00001 ? fract(atan(xz.x, -xz.y) / horizonTau + .5) : .5;
    vec3 mistA = voidHorizon;
    if (hasSkyA > 0.) {
      vec3 sA = (texture2D(skyA, vec2(u - .03, .355)).rgb
               + texture2D(skyA, vec2(u, .355)).rgb
               + texture2D(skyA, vec2(u + .03, .355)).rgb) / 3.;
      mistA = mix(voidHorizon, sA, hasSkyA);
    }
    vec3 mistB = voidHorizon;
    if (hasSkyB > 0.) {
      vec3 sB = (texture2D(skyB, vec2(u - .03, .355)).rgb
               + texture2D(skyB, vec2(u, .355)).rgb
               + texture2D(skyB, vec2(u + .03, .355)).rgb) / 3.;
      mistB = mix(voidHorizon, sB, hasSkyB);
    }
    float t = smoothstep(.06, .94, bridgeMix);
    if (t > 0. && t < 1. && len > .00001) {
      float ahead = dot(xz / len, bridgeDir);
      t = clamp(t + .35 * ahead * smoothstep(0., .42, min(bridgeMix, 1. - bridgeMix)), 0., 1.);
    }
    return mix(mistA, mistB, t);
  }
`

// The reflected sky and the water beyond the reflection buffer use the same
// direction field. Measure the pixel footprint before wrapping into atlas cells.
const voidSky = /* glsl */ `
  ${horizonUniforms}
  ${horizonFog}
  uniform sampler2D glyphs;
  uniform vec2 hub;
  uniform float time;
  const float tau = 6.2831853;
  const float rowsPerRad = 126.0 / 1.5707963;

  vec3 cellSeed(vec2 id) {
    vec3 p = fract(id.xyx * vec3(.1031,.1030,.0973));
    p += dot(p, p.yxz + 33.33);
    return fract((p.xxy + p.yzz) * p.zyx);
  }

  vec3 voidColor(vec3 d, float lod, float energy) {
    if (d.y <= 0.) return voidHorizon;
    float mist = sin(dot(d,vec3(3.1,4.6,-2.4)) + .20*time)
               * cos(dot(d,vec3(1.9,-3.8,5.1)) - .15*time);
    vec3 zenith = mix(vec3(3.,5.,5.), vec3(222.,228.,226.), voidLight) / 255.;
    vec3 sky = mix(voidHorizon,zenith,1.-(1.-d.y)*(1.-d.y));
    sky += .006 * mist * smoothstep(0.,.13,d.y);

    // Equal angular steps from the zenith. Smooth latitude & row drift keeps
    // the text cohesive without tearing rows or pinching at the pole.
    float radius = length(d.xz);
    float flow = sin(dot(d,vec3(6.2,-3.0,5.2)) + .42*time + 1.35*mist);
    float polarMask = smoothstep(.04,.24,radius);
    float r = atan(radius,d.y) * rowsPerRad + .55*flow*radius;
    float row = floor(r + .5);
    vec2 cell;
    float column = 0.;
    float az = atan(d.x,-d.z) / tau + .5;
    if (row == 0.) {
      // One tangent-plane glyph at the pole, where longitude is undefined.
      cell = d.xz * rowsPerRad * vec2(1.5,1.);
    } else {
      float ring = sin(row/rowsPerRad) * rowsPerRad;
      float count = floor(tau * ring * 1.5 + .5);
      vec3 rowRand = cellSeed(vec2(row, 19.));
      float rowMask = smoothstep(2., 8., row);
      float rowDrift = .26 * rowMask * sin(row*.37 - .38*time + rowRand.x*tau)
                     + mod(.075 * time * rowMask * (rowRand.y - .5), count);
      float x = az * count + rowDrift + fract(row*.618);
      column = mod(floor(x),count);
      cell = vec2(fract(x)-.5,row-r);
      // Project the innermost rings onto each letter's tangent plane.
      if (row < 6.) {
        float angle = cell.x * tau / count;
        cell = vec2(1.5*r*sin(angle), row-r*cos(angle));
      }
    }

    // Broad sweeping directional/elevation swell + counter-drifting diagonal current
    // moving gracefully through the letter field.
    float w1 = (.64 * time - dot(d,vec3(2.9,3.6,-2.0))) / tau;
    float w2 = (.45 * time + dot(d,vec3(-4.6,3.1,3.9))) / tau;
    float swell = -cos(tau * w1 + .38 * mist);
    float counter = sin(tau * w2 - .30 * flow);
    float sheenBand = sin(dot(d,vec3(7.5,10.0,-5.0)) - .52*time + .85*flow);
    float grad = smoothstep(-.86,.96,.72*swell + .36*counter + .09*sheenBand);

    // Monotonic wave-front clock: faster subtle glyph cycling along passing gradient
    // wave fronts, calmer in quiet troughs, immune to large-time drift.
    vec3 seed = cellSeed(vec2(column,row)+1.);
    float waveClock = .72 * (w1 - .125 * sin(tau * (w1 + .12)))
                    + .28 * (w2 - .105 * sin(tau * w2));
    float tick = floor((4.5 + 8.0 * seed.y * seed.y) * waveClock
                     + (.04 + .09 * seed.z) * time + seed.x * 19.3);
    float index = floor(fract(seed.z + tick*.381966) * 64.);
    vec2 uv = vec2((index + .5 + clamp(cell.x,-.5,.5))/64., .5 + .75*cell.y);
    float rawInk = textureLod(glyphs,uv,lod).a;
    float ink = clamp(rawInk * (1. + .18 * lod), 0., 1.) * (1.-smoothstep(.41,.5,abs(cell.x)));

    // Gentle downward-drifting column phase offsets and row stream modulation.
    float colBand = mod(floor(az * 640.), 640.);
    float colRand = cellSeed(vec2(colBand, 43.)).x;
    float colStream = .5 + .5 * sin(r * .36 - time * (.50 + .55 * colRand) + colRand * tau);
    float rowWave = .5 + .5 * sin(r * .80 - .48 * time + 2.0 * flow);
    float stream = mix(rowWave, mix(rowWave, colStream, .40), polarMask);

    float density = .60 + .28*grad + .08*stream;
    float strength = (.64 + .18*seed.y + .14*stream) * (.42 + .64*grad);
    strength *= smoothstep(-.09,.09,density-seed.x) * smoothstep(0.,.019,d.y);

    // Tight, near-monochrome tonal range hugging the background with a whisper-muted sage undertone.
    float tone = .5 + .5 * sin(dot(d,vec3(3.2,-4.0,2.5)) + .28*time + .7*mist);
    vec3 darkTrough = mix(vec3(.112,.124,.117), vec3(.126,.138,.131), tone);
    vec3 darkCrest  = mix(vec3(.228,.252,.239), vec3(.248,.270,.258), tone);
    vec3 darkInk = mix(darkTrough, darkCrest, grad);

    vec3 lightTrough = mix(vec3(.784,.806,.796), vec3(.802,.822,.813), tone);
    vec3 lightCrest  = mix(vec3(.614,.643,.631), vec3(.638,.666,.654), tone);
    vec3 lightInk = mix(lightTrough, lightCrest, grad);

    return mix(sky, mix(darkInk, lightInk, voidLight), clamp(ink*strength*(1.+.22*energy), 0., 1.));
  }

  vec3 atmosphere(sampler2D panorama, vec2 uv) {
    // Ocean occupies the lower third of the source. Start just above the
    // waterline and dissolve radial longitude compression smoothly before the zenith.
    vec2 st = vec2(uv.x, .34 + .66*uv.y);
    vec3 rgb = textureLod(panorama,st,0.).rgb;
    float dy = sin(clamp(uv.y,0.,1.)*1.5707963);
    if (dy > .48) {
      vec3 cap = (textureLod(panorama,vec2(.125,.97),0.).rgb
               + textureLod(panorama,vec2(.375,.97),0.).rgb
               + textureLod(panorama,vec2(.625,.97),0.).rgb
               + textureLod(panorama,vec2(.875,.97),0.).rgb) * .65
               + (textureLod(panorama,vec2(.0,.89),0.).rgb
               + textureLod(panorama,vec2(.25,.89),0.).rgb
               + textureLod(panorama,vec2(.5,.89),0.).rgb
               + textureLod(panorama,vec2(.75,.89),0.).rgb) * .35;
      float t = smoothstep(.48,.96,dy);
      rgb = mix(rgb,cap*.25,t*t*(3.-2.*t));
    }
    return rgb;
  }

  float rectangle(vec2 p, vec2 halfSize, vec2 scale) {
    vec2 q = (abs(p)-halfSize)*scale;
    return max(q.x,q.y);
  }

  // Signed angular distance to the union. Internal edges leave no grid lines.
  float aperture(vec2 uv, float radius, float widen) {
    vec2 grid = vec2(12.,4.);
    vec2 p = uv*grid;
    p.x = mod(p.x+.43*floor(p.y)+.17,grid.x);
    vec2 id = floor(p);
    vec3 seed = cellSeed(id+7.);
    vec3 shape = cellSeed(id+37.);
    vec2 scale = tau*vec2(radius,.25)/grid;
    vec2 size = (vec2(.14,.11)+shape.xy*vec2(.13,.16))*(1.+.18*widen);
    vec2 side = sign(seed.xy-.5);
    vec2 local = fract(p)-.5;
    p = local-(seed.xy-.5)*(.94-2.*size);
    float window = rectangle(p,size,scale);
    window = min(window,rectangle(p+side*size*.93,size*vec2(.68,.72),scale));
    if (shape.z > .48)
      window = min(window,rectangle(p+side*size*vec2(1.68,.37),size*vec2(.39,.42),scale));

    // A short travelling slit in scattered cells every few seconds.
    float cycle = time*.27;
    float t = fract(cycle);
    if (t > .06 && t < .16) {
      vec3 slit = cellSeed(id+floor(cycle)+61.);
      if (slit.z < .26) {
        vec2 q = local-(slit.xy-.5)*vec2(.38,.78)-vec2(t-.11,0.);
        float pulse = sin((t-.06)*31.416);
        window = min(window,rectangle(q,vec2(.24*pulse,.005),scale));
      }
    }
    return window;
  }

  vec3 skyDome(vec3 d) {
    float pixel = max(.00001,max(length(dFdx(d)),length(dFdy(d))));
    float lod = clamp(log2(48.*rowsPerRad*pixel)-.52,0.,2.25);
    // Mirror the glyph dome only beneath the rotunda. The floor and walls
    // mask the cutouts. Rays beyond the ocean still see the panorama horizon.
    if (d.y < 0. && cameraPosition.y > 0.) {
      vec2 p = cameraPosition.xz - d.xz * (cameraPosition.y / d.y);
      vec2 local = vec2(p.x-p.y,p.x+p.y)*.70710678 - hub;
      if (length(local) < ${HUB_RADIUS}) return voidColor(vec3(d.x,-d.y,d.z),lod,1.);
    }
    if (hasSkyA+hasSkyB == 0.) return voidColor(d,lod,0.);
    float radius = length(d.xz);
    float u = radius > .00001 ? fract(atan(d.x,-d.z)/tau+.5) : .5;
    vec2 uv = vec2(u,max(0.,atan(d.y,radius))*4./tau);
    float pole = smoothstep(.04,.27,radius);
    float travel = smoothstep(0.,.42,min(bridgeMix,1.-bridgeMix));
    // Leave time to clear the deep stone reveals before the first tiles fall.
    float phase = smoothstep(.06,.94,bridgeMix)-.5;
    float width = .097;
    if (travel > 0.) {
      // Quantize the forward dot product at each tile centre so a whole
      // rectangle switches together. Coarse blocks carry smaller fragments.
      vec2 tile = floor(uv*vec2(80.,22.));
      float angle = ((tile.x+.5)/80.-.5)*tau;
      float ahead = dot(vec2(sin(angle),-cos(angle)),bridgeDir);
      vec3 block = cellSeed(floor(tile*.5)+11.);
      vec3 chip = cellSeed(tile+23.);
      phase += pole*(.263*ahead + .074*(block.x-.5) + .038*(chip.x-.5));
      width += .028*pole*block.y;
    }
    float frontier = abs(phase)-width;
    float rift = 1.-step(0.,frontier);
    float present = phase < 0. ? hasSkyA : hasSkyB;
    float energy = travel*rift;
    if (present == 0.) return voidColor(d,lod,energy);

    float cut = aperture(uv,radius,travel);
    float mask = smoothstep(mix(.08,.04,travel),mix(.19,.14,travel),d.y)*pole;
    float open = mask*(1.-smoothstep(-.5*pixel,.5*pixel,cut));
    float rim = mask*(1.-smoothstep(.65*pixel,1.65*pixel,abs(cut)));
    float flash = 1.-smoothstep(.002,.014,abs(frontier));
    float cover = present*(1.-rift)*(1.-open);
    vec3 color = vec3(0.);
    if (cover > 0.) {
      color = phase < 0. ? atmosphere(skyA,uv) : atmosphere(skyB,uv);
      if (d.y < .08) color = mix(horizonMist(d),color,smoothstep(0.,.08,d.y));
    }
    if (cover < 1.) color = mix(voidColor(d,lod,energy),color,cover);
    vec3 silver = mix(vec3(.78,.88,.83),vec3(.94,.98,.95),voidLight);
    float gleam = max(mix(.16,.13,voidLight)*rim*(1.-rift), .21*flash*(1.-open));
    return mix(color,silver,present*gleam);
  }
`

// Same material roles in the wall lighting and the local mirror.
const galleryStyle = /* glsl */ `
  uniform int galleryStyle;
  const int CLASSIC=0, NAVE=1, ROTUNDA=2, ENFILADE=3;
`

export const wallFragment = /* glsl */ `
  varying vec3 local;
  varying vec3 world;
  uniform sampler2D stone;
  uniform float offset;
  uniform float day;
  uniform float gate;
  uniform float h;
  uniform float pictureY;
  ${galleryStyle}
  uniform float w;
  uniform vec4 frame;
  uniform vec3 tint;
  uniform float finish;
  varying vec3 wallT;
  varying vec3 wallN;
  uniform sampler2D wallMap;
  uniform sampler2D wallNormal;
  uniform float wallRepeat;
  uniform float wallStrength;
  uniform bool hasWall;
  // Preserve the hand-graded light at a flat texel while letting grazing light catch relief.
  float relief(vec3 n, vec3 base, vec3 L) {
    return clamp(1. + 0.92 * (dot(n, L) - dot(base, L)), 0.62, 1.38);
  }
  float sheen(vec3 n, vec3 V, vec3 L, float power) {
    vec3 H = normalize(L + V);
    return pow(max(0., dot(n, H)), power);
  }
  ${noise}
  ${grading}
  ${horizonUniforms}
  uniform float hasMist;
  ${horizonFog}
  void main(){
    float x=local.x;
    float y=world.y;
    vec2 p=vec2(x,y);
    float side=w*.5-abs(x);
    vec2 uv=p/vec2(5.75,5.75)+offset;
    float grain=texture2D(stone,uv).r;
    float grit=texture2D(stone,uv*3.1).r;
    float albedo=.96 + (grain-.69)*.88 + (grit-.65)*.24;
    bool mapped=hasWall;
    vec3 N=normalize(wallN);
    if(!gl_FrontFacing) N=-N;
    vec3 toCam=cameraPosition-world;
    float camDist=length(toCam);
    vec3 V=toCam/max(.001,camDist);
    vec3 n=N;
    vec3 colour=vec3(0.);
    if(mapped){
      vec2 st=p/max(.001,wallRepeat)+offset;
      colour=texture2D(wallMap,st).rgb;
      vec3 bump=(texture2D(wallNormal,st).rgb)*2.-1.;
      bump.xy*=wallStrength * 1.45;
      n=normalize(wallT*bump.x+vec3(0.,bump.y,0.)+N*max(.001,bump.z));
      albedo=1.;
    }
    // Corners absorb light. A concealed strip washes the upper wall.
    float ao=(.6+.4*smoothstep(0.,1.45,side)) * (.65+.35*smoothstep(.0,.72,y));
    float rim=exp(-max(0.,h-y)*3.1);
    float wash=gaussian((p-vec2(0.,2.55))/vec2(3.8,3.2));
    vec3 cool = mix(tint,vec3(.635,.608,.566),day);
    float diffuse=1.;
    float grazing=1.;
    float spec=0.;
    if(mapped){
      cool=colour;
      vec3 trackL=normalize(N*1.15-wallT*x*0.7+vec3(0.,max(0.6,h-y),0.));
      vec3 rakeL=normalize(N*0.26+vec3(0.,1.,0.));
      diffuse=relief(n,N,trackL);
      grazing=relief(n,N,rakeL);
      wash*=diffuse;
      rim*=grazing;
      spec=sheen(n,V,trackL,22.)*(.045+.085*wash)+sheen(n,V,rakeL,14.)*(.055*rim);
    }
    vec3 gold = vec3(1.,.85,.67);
    vec3 result=cool*(.84*mix(1.,diffuse,.72)+.22*wash);
    result+=mix(vec3(.05,.045,.035),vec3(.14,.131,.121),day)*pow(y/h,1.9)*grazing;
    result+=gold*rim*mix(.31,.165,day);
    if(mapped) result+=gold*spec;
    // Light from the two long roof slots grazes the cast lifts. The
    // suspended slab shades the ends more than the two longitudinal walls.
    if(galleryStyle==NAVE){
      float sky=pow(clamp(y/h,0.,1.),2.25);
      float slot=.45+.55*abs(N.x);
      float shafts=smoothstep(-.35,.24,x+1.65-.24*(h-y));
      float light=sky*slot+.22*shafts*smoothstep(2.,16.,y);
      vec3 concrete=mix(vec3(.42,.419,.405),cool,.48);
      result=concrete*(.67+.49*light)*grazing;
      result+=vec3(.38,.47,.56)*light+vec3(.2,.25,.3)*rim;
      vec2 lift=vec2(w/3.,2.5);
      vec2 edge=abs(fract((p+vec2(w/6.,0.))/lift+.5)-.5)*lift;
      float hole=length(edge-vec2(.24,.27));
      result*=1.-.28*(1.-smoothstep(.001,.008+fwidth(x),edge.x))
                -.42*(1.-smoothstep(.021,.032+fwidth(y),hole));
      result*=1.-.21*exp(-edge.y*6.);
    }else if(galleryStyle==ROTUNDA){
      result=result*.64+vec3(.058,.105,.14)*(.8+.58*wash);
      result*=1.-.66*smoothstep(4.5,5.5,y);
    }else if(galleryStyle==ENFILADE){
      vec3 travertine=mix(vec3(.836,.764,.668),cool,.29);
      result=travertine*(.78+.18*wash+.2*smoothstep(4.,9.,y))*diffuse;
      float joint=abs(fract(y/.81+.5)-.5);
      result*=1.-.16*(1.-smoothstep(.001,.006+fwidth(y),joint));
      result*=.74+.26*smoothstep(0.,.76,side);
    }
    if(gate<.5){
      // Two diffused ellipses model the cross-lit picture plane.
      float breadth = 1.92 + max(0.,4.3-y)*.32;
      float cone = 1.-smoothstep(.68*breadth,1.2*breadth,abs(x));
      vec2 l=(p-vec2(0.,2.75))/vec2(2.63,2.22);
      float focus=gaussian(l);
      float lobe=gaussian(vec2((abs(x)-1.06)/1.14,(y-3.32)/1.98));
      float pool = (.62*focus+.17*lobe+.21*cone*smoothstep(0.,1.6,y)) * (1.-smoothstep(4.15,5.65,y));
      pool*=diffuse;
      result+=mix(vec3(.42,.33,.22),vec3(.22,.208,.185),day)*pool*(galleryStyle==ENFILADE ? .43:1.);
      // Pigment, grain and light belong to the room. Keep the canvases
      // independently lit so their colours hold from one gallery to another.
      if(hasWall || galleryStyle!=CLASSIC){
        result*=.73+.27*smoothstep(0.,1.,side);
      } else if(finish>.5 && finish<1.5){
        result=mix(result,tint+vec3(.29,.36,.46)*pool,.71);
        result*=.73+.27*smoothstep(0.,1.,side);
        result+=vec3(.13,.17,.25)*exp(-abs(h-y-.6)*1.85);
      } else if(finish>1.5 && finish<2.5) {
        float knots=texture2D(stone,p*vec2(.22,.072)).r-.52;
        float wood=texture2D(stone,vec2(x*2.8+knots*.2,y*.14)).r;
        float plank=abs(fract((x+w*.5)*16./w)-.5);
        float band=1.-smoothstep(.474,.5,plank);
        result=mix(result,tint+vec3(.5,.27,.16)*pool,.51)*(.79+wood*.35);
        result*=.76+.24*band;
        result*=1.-.48*step(y,.52);
        result*=1.-.51*smoothstep(4.35,5.45,y);
      } else if(finish>2.5 && finish<3.5){
        result=mix(result,tint+vec3(.43,.43,.35)*pool,.66);
        float salt=texture2D(stone,p*.08).r-.54;
        result*=.89+.38*salt;
        if(y<.52){
          vec2 tile=p*vec2(24./w,4.);
          float edge=min(abs(fract(tile.x+.5)-.5),abs(fract(tile.y+.5)-.5));
          result=vec3(.128,.238,.224)*(.91+fleck(floor(tile))*.29)+vec3(.14,.16,.125)*(1.-smoothstep(.0,.025+fwidth(y),edge));
        }
        result+=vec3(.082,.125,.12)*exp(-abs(h-y-.57)*1.68);
      } else if(finish>3.5) {
        result*=.68+.22*pool;
        result+=vec3(.68,.43,.046)*exp(-abs(y-5.27)*4.9);
      }
      // Contact and penumbra below the stretcher.
      vec2 c = p-vec2(0.,pictureY);
      vec2 bounds=frame.xy;
      if(frame.z>0.) {
        if(x<0.) bounds=frame.zw;
        c.x-=sign(x)*1.34;
      }
      float shade=shadow(c+vec2(.018,.11),bounds,.18);
      float contact=shadow(c+vec2(0.,.034),bounds,.055);
      result *= 1.-.27*shade-.38*contact;
      result *= 1.-.09*shadow(c,bounds,.45);
    } else {
      float dist=length(p-vec2(0.,2.18))-2.52;
      result += gold*(.13+.10*day)*exp(-max(0.,dist)*.94);
      result *= 1.-.39*exp(-max(0.,dist)*24.);
    }
    // Narrow vertical casting joints and form ties.
    vec2 joint=abs(fract((p+vec2(w*.16667,0.))/vec2(w/3.,h*.5)+.5)-.5)*vec2(w/3.,h*.5);
    float aa=max(fwidth(x),fwidth(y));
    float seam=1.-smoothstep(.0002,.004+aa,min(joint.x,joint.y));
    vec2 ties=abs(fract(p/vec2(w/3.,h*.5)+.5)-.5)*vec2(w/3.,h*.5);
    float hole=length(ties-vec2(w/6.-.20,h*.25-.24));
    if(!mapped && finish<.5) result *= 1.-.085*seam-.32*(1.-smoothstep(.012,.017+aa,hole));
    // Raking light from the portal. It falls on one edge of each neighbouring wall.
    vec2 sun=vec2(world.x-world.z,world.x+world.z)*.7071;
    sun=mod(sun+${INTERVAL / 2}.,${INTERVAL}.)-${INTERVAL / 2}.;
    float beam = abs(sun.y+.39*sun.x-1.04)-(.5+max(.0,sun.x)*.05);
    float strength = (.11+.15*day)*smoothstep(1.,5.75,sun.x);
    if(hasWall) strength*=relief(n,N,normalize(vec3(.43,.38,-.92)));
    result+=vec3(1.,.89,.68)*strength*(1.-smoothstep(-.04,.12,beam-.44*y))*(1.-smoothstep(2.8,5.5,y));
    result *= ao*albedo;
    // The gallery side stays plaster. Outside, the rear face of the same
    // aperture sits in bronze shadow with a warm reflected edge.
    if(gate>.5 && !gl_FrontFacing) {
      float margin=max(0.,length(p-vec2(0.,2.18))-2.52);
      result=vec3(.115,.073,.05)*albedo+vec3(.46,.249,.093)*exp(-margin*4.);
    }
    result+=fleck(gl_FragCoord.xy)*.021;
    result=gradeHighlight(result);
    ${output}
  }`

export const trimVertex = /* glsl */ `
  varying vec3 world;
  varying vec3 roomPos;
  varying vec3 wallN;
  void main(){
    wallN=normalize(mat3(modelMatrix)*normal);
    vec4 w=modelMatrix*vec4(position,1.);
    world=w.xyz;
    roomPos=w.xyz-modelMatrix[3].xyz;
    gl_Position=projectionMatrix*viewMatrix*w;
  }`

export const trimFragment = /* glsl */ `
  varying vec3 world;
  varying vec3 roomPos;
  varying vec3 wallN;
  uniform vec3 uColor;
  uniform float uKind;
  uniform float day;
  ${noise}
  ${grading}
  ${horizonUniforms}
  uniform float hasMist;
  ${horizonFog}
  void main(){
    vec3 N=normalize(wallN);
    if(!gl_FrontFacing) N=-N;
    vec3 V=normalize(cameraPosition-world);
    float r=length(roomPos.xz);
    vec3 skyL=normalize(vec3(-roomPos.x*.25,1.,-roomPos.z*.25));
    vec3 fillL=normalize(vec3(-roomPos.x,2.5-roomPos.y,-roomPos.z)+vec3(.001));
    float skyDiff=max(0.,dot(N,skyL));
    float fillDiff=max(0.,dot(N,fillL));
    float ndv=max(dot(N,V),0.);
    float fresnel=pow(1.-ndv,3.);
    float pool=exp(-r*r*.035);
    vec3 result=uColor;
    if(uKind<.5){
      float grain=sin(world.x*39.+world.z*37.+sin(world.y*17.)*1.6)*.028;
      float under=max(0.,-N.y)*(.22+.36*pool);
      float heightAO=.72+.28*smoothstep(0.,.65,roomPos.y);
      float spec=pow(max(dot(N,normalize(skyL+V)),0.),20.);
      float shade=(.54+.36*skyDiff+.30*fillDiff+under+.10*pool)*heightAO;
      result=uColor*(shade+grain)+vec3(.98,.88,.72)*(.036*fresnel+.05*spec)*(.55+.45*day);
    }else if(uKind<1.5){
      float brush=sin(atan(roomPos.z,roomPos.x)*180.+world.y*95.)*.035;
      float arch=mix(1.,.78+.36*smoothstep(.3,4.7,roomPos.y),step(6.5,r)*(1.-abs(N.y)));
      float spec=pow(max(dot(N,normalize(skyL+V)),0.),26.)*.24+pow(max(dot(N,normalize(fillL+V)),0.),16.)*.16;
      result=uColor*(.64+.32*(.5+.5*dot(N,skyL))+.28*fillDiff+brush)*arch;
      result+=vec3(1.,.89,.68)*(spec+.12*pow(1.-ndv,2.4));
    }else{
      float glow=1.05-.14*smoothstep(0.,3.4,r);
      result=uColor*glow;
    }
    if(hasMist>.5){
      result=mix(result,horizonMist(world-cameraPosition),mistFactor(length(cameraPosition.xz-world.xz)));
    }
    result=gradeHighlight(result);
    ${output}
  }`

export const paintingFragment = /* glsl */ `
  varying vec2 tex;
  varying vec3 world;
  varying vec3 wallN;
  varying vec3 eyeRay;
  uniform sampler2D map;
  uniform float hasMap;
  uniform float day;
  uniform vec3 placeholder;
  uniform vec2 size;
  uniform float isPlaque;
  ${grading}
  void main(){
    vec3 N=normalize(wallN);
    if(!gl_FrontFacing) N=-N;
    vec3 V=normalize(-eyeRay);
    vec3 result=placeholder;
    if(hasMap<.5){
      float weave=sin(tex.x*size.x*150.)*sin(tex.y*size.y*150.)*.018;
      result+=weave;
    }else{
      vec3 art=sRGBTransferOETF(texture2D(map,tex)).rgb;
      float px=max(fwidth(tex.x*size.x),fwidth(tex.y*size.y));
      float weave=sin(tex.x*size.x*210.)*sin(tex.y*size.y*210.)*.012*(1.-smoothstep(.005,.022,px));
      vec2 d=tex-vec2(.5,.58);
      float spot=.955+.075*exp(-dot(d*vec2(1.25,1.1),d*vec2(1.25,1.1)));
      vec3 lightTint=mix(vec3(1.015,.995,.965),vec3(1.),day);
      float edgeX=min(tex.x,1.-tex.x)*size.x;
      float edgeY=min(tex.y,1.-tex.y)*size.y;
      float topEdge=(1.-tex.y)*size.y;
      float rabbet=mix((.85+.15*smoothstep(0.,.028,min(edgeX,edgeY)))*(.90+.10*smoothstep(0.,.045,topEdge)),1.,isPlaque);
      vec3 trackL=normalize(N*.45+vec3(0.,1.,0.));
      float grazing=pow(1.-max(dot(N,V),0.),4.5);
      float sheen=.024*grazing*pow(max(dot(N,normalize(trackL+V)),0.),10.)*(.5+.5*day);
      result=art*(spot+weave)*lightTint*rabbet+vec3(1.,.95,.86)*sheen;
    }
    result=gradeHighlight(result);
    ${output}
  }`

export const floorShader = {
  name: 'Honed stone',
  uniforms: {
    color: { value: null },
    tDiffuse: { value: null },
    textureMatrix: { value: null },
    slate: { value: null },
    stone: { value: null },
    day: { value: 0 },
    radius: { value: 0 },
    interval: { value: 0 },
    passages: { value: null },
    gridOrigin: { value: new T.Vector2() },
    floorMaps: { value: null },
    floorNormals: { value: null },
    floorLayers: { value: null },
    floorRepeats: { value: null },
    floorStrengths: { value: null },
    floorInlays: { value: null },
  },
  vertexShader: /* glsl */ `
    uniform mat4 textureMatrix;
    varying vec4 reflection;
    varying vec3 world;
    void main(){
      reflection=textureMatrix*vec4(position,1.);
      world=(modelMatrix*vec4(position,1.)).xyz;
      #ifdef OCEAN
      world.y=${SEA_LEVEL};
      #endif
      gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
    }`,
  fragmentShader: /* glsl */ `
    varying vec4 reflection;
    varying vec3 world;
    uniform sampler2D tDiffuse;
    uniform sampler2D slate;
    uniform sampler2D stone;
    uniform float day;
    uniform float radius;
    uniform float interval;
    #ifdef GALLERY
    ${galleryStyle}
    #endif
    uniform vec2 gridOrigin;
    uniform vec4 passages[${WIDTH * WIDTH}];
    #ifdef CUSTOM_FLOORS
    uniform highp sampler2DArray floorMaps;
    uniform highp sampler2DArray floorNormals;
    uniform float floorLayers[${WIDTH * WIDTH}];
    uniform float floorRepeats[6];
    uniform float floorStrengths[6];
    uniform vec3 floorInlays[6];
    #endif
    ${noise}
    ${grading}
    ${voidSky}
    ${plaza}
    // The Reflector camera is below the plane, with its horizontal axis reversed.
    vec2 reflectionOffset(vec3 ray,vec3 V){
      ray.y=-ray.y;
      return (mat3(viewMatrix)*(ray+V)).xy*vec2(-1.,1.);
    }

    vec3 waterNormal(vec2 wave,float d,vec2 lap){
      // Whole cycles per room keep the phase continuous when the world rebases.
      vec2 phase=wave*6.2831853;
      float swell=dot(phase,vec2(3.,2.))-.49*time;
      float crossWave=dot(phase,vec2(-5.,11.))+.86*time+.5*sin(swell);
      float chop=dot(phase,vec2(23.,7.))-1.23*time+.7*sin(crossWave);
      vec2 slope=.043*normalize(vec2(3.,2.))*cos(swell);
      slope+=.036*normalize(vec2(-5.,11.))*cos(crossWave)*(1.-smoothstep(18.,48.,d));
      slope+=.022*normalize(vec2(23.,7.))*cos(chop)*(1.-smoothstep(8.,24.,d));
      // Bias the mip level slightly coarser to keep bright reflection edges stable.
      vec2 fine=vec2(
        texture2D(slate,wave*vec2(3.,8.)+vec2(.011,-.017)*time,.85).r-.29,
        texture2D(stone,wave*vec2(9.,4.)+vec2(-.021,.008)*time,.85).r-.72);
      slope+=fine*.63*(1.-smoothstep(4.,18.,d));
      slope*=1.-smoothstep(38.,98.,d);
      vec2 tilt=vec2(slope.x+slope.y,slope.y-slope.x)*.70710678+lap;
      return normalize(vec3(tilt.x,1.,tilt.y));
    }

    void main(){
      vec2 diagonal=vec2(world.x-world.z,world.x+world.z)*.70710678;
      vec2 local=diagonal-hub;
      vec2 span=abs(local);
      float reach=max(span.x,span.y);
      float side=min(span.x,span.y);
      float r=length(local);
      #ifndef OCEAN
      if(r<${VOID_RADIUS} && side>${CROSS_HALF}) discard;
      bool causeway=side<=1.305 && reach<=${2 * INTERVAL - REVEAL};
      if(r<=${HUB_RADIUS} || causeway){
        vec3 eye=cameraPosition-world;
        eye.xz=vec2(eye.x-eye.z,eye.x+eye.z)*.70710678;
        vec3 result=plaza(local,eye,reflection.xy/reflection.w);
        if(r>${HUB_RADIUS}){
          float joint=abs(fract((reach-${HUB_RADIUS})/1.5+.5)-.5);
          result*=1.-.23*(1.-smoothstep(.001,.006+fwidth(joint),joint));
          result+=vec3(.49,.34,.14)*line(side-1.22,.012);
        }
        ${output}
        return;
      }
      #else
      if(r<${HUB_RADIUS}) discard;
      #endif
      vec2 wave=diagonal/interval;
      vec2 tile=floor(wave+.5);
      vec2 grid=tile-gridOrigin;
      int site=int(clamp(grid.x+${WINDOW}.+${WIDTH}.*(grid.y+${WINDOW}.),0.,${WIDTH * WIDTH - 1}.));
      vec4 door=passages[site];
      bool building=max(abs(grid.x),abs(grid.y))<${WINDOW + 0.5} && dot(door,vec4(1.))>.5;
      vec2 cell=diagonal-tile*interval;
      vec2 p=vec2(cell.x+cell.y,cell.y-cell.x)*.70710678;
      float edge=radius-max(max(abs(p.x),abs(p.y)),max(abs(cell.x),abs(cell.y)));
      bool across=abs(cell.x)>=abs(cell.y);
      float arm=across ? (cell.x>0.?door.x:door.y) : (cell.y>0.?door.z:door.w);
      diagonal=across?cell:cell.yx;
      vec3 V=normalize(cameraPosition-world);
      float view=abs(V.y);
      vec2 uv=reflection.xy/reflection.w;
      #ifndef OCEAN
      bool sea=!building || (edge<0. && (arm<.5 || abs(diagonal.y)>1.305 || abs(diagonal.x)<radius-.001));
      if(sea) discard;
      #else
        edge=9.6-max(abs(cell.x),abs(cell.y));
        float d=length(cameraPosition.xz-world.xz);
        float bridge=arm<.5?3.:max(0.,abs(diagonal.y)-1.305);
        float shade=building?min(bridge,abs(edge)):3.;
        shade=min(shade,max(0.,r-${HUB_RADIUS}));
        if(reach<${2 * INTERVAL - REVEAL}) shade=min(shade,max(0.,side-1.305));
        vec2 outward=bridge<abs(edge) ? vec2(1.,across?1.:-1.)*.70710678*sign(diagonal.y)
                                      : p/max(radius,length(p));
        float contact=exp(-shade*3.)*(1.-smoothstep(6.,19.,d));
        float wash=sin(6.2831853*dot(wave,vec2(7.,11.))-.83*time);
        float lap=sin(22.*shade+1.4*wash-1.6*time)*contact;
        vec3 wN=waterNormal(wave,d,.038*lap*outward);
        float incidence=clamp(dot(wN,V),0.,1.);
        float fresnel=.02+.98*pow(1.-incidence,5.);
        vec3 ray=reflect(-V,wN);
        vec2 distorted=uv+reflectionOffset(ray,V)*vec2(.16,.22);
        vec3 image=texture2D(tDiffuse,distorted).rgb;
        // Absorption along the submerged view path leaves a muted teal scattering colour.
        vec3 deep=mix(vec3(.038,.082,.094),vec3(.235,.314,.326),voidLight);
        vec3 body=deep+vec3(.061,.087,.083)*exp(-.38/max(.01,incidence));
        vec3 reflected=mix(sRGBTransferEOTF(vec4(body,1.)).rgb,image,fresnel);
        vec3 water=sRGBTransferOETF(vec4(reflected,1.)).rgb;
        vec3 H=normalize(V+normalize(vec3(-.89,.15,.43)));
        float glint=pow(max(dot(wN,H),0.),320.)*(1.-smoothstep(10.,32.,d));
        water+=vec3(1.,.77,.51)*.29*glint;
        water*=.65+.35*smoothstep(0.,1.2,shade);
        float foam=1.-smoothstep(.015,.065,abs(shade-.078-.035*wash));
        water+=vec3(.68,.82,.8)*(.055*lap+.12*foam*contact*(.65+.35*wash));
        float farMist=mix(mistFactor(d),1.,smoothstep(170.,228.,d));
        water=mix(water,horizonMist(world-cameraPosition),farMist);
        water=gradeHighlight(water);
        gl_FragColor=sRGBTransferEOTF(vec4(clamp(water,0.,1.),1.));
        #include <colorspace_fragment>
      #endif
      #ifndef OCEAN
      vec2 grain=texture2D(slate,p*.29).rg;
      float marks=texture2D(stone,p*.33).r;
      float n=texture2D(slate,p*.027).g;
      vec2 tiles=p/vec2(1.5,2.5)+.5;
      vec2 gaps=abs(fract(tiles)-.5);
      vec2 lines=1.-smoothstep(vec2(0.),fwidth(tiles)+.0015,gaps);
      float joint=max(lines.x,lines.y);
      if(edge<-.05){
        float t=abs(fract(abs(diagonal.x)/1.4)-.5);
        joint=1.-smoothstep(.001,.008+fwidth(t),t);
      }
      float variation=fleck(floor(tiles+.5));
      float grit=fleck(gl_FragCoord.xy);
      vec2 spread=vec2(.0024,.014)*(.8+view*1.35);
      #ifdef CUSTOM_FLOORS
      float layer=floorLayers[site];
      int slot=int(layer);
      float blend=step(.5, layer) * smoothstep(0., .24, edge);
      vec3 paving=vec3(0.);
      vec3 floorN=vec3(0.,1.,0.);
      if(blend>0.){
        vec3 st=vec3(p/max(.001,floorRepeats[slot]),layer);
        paving=texture(floorMaps,st).rgb;
        vec3 N=texture(floorNormals,st).rgb*2.-1.;
        // The upload already flips image rows. Increasing texture v follows world +Z.
        N.xy*=floorStrengths[slot]*1.65;
        floorN=normalize(vec3(N.x,max(.001,N.z),N.y));
        uv+=blend*reflectionOffset(reflect(-V,floorN),V)*vec2(.035,.056);
        spread*=1.-.48*blend;
        joint*=1.-blend;
        variation*=1.-blend;
      }
      #endif
      uv+=spread*((grain-.23)*3.+grit*.8);
      vec3 mirror=texture2D(tDiffuse,uv).rgb*2.;
      mirror+=texture2D(tDiffuse,uv+spread).rgb;
      mirror+=texture2D(tDiffuse,uv-spread).rgb;
      mirror+=texture2D(tDiffuse,uv+spread*vec2(-1.7,.5)).rgb;
      mirror+=texture2D(tDiffuse,uv-spread*vec2(-1.7,.5)).rgb;
      mirror+=texture2D(tDiffuse,uv+spread*vec2(.2,2.)).rgb;
      mirror+=texture2D(tDiffuse,uv-spread*vec2(.2,2.)).rgb;
      mirror=sRGBTransferOETF(vec4(mirror*.125,1.)).rgb;
      vec3 base=mix(vec3(.155,.148,.143),vec3(.685,.632,.55),day);
      #ifdef CUSTOM_FLOORS
      base=mix(base,paving,blend);
      #endif
      float pool=gaussian((p-vec2(.31,1.6))/vec2(5.,5.));
      float strip=arm*(1.-smoothstep(.37,2.85,abs(diagonal.y)))*min(1.,abs(diagonal.x)/radius);
      vec3 result=base*(.72+.23*pool+.12*strip);
      #ifdef CUSTOM_FLOORS
      if(blend>0.){
        // Rake across the slabs from the front picture wall, lit rim and nearest open arch.
        vec3 wallL=normalize(vec3(-1.13-p.x,2.7,-radius-p.y));
        vec3 rimL=normalize(vec3(3.2-p.x*.45,1.9,-1.4-p.y*.45));
        float side=sign(diagonal.x);
        vec3 portalL=normalize(vec3(side,.49,across?-side:side));
        vec3 rake=wallL+.68*rimL+.8*strip*portalL;
        float relief=clamp(dot(floorN,rake)-rake.y,-.38,.38);
        result*=1.+blend*relief;
        float grazing=1.-view;
        float sheen=.09*pow(max(dot(floorN,normalize(wallL+V)),0.),42.)
          +.065*pool*pow(max(dot(floorN,normalize(rimL+V)),0.),34.)
          +.11*strip*pow(max(dot(floorN,normalize(portalL+V)),0.),52.);
        result+=vec3(1.,.9,.74)*sheen*blend*grazing;
      }
      #endif
      float fresnel=pow(1.-view,3.);
      float reflectance=mix(.26,.115,day)+fresnel*.22+variation*.04;
      // The shared passage changes mirrors at the handoff. Matte basalt
      // keeps this part of the floor identical in both domains.
      result=mix(result,mirror,reflectance*smoothstep(-.01,.46,edge));
      #ifdef GALLERY
      if(galleryStyle==NAVE){
        vec2 q=abs(p-vec2(${bench.x},0.))-vec2(${bench.width / 2},${bench.length / 2});
        result*=1.-.56*exp(-length(max(q,0.))*4.);
        float light=gaussian((p-vec2(3.86,-1.))/vec2(1.36,5.2));
        result+=vec3(.14,.16,.19)*light;
      } else if(galleryStyle==ROTUNDA){
        result+=vec3(.19,.23,.26)*(1.-smoothstep(2.1,3.33,length(p)));
      } else if(galleryStyle==ENFILADE){
        float pool=max(abs(p.x)-1.3,abs(p.y)-2.5);
        result=mix(result,vec3(.055,.081,.086)+mirror*.56,1.-smoothstep(-.01,.0,pool));
        result+=vec3(.37,.27,.16)*(1.-smoothstep(.0,.018,abs(pool-.026)));
      }
      #endif
      result+=mix(vec3(.046,.041,.035),vec3(.21,.19,.16),day)*pool;
      result+=vec3(1.,.82,.61)*strip*(.14+.12*day);
      float patina=(grain.x-.26)*.21+(marks-.68)*.135+(n-.26)*.13;
      #ifdef CUSTOM_FLOORS
      patina*=1.-blend;
      #endif
      result+=patina+grit*.016+variation*.027;
      // The inner ring interrupts the low sun, casting its arc over the floor.
      float u=cell.x;
      float v=cell.y;
      float beam=length(vec2(v-.155*(radius-u),.38*(radius-u)-2.18));
      float margin=.05+.068*abs(radius-u);
      float sun=(1.-smoothstep(2.52-margin,2.52+margin,beam))*smoothstep(-5.1,5.,u);
      result+=door.x*sun*vec3(.83,.64,.42)*mix(.135,.217,day);
      if(edge<0.){
        float span=abs(diagonal.x)-radius;
        result*=.71+.15*smoothstep(1.,4.,span);
        result+=vec3(.144,.128,.09)*smoothstep(2.1,3.6,span);
      }
      result*=1.-.24*joint;
      result*=.76+.24*max(1.-smoothstep(1.19,1.37,abs(diagonal.y)),smoothstep(0.,.55,abs(edge)));
      // Flush concentric brass inlay under the skylight.
      float line=abs(abs(length(p)-2.35)-.024);
      vec3 brass=vec3(.81,.66,.42);
      #ifdef CUSTOM_FLOORS
      brass=floorInlays[slot];
      #endif
      #ifdef GALLERY
      if(galleryStyle==CLASSIC || galleryStyle==ROTUNDA)
      #endif
      result=mix(result,brass,.55*(1.-smoothstep(.001,.006+fwidth(line),line)));
      result=gradeHighlight(result);
      result=mix(result,horizonMist(world-cameraPosition),mistFactor(length(cameraPosition.xz-world.xz)));
      ${output}
      #endif
    }`,
}

export const skyFragment = /* glsl */ `
  ${voidSky}
  varying vec3 eyeRay;
  void main() {
    vec3 result=skyDome(normalize(eyeRay));
    ${output}
  }
`
