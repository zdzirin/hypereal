// Grade in display space, then match the exhibit renderer’s linear reflection buffer.
const output = /* glsl */ `
  gl_FragColor=sRGBTransferEOTF(gl_FragColor);
  #include <colorspace_fragment>
`

const common = /* glsl */ `
uniform float time, day, warmth[5];
uniform sampler2D concrete, concreteNormal, basalt, basaltNormal, atlas, bark, barkNormal;
varying vec3 p;
float hash(vec2 a){
  vec3 v=fract(a.xyx*vec3(.1031,.103,.0973));
  v+=dot(v,v.yzx+33.33);
  return fract((v.x+v.y)*v.z);
}
float line(float x,float width){
  float aa=max(fwidth(x),.0001);
  return 1.-smoothstep(width-aa*.5,width+aa*.5,abs(x));
}
const vec3 sun=vec3(1.,.91,.74);
const vec3 tungsten=vec3(1.,.68,.36);
`

export const vertex = /* glsl */ `
varying vec3 p;
varying vec2 st, surface;
varying vec3 sight;
attribute vec2 finish;
void main(){
  st=uv;
  surface=finish;
  vec4 local=
  #ifdef USE_INSTANCING
    instanceMatrix*
  #endif
    vec4(position,1.);
  p=local.xyz;
  vec4 world=modelMatrix*local;
  sight=(cameraPosition-world.xyz)*mat3(modelMatrix);
  gl_Position=projectionMatrix*viewMatrix*world;
}`

