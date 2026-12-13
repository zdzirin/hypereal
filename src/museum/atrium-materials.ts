// Colours in this scene (including the planar reflection) are authored in display space.
const common = /* glsl */ `
uniform float time, day, hover;
uniform sampler2D concrete, slate, atlas, bark, barkNormal;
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
attribute vec2 finish;
void main(){
  st=uv;
  surface=finish;
  vec4 world=modelMatrix*
  #ifdef USE_INSTANCING
    instanceMatrix*
  #endif
    vec4(position,1.);
  p=world.xyz;
  gl_Position=projectionMatrix*viewMatrix*world;
}`

export const architecture =
  common +
  /* glsl */ `
varying vec2 st, surface;
void main(){
  float kind=surface.x, ao=surface.y;
  vec3 n=normalize(cross(dFdx(p),dFdy(p)));
  vec3 eye=normalize(cameraPosition-p);
  float r=length(p.xz);
  float light=dot(n,normalize(vec3(-.57,.76,-.31)));
  float facing=dot(n.xz,-p.xz/max(r,.1));
  float high=smoothstep(22.,45.,p.y);
  vec2 uv=st;
  float stone=texture2D(concrete,uv*.22).r-.64;
  float stain=texture2D(concrete,uv*vec2(.73,.081)).g-.64;
  float pore=texture2D(slate,uv*.83).g-.255;
  float patina=texture2D(slate,uv*.096).r-.255;
  float noise=hash(gl_FragCoord.xy)-.5;
  float grain=stone*.86+stain*.52+pore*.56+patina*.47;
  vec2 panel=uv/vec2(2.5,1.85);
  vec2 gap=abs(fract(panel+.5)-.5)*vec2(2.5,1.85);
  float seam=min(gap.x,gap.y);
  float tie=length(gap-vec2(.26,.24));
  float joint=line(seam,.009)*.34+line(tie,.031)*.63;
  float form=1.+grain+.085*(hash(floor(panel))-.5)-joint;
  // Daylight from the open perimeter, deep overhangs and the wash from the eye.
  float floorAO=.58+.42*smoothstep(-.1,1.55,p.y);
  float wash=exp(-.28*max(0.,r-21.));
  float recess=smoothstep(12.8,14.2,p.y)*(1.-smoothstep(23.4,25.,p.y));
  float bay=.7+.2*facing+.26*light+.19*max(0.,n.y);
  bay*=1.-.48*recess*smoothstep(21.4,24.6,r);
  bay*=1.-.34*exp(-.47*abs(p.y-14.2));
  bay+=.24*exp(-.28*abs(p.y-6.))*abs(n.x);
  float vault=.83+.24*light+.19*facing+.43*pow(high,3.);
  vec3 stoneColor=mix(vec3(.38,.413,.428),vec3(.631,.64,.623),day);
  vec3 c=stoneColor*mix(bay,vault,smoothstep(23.,25.,p.y))*form*ao*floorAO;
  c+=sun*(.08+.18*high)*max(0.,light+.19)*ao*wash;
  c+=vec3(.13,.14,.15)*pow(high,6.)*ao;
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
  }else if(kind>2.5 && kind<3.5){ // galleries across the sea
    c=mix(vec3(.14,.163,.17),vec3(.48,.50,.495),day)*ao*form*(.72+.55*light);
    c+=vec3(.065,.08,.08)*(.64+day);
  }else if(kind>3.5 && kind<4.5){
    c=tungsten*ao;
  }else if(kind>4.5){ // portal recesses, numbered in the same order as the directory
    float selected=1.-step(.2,abs(hover-(kind-5.)));
    float depth=max(0.,r-21.55);
    float pool=exp(-.55*abs(p.y-5.));
    c=c*.47+tungsten*(.24+pool*.22+.132*depth+.34*selected)*ao*form;
    c+=sun*(smoothstep(5.2,5.6,depth)*.32+.09*pool);
  }
  // Scattered light at the rim of the oculus.
  c+=sun*exp(-.16*length(vec2(r-9.8,p.y-45.)))*.14;
  gl_FragColor=vec4(c+noise*.023,1.);
}`