// Derive the tangent frame from the metric UVs. Correct for mirrored UVs and
// double-sided reveals without storing another tangent for each coffer step.
const relief = /* glsl */ `
vec3 detailNormal(vec3 n, vec2 uv, vec3 texel, float strength){
  vec3 a=cross(dFdy(p),n), b=cross(n,dFdx(p));
  vec2 dx=dFdx(uv), dy=dFdy(uv);
  vec3 t=a*dx.x+b*dy.x, v=a*dx.y+b*dy.y;
  float scale=inversesqrt(max(1e-18,max(dot(t,t),dot(v,v))));
  vec2 slope=texel.xy*2.-vec2(256./255.);
  return normalize(n*max(.25,texel.z*2.-1.)+strength*scale*(t*slope.x+v*slope.y));
}
`
export const architecture =
  common +
  relief +
  /* glsl */ `
varying vec2 st, surface;
varying vec3 sight;
void main(){
  float kind=surface.x, ao=surface.y;
  vec3 n=normalize(cross(dFdx(p),dFdy(p)));
  vec2 uv=st;
  vec2 metric=uv/4.8;
  n=detailNormal(n,uv,texture2D(concreteNormal,metric).rgb,.82);
  vec3 eye=normalize(sight);
  float r=length(p.xz);
  float light=dot(n,normalize(vec3(-.57,.76,-.31)));
  float facing=dot(n.xz,-p.xz/max(r,.1));
  float high=smoothstep(29.,58.,p.y);
  vec3 cement=texture2D(concrete,metric).rgb;
  float stone=dot(cement,vec3(.28,.55,.17))-.61;
  float stain=texture2D(concrete,uv*vec2(.52,.077)).g-.61;
  float pore=texture2D(basalt,uv*.83).g-.255;
  float noise=hash(gl_FragCoord.xy)-.5;
  float grain=clamp(stone*1.16+stain*.23+pore*.35,-.5,.48);
  vec2 panel=uv/vec2(2.5,1.85);
  vec2 gap=abs(fract(panel+.5)-.5)*vec2(2.5,1.85);
  float seam=min(gap.x,gap.y);
  float tie=length(gap-vec2(.26,.24));
  float joint=(line(seam,.008)*.28+line(tie,.027)*.55)*(1.-smoothstep(.035,.25,fwidth(uv.y)));
  float form=1.+grain+.085*(hash(floor(panel))-.5)-joint;
  // Daylight from the open perimeter, deep overhangs and the wash from the eye.
  float floorAO=.58+.42*smoothstep(-.1,1.55,p.y);
  float wash=exp(-.28*max(0.,r-26.));
  float recess=smoothstep(16.7,17.5,p.y)*(1.-smoothstep(30.,31.,p.y));
  float bay=.7+.2*facing+.26*light+.19*max(0.,n.y);
  bay*=1.-.48*recess*smoothstep(26.,29.5,r);
  bay*=1.-.34*exp(-.47*abs(p.y-17.5));
  bay+=.24*exp(-.28*abs(p.y-6.))*abs(n.x);
  float outer=smoothstep(27.8,28.5,r)*smoothstep(.1,.7,-facing);
  bay=mix(bay,1.15+.39*light,outer);
  float vault=.83+.24*light+.19*facing+.43*pow(high,3.);
  vec3 stoneColor=mix(vec3(.369,.392,.4),vec3(.642,.652,.635),day);
  vec3 c=stoneColor*mix(bay,vault,smoothstep(29.5,31.,p.y))*form*ao*floorAO;
  c+=sun*(.08+.18*high)*max(0.,light+.19)*ao*wash;
  c+=vec3(.13,.14,.15)*pow(high,6.)*ao;
  // Light grazing the board texture at the open gate.
  float gate=exp(-.31*length(vec3(abs(p.x)-3.,p.y-3.,p.z+26.)));
  c+=tungsten*gate*(.29+.46*warmth[0])*(.68+.32*abs(n.x))*form;
  c+=sun*.065*pow(max(0.,dot(n,normalize(eye+vec3(-.38,.91,-.16)))),14.)*ao;
  if(kind>.5 && kind<1.5){ // bronze
    c=vec3(.215,.169,.128)*(.72+day*.4+grain+light*.4)*ao;
    c+=sun*(.24*pow(1.-abs(dot(eye,n)),3.)+.07*max(light,0.));
  }else if(kind>1.5 && kind<2.5){ // bark (Nano Banana olive bark + AI normal map)
    vec2 buv=uv*vec2(1.45,.85);
    vec3 barkTex=texture2D(bark,buv).rgb;
    vec3 bn=texture2D(barkNormal,buv).rgb*2.-1.;
    float barkRelief=clamp(1.+bn.x*.42+bn.y*.36,.58,1.42);
    c=barkTex*(.44+day*.34+max(0.,light+.25)*.46)*barkRelief*ao;
    c+=sun*.08*max(0.,light)*barkRelief;
  }else if(kind>9.5){
    c=texture2D(basalt,p.xz*.26).rgb*(.57+.43*day);
    if(r<17.2 && abs(p.x)>2.6)c*=.36;
    if(distance(p.xz,vec2(7.15,16.65))<.83)c*=.22;
  }else if(kind>3.5 && kind<4.5){
    c=tungsten*ao;
  }else if(kind>4.5){
    float selected=warmth[int(kind-4.5)];
    float depth=max(0.,r-26.);
    float pool=exp(-.55*abs(p.y-5.));
    float bounce=.82+.18*dot(n,normalize(vec3(.3,.6,.7)));
    c=c*.42+tungsten*(.29+pool*.23+.14*depth+.38*selected)*ao*form*bounce;
    c+=sun*(smoothstep(2.64,2.9,depth)*.32+.09*pool);
  }
  // Scattered light at the rim of the oculus.
  c+=sun*exp(-.16*length(vec2(r-12.,p.y-57.)))*.27;
  gl_FragColor=vec4(c+noise*.023,1.);
  ${output}
}`

export const signs =
  common +
  /* glsl */ `
varying vec2 st, surface;
varying vec3 sight;
void main(){
  float selected=warmth[int(surface.x+.5)];
  float ink=texture2D(atlas,st).r;
  vec3 bronze=vec3(.176,.137,.104)*(.9+.35*day+texture2D(basalt,p.xy*.4).r*.35);
  vec3 c=mix(bronze+selected*vec3(.28,.20,.083),vec3(1.,.944,.827),ink);
  gl_FragColor=vec4(c,1.);
  ${output}
}`

// One coplanar reflector serves the sea, the recessed basin and damp paving.
// The architectural rim and the bridge edge are raised separately.
export const paving = {
  name: 'Basalt and tide',
  uniforms: { color: { value: null }, tDiffuse: { value: null }, textureMatrix: { value: null } },
  vertexShader: /* glsl */ `
    uniform mat4 textureMatrix;
    varying vec4 mirror;
    varying vec3 p;
    void main(){
      p=(modelMatrix*vec4(position,1.)).xyz;
      mirror=textureMatrix*vec4(position,1.);
      gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
    }`,
  fragmentShader:
    common +
    /* glsl */ `
    varying vec4 mirror;
    uniform sampler2D tDiffuse;
    uniform vec3 voidHorizon;
    uniform sampler2D skyA;
    uniform float hasSkyA;
    void main(){
      vec2 x=p.xz;
      float r=length(x), path=abs(x.x);
      float dist=length(cameraPosition-p);
      vec2 uv=mirror.xy/mirror.w;
      vec2 tileUV=x/4.16;
      vec3 stone=texture2D(basalt,tileUV).rgb;
      float rough=clamp(stone.g-.26,-.2,.38);
      vec2 relief=texture2D(basaltNormal,tileUV).rg*2.-vec2(256./255.);
      vec3 n=normalize(vec3(relief.x*.48,1.,relief.y*.48));
      float patina=texture2D(concrete,x*.22).r-.64;
      float sea=step(29.5,r)*(1.-step(path,1.28)*step(-45.5,x.y)*step(x.y,0.));
      float basin=(1.-step(17.2,r))*step(2.6,path);
      float water=max(sea,basin);
      vec2 w=x*vec2(.25,1.2);
      vec2 ripple=texture2D(basalt,w*.44+time*.026).rg+texture2D(basalt,w*.73-time*.023).gr-.52;
      vec2 warp=vec2(.031,.043)*ripple*(1.+sea)*water+vec2(.012,.023)*relief*(1.-water);
      vec3 image=sRGBTransferOETF(texture2D(tDiffuse,uv+warp)).rgb;
      float fresnel=pow(1.-clamp(cameraPosition.y/dist,0.,1.),3.);
      vec3 black=vec3(.014,.023,.028)+day*.012;
      vec3 tide=black+image*(.37+.36*fresnel+sea*.08)+ripple.x*.055;
      tide*=1.-.55*basin*exp(-16.*min(abs(r-17.2),abs(path-2.6)));
      // Fade out beyond the last pavilion before the oblique clip plane cuts the horizon.
      vec3 horizon=voidHorizon;
      if(hasSkyA>.5){
        float u=fract(atan(x.x,-x.y)/6.2831853+.5);
        horizon=mix(voidHorizon,texture2D(skyA,vec2(u,.34)).rgb,hasSkyA);
      }
      tide=mix(tide,horizon,smoothstep(119.,179.,r));
      vec2 gold=abs(fract(x/2.6+.5)-.5)*2.6;
      float inlay=line(min(gold.x,gold.y),.009)*min(1.,.06/max(.001,fwidth(x.x)));
      tide+=basin*vec3(.51,.34,.135)*(.42*inlay+.33*line(r-16.84,.015));
      vec2 tiles=x/vec2(1.15,.92);
      vec2 joint=abs(fract(tiles+.5)-.5);
      float cut=min(joint.x,joint.y);
      float slab=hash(floor(tiles));
      vec3 base=mix(vec3(.118,.131,.14),vec3(.26,.277,.293),day);
      vec3 rock=base*(.88+patina*.42+slab*.14)+(stone-.26)*.46;
      float sheen=pow(1.-clamp(dot(n,(cameraPosition-p)/dist),0.,1.),4.);
      rock+=sun*sheen*.053;
      rock+=sun*.1*pow(max(0.,dot(n,normalize((cameraPosition-p)/dist+vec3(-.33,.92,-.17)))),32.);
      rock+=image*(.09+.22*fresnel+rough*.29);
      rock*=1.-.42*line(cut,.007);
      rock+=sun*.039*line(cut-.013,.004);
      float edge=1.-smoothstep(17.,17.4,r);
      rock+=sun*.24*(line(path-2.53,.013)*edge+line(r-17.4,.014)*step(2.6,path));
      float pool=exp(-pow(length(x-vec2(11.,3.))*.126,2.));
      rock+=sun*(.155+.14*day)*pool;
      float bay=abs(fract(atan(x.x,-x.y)*1.90986+.5)-.5);
      float glow=0.;
      for(int i=0;i<5;i++){
        vec2 center=i==0?vec2(0.,-26.1):i==1?vec2(26.1,0.):i==2?vec2(-26.1,0.):
          vec2(-22.6,i==3?-13.05:13.05);
        glow+=exp(-.47*distance(x,center))*(.32+.4*warmth[i]);
      }
      rock+=tungsten*glow;
      rock*=1.-.59*exp(-1.35*length(x-vec2(7.15,16.65)))-.62*exp(-2.*length(x-vec2(-5.1,17.8)));
      rock*=1.-.6*exp(-abs(r-26.)-12.*(.5-bay));
      rock*=.24+.76*smoothstep(.77,.84,distance(x,vec2(7.15,16.65)));
      vec3 c=mix(rock,tide,water);
      gl_FragColor=vec4(c+(hash(gl_FragCoord.xy)-.5)*.018,1.);
    }`,
}