export const signs =
  common +
  /* glsl */ `
varying vec2 st, surface;
void main(){
  float selected=1.-step(.2,abs(hover-surface.x));
  float ink=texture2D(atlas,st).r;
  vec3 bronze=vec3(.176,.137,.104)*(.9+.35*day+texture2D(slate,p.xy*.4).r*.35);
  vec3 c=mix(bronze+selected*vec3(.28,.20,.083),vec3(1.,.944,.827),ink);
  gl_FragColor=vec4(c,1.);
}`

// Equal-angle cells wrap around the whole sky. Each glyph is a procedurally chosen
// five-by-seven bitmap, so the void needs no network request or font upload.
export const voidSky =
  common +
  /* glsl */ `
float glyph(vec2 q,float key){
  vec2 b=floor(q*vec2(7.,10.))-vec2(3.,4.);
  vec2 a=abs(b);
  if(a.x>2.||a.y>3.)return 0.;
  if(key<.21)return float(a.x==0.&&b.y==-3.);
  if(key<.38)return float(a.x==0.&&a.y==2.);
  if(key<.52)return float(a.x==0.||a.y==0.);
  if(key<.66)return float(b.x==floor(b.y*.65));
  if(key<.8)return float(a.y==1.||a.x==1.);
  if(key<.9)return float(a.y==0.);
  return float(max(a.x/2.,a.y/3.)==1.&&a.x+a.y<5.);
}
void main(){
  vec3 d=normalize(p-cameraPosition);
  vec2 uv=vec2(atan(d.x,-d.z)*68.75494,asin(clamp(d.y,-1.,1.))*46.);
  vec2 cell=floor(uv);
  float key=hash(cell);
  float glint=.5+.5*sin(time*.64+key*35.+cell.x*.048+cell.y*.15);
  float signal=glyph(fract(uv),hash(cell+13.))*smoothstep(.18,.89,key);
  float h=max(0.,d.y);
  vec3 base=mix(vec3(.033,.054,.063),vec3(.73,.816,.84),day);
  vec3 mist=mix(vec3(.48,.57,.58),vec3(.99,.988,.951),day);
  vec3 c=mix(base,mist,.84*exp(-h*4.8));
  float halo=smoothstep(.4,.94,h);
  c+=sun*halo*(1.27-1.08*day);
  c+=mix(vec3(.57,.79,.65),vec3(-.41,-.29,-.36),day)*signal*(.075+.185*glint);
  gl_FragColor=vec4(c+(hash(gl_FragCoord.xy)-.5)*.014,1.);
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
    void main(){
      vec2 x=p.xz;
      float r=length(x), path=abs(x.x);
      float dist=length(cameraPosition-p);
      vec2 uv=mirror.xy/mirror.w;
      float rough=texture2D(slate,x*.34).r-.26;
      float patina=texture2D(concrete,x*.22).r-.64;
      float sea=step(24.9,r);
      float basin=(1.-step(14.5,r))*step(2.3,path);
      float water=max(sea,basin);
      vec2 w=x*vec2(.25,1.2);
      vec2 ripple=texture2D(slate,w*.44+time*.026).rg+texture2D(slate,w*.73-time*.023).gr-.52;
      vec2 warp=vec2(.031,.043)*ripple*(1.+sea)*water+vec2(.008,.05)*rough*(1.-water);
      vec3 image=texture2D(tDiffuse,uv+warp).rgb;
      float fresnel=pow(1.-clamp(cameraPosition.y/dist,0.,1.),3.);
      vec3 black=vec3(.014,.023,.028)+day*.012;
      vec3 tide=black+image*(.37+.36*fresnel+sea*.08)+ripple.x*.055;
      tide*=1.-.55*basin*exp(-16.*min(abs(r-14.5),abs(path-2.3)));
      // Fade out beyond the last pavilion before the oblique clip plane cuts the horizon.
      tide=mix(tide,mix(vec3(.26,.34,.35),vec3(.58,.67,.69),day),smoothstep(119.,179.,r));
      vec2 gold=abs(fract(x/2.3+.5)-.5)*2.3;
      float inlay=line(min(gold.x,gold.y),.009)*min(1.,.06/max(.001,fwidth(x.x)));
      tide+=basin*vec3(.51,.34,.135)*(.42*inlay+.33*line(r-14.14,.015));
      vec2 tiles=x/vec2(1.15,.92);
      vec2 joint=abs(fract(tiles+.5)-.5);
      float cut=min(joint.x,joint.y);
      float slab=hash(floor(tiles));
      vec3 basalt=mix(vec3(.118,.131,.14),vec3(.26,.277,.293),day);
      vec3 rock=basalt*(.85+rough*.95+patina+slab*.19);
      rock+=image*(.09+.22*fresnel+rough*.29);
      rock*=1.-.42*line(cut,.007);
      rock+=sun*.039*line(cut-.013,.004);
      float edge=1.-smoothstep(14.25,14.7,r);
      rock+=sun*.24*(line(path-2.23,.013)*edge+line(r-14.7,.014)*step(2.3,path));
      float pool=exp(-pow(length(x-vec2(4.,3.))*.126,2.));
      rock+=sun*(.155+.14*day)*pool;
      float bay=abs(fract(atan(x.x,-x.y)*1.90986+.5)-.5);
      rock+=tungsten*.35*exp(-.46*abs(r-22.)-bay*9.);
      rock*=1.-.59*exp(-1.35*length(x-vec2(6.4,13.32)))-.62*exp(-2.*length(x-vec2(-5.45,14.12)));
      rock*=1.-.6*exp(-abs(r-22.)-12.*(.5-bay));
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
  p.x+=sin(time*.85+p.y*1.2+p.z)*mix(.014,.105*(1.-uv.y),vine);
  p.z+=sin(time*.58+p.x*.81+p.y*.77)*.042*vine*(1.-uv.y);
  gl_Position=projectionMatrix*viewMatrix*p;
}`
export const leafFragment = /* glsl */ `
uniform sampler2D leaves;
uniform float day;
varying vec2 st;
varying float tint;
void main(){
  vec4 spray=texture2D(leaves,st);
  if(spray.a<.42) discard;
  vec3 leaf=spray.rgb*tint*(.74+.36*day);
  leaf+=vec3(.07,.11,.045)*(1.-st.y)*(.32+.45*day);
  gl_FragColor=vec4(clamp(leaf,0.,1.),1.);
}`

export const beamVertex = /* glsl */ `
varying vec3 p,n;
varying vec2 st;
void main(){
  st=uv;
  vec4 v=instanceMatrix*vec4(position,1.);
  v.x+=(44.-v.y)*.25;
  p=v.xyz;
  n=normal;
  gl_Position=projectionMatrix*viewMatrix*v;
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
  gl_FragColor=vec4(mix(vec3(.79,.857,.88),sun,day),.205*fade*soft*dust);
}`

export const dustVertex = /* glsl */ `
uniform float time;
varying float sparkle;
void main(){
  vec3 v=position;
  v.x+=sin(time*.19+v.y)*.68;
  v.y+=sin(time*.28+v.z)*.33;
  vec4 eye=viewMatrix*vec4(v,1.);
  sparkle=(.52+.48*sin(v.x*13.+time*.84))*smoothstep(1.,7.,-eye.z);
  gl_PointSize=clamp(34./max(.1,-eye.z),1.,2.5);
  gl_Position=projectionMatrix*eye;
}`
export const dustFragment = /* glsl */ `
varying float sparkle;
void main(){
  gl_FragColor=vec4(1.,.947,.78,sparkle*.54*(1.-smoothstep(.08,.5,length(gl_PointCoord-.5))));
}`