export const leafVertex = /* glsl */ `
uniform float time;
varying vec2 st;
varying float tint;
void main(){
  st=uv;
  tint=instanceColor.r;
  vec4 p=instanceMatrix*vec4(position,1.);
  float vine=instanceColor.g;
  float height=mix(.32,.84,smoothstep(2.,7.,p.y));
  float light=.81+.19*cos(1.9*p.x+1.2*p.z);
  tint*=mix(height*light,.72+.24*st.y,vine);
  p.x+=sin(time*.85+p.y*1.2+p.z)*mix(.014,.105*(1.-uv.y),vine);
  p.z+=sin(time*.58+p.x*.81+p.y*.77)*.042*vine*(1.-uv.y);
  gl_Position=projectionMatrix*modelViewMatrix*p;
}`
export const leafFragment = /* glsl */ `
uniform sampler2D leaves;
uniform float day;
varying vec2 st;
varying float tint;
void main(){
  vec4 spray=texture2D(leaves,st);
  if(spray.a<.42) discard;
  vec3 leaf=spray.rgb*tint*(.74+.25*day);
  leaf+=vec3(.07,.11,.045)*(1.-st.y)*(.32+.45*day);
  gl_FragColor=vec4(clamp(leaf,0.,1.),1.);
  ${output}
}`

export const beamVertex = /* glsl */ `
varying vec3 p,n;
varying vec2 st;
void main(){
  st=uv;
  vec4 v=instanceMatrix*vec4(position,1.);
  v.x+=(56.-v.y)*.23;
  p=(modelMatrix*v).xyz;
  n=mat3(modelMatrix)*normal;
  gl_Position=projectionMatrix*modelViewMatrix*v;
}`
export const beamFragment =
  common +
  /* glsl */ `
varying vec3 n;
varying vec2 st;
void main(){
  vec3 v=normalize(cameraPosition-p);
  float fade=pow(abs(dot(normalize(v.xz),normalize(n.xz))),1.65);
  float soft=smoothstep(0.,.26,st.y)*(.19+.81*st.y);
  float dust=.85+.15*sin(st.x*31.+time*.24);
  gl_FragColor=vec4(mix(vec3(.79,.857,.88),sun,day),.19*fade*soft*dust);
}`

export const dustVertex = /* glsl */ `
uniform float time;
varying float sparkle;
void main(){
  vec3 v=position;
  v.x+=sin(time*.19+v.y)*.68;
  v.y+=sin(time*.28+v.z)*.33;
  vec4 eye=modelViewMatrix*vec4(v,1.);
  sparkle=(.52+.48*sin(v.x*13.+time*.84))*smoothstep(1.,7.,-eye.z);
  gl_PointSize=clamp(34./max(.1,-eye.z),1.,2.5);
  gl_Position=projectionMatrix*eye;
}`
export const dustFragment = /* glsl */ `
varying float sparkle;
void main(){
  gl_FragColor=vec4(1.,.947,.78,sparkle*.54*(1.-smoothstep(.08,.5,length(gl_PointCoord-.5))));
}`

// The opening chamber uses the same exterior finish as the room across the bridge.
export const pavilion =
  common +
  relief +
  /* glsl */ `
varying vec2 st, surface;
uniform sampler2D exterior, exteriorNormal, inscription;
uniform float repeatMetres, strength;
void main() {
  vec2 uv=st/repeatMetres;
  vec3 n=normalize(cross(dFdx(p),dFdy(p)));
  n=detailNormal(n,uv,texture2D(exteriorNormal,uv).rgb,strength);
  float light=max(0.,dot(n,normalize(vec3(.56,.76,.43))));
  vec3 c=texture2D(exterior,uv).rgb*(.48+.38*day+.28*light);
  c*=.65+.35*smoothstep(0.,1.,p.y);
  if(surface.x>3.5){
    float ink=texture2D(inscription,st).a;
    if(ink<.3)discard;
    c=vec3(.94,.81,.56);
  }else if(surface.x>.5)c=tungsten*(.62+.55*light);
  if(surface.x>1.5 && surface.x<2.5)c=tungsten*(.43+.4*surface.y);
  if(surface.x>2.5 && surface.x<3.5){
    float wash=exp(-.13*p.x*p.x-.16*pow(abs(p.y-3.5),2.));
    c=c*.3+tungsten*(.095+.47*wash);
  }
  gl_FragColor=vec4(c,1.);
  ${output}
}`
