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
  void main(){
    tex=uv;
    local=position;
    world=(modelMatrix * vec4(position,1.)).xyz;
    gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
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

// The horizon is sampled both on the sky and below the far limit of the
// reflection buffer. They meet at the same elevation for a seamless water line.
const landscape = /* glsl */ `
  uniform sampler2D horizon;
  vec3 mountain(vec3 d) {
    float u=atan(d.x,-d.z)/3.14159265;
    float a=abs(fract((u+.35)*.5)*2.-1.);
    float altitude=atan(d.y,length(d.xz))*.68;
    vec3 hill=texture2D(horizon,vec2(a,clamp(.352+altitude,.006,.976))).rgb;
    vec3 high=mix(vec3(.211,.207,.19),vec3(.67,.769,.85),day);
    return mix(hill,high,smoothstep(.45,.84,altitude));
  }
`

export const wallFragment = /* glsl */ `
  varying vec3 local;
  varying vec3 world;
  uniform sampler2D stone;
  uniform float offset;
  uniform float day;
  uniform float gate;
  uniform float h;
  uniform float w;
  uniform float depth;
  uniform vec4 frame;
  uniform vec3 tint;
  uniform float finish;
  ${noise}
  void main(){
    float x=local.x;
    float y=world.y;
    vec2 p=vec2(x,y);
    float side=w*.5-abs(x);
    vec2 uv=p/vec2(5.75,5.75)+offset;
    float grain=texture2D(stone,uv).r;
    float grit=texture2D(stone,uv*3.1).r;
    float albedo=.96 + (grain-.69)*.88 + (grit-.65)*.24;
    // Corners absorb light. A concealed strip washes the upper wall.
    float ao=(.6+.4*smoothstep(0.,1.25,side)) * (.65+.35*smoothstep(.0,.72,y));
    float rim=exp(-max(0.,h-y)*3.1);
    float wash=gaussian((p-vec2(0.,2.55))/vec2(3.8,3.2));
    vec3 cool = mix(tint,vec3(.635,.608,.566),day);
    vec3 gold = vec3(1.,.85,.67);
    vec3 result=cool*(.84+.22*wash);
    result+=mix(vec3(.05,.045,.035),vec3(.14,.131,.121),day)*pow(y/h,1.9);
    result+=gold*rim*mix(.31,.165,day);
    bool exterior=(!gl_FrontFacing && gate<.5) || depth>3.;
    if(exterior) {
      vec3 facade=mix(vec3(.203,.19,.174),vec3(.692,.663,.614),day);
      vec2 facadeUV=vec2(x/w,y/h);
      // A pale, weathered concrete casing. The fluted wings stand behind the gate.
      float salt=texture2D(stone,facadeUV*vec2(1.25,.53)+offset+vec2(.3,.73)).r;
      float stripe=cos(x*26.8);
      float fins=smoothstep(-.94,.92,stripe)*.14;
      float openSky=.72+.29*smoothstep(0.,h,y);
      float wet=1.-.51*exp(-y*3.4);
      result=facade*(openSky+(salt-.56)*.6);
      if(gate<.5){
        result*=.69+fins+.18*smoothstep(-2.7,1.33,x);
        result*=.77+.23*smoothstep(-.5,1.4,side);
      }else{
        float arch=length(p-vec2(0.,2.18))-2.52;
        result+=gold*.16*exp(-arch*4.);
        result+=gold*.13*smoothstep(1.92,3.6,x);
        result+=gold*.064*gaussian(vec2(x*.51,(y-5.34)*2.15));
      }
      result*=wet;
      ao=1.;
    } else if(gate<.5){
      // Two diffused ellipses model the cross-lit picture plane.
      float breadth = 1.92 + max(0.,4.3-y)*.32;
      float cone = 1.-smoothstep(.68*breadth,1.2*breadth,abs(x));
      vec2 l=(p-vec2(0.,2.75))/vec2(2.63,2.22);
      float focus=gaussian(l);
      float lobe=gaussian(vec2((abs(x)-1.06)/1.14,(y-3.32)/1.98));
      float pool = (.62*focus+.17*lobe+.21*cone*smoothstep(0.,1.6,y)) * (1.-smoothstep(4.15,5.65,y));
      result+=mix(vec3(.42,.33,.22),vec3(.22,.208,.185),day)*pool;
      // Pigment, grain and light belong to the room. Keep the canvases
      // independently lit so their colours hold from one gallery to another.
      if(finish>.5 && finish<1.5){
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
      vec2 c = p-vec2(0.,2.14);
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
      result += gold*(.13+.10*day)*exp(-max(0.,dist)*.94)*(1.-min(.8,depth*.12));
      result *= 1.-.39*exp(-max(0.,dist)*24.);
      result *= mix(1.,.71,step(.5,depth));
    }
    // Narrow vertical casting joints and form ties.
    vec2 joint=abs(fract((p+vec2(w*.16667,0.))/vec2(w/3.,h*.5)+.5)-.5)*vec2(w/3.,h*.5);
    float aa=max(fwidth(x),fwidth(y));
    float seam=1.-smoothstep(.0002,.004+aa,min(joint.x,joint.y));
    vec2 ties=abs(fract(p/vec2(w/3.,h*.5)+.5)-.5)*vec2(w/3.,h*.5);
    float hole=length(ties-vec2(w/6.-.20,h*.25-.24));
    if(exterior||finish<.5) result *= 1.-.085*seam-.32*(1.-smoothstep(.012,.017+aa,hole));
    // Raking light from the portal. It falls on one edge of each neighbouring wall.
    vec2 sun=vec2(world.x-world.z,world.x+world.z)*.7071;
    sun=mod(sun+16.,32.)-16.;
    float beam = abs(sun.y+.39*sun.x-1.04)-(.5+max(.0,sun.x)*.05);
    float strength = (.11+.15*day)*smoothstep(1.,5.75,sun.x);
    if(!exterior)result+=vec3(1.,.89,.68)*strength*(1.-smoothstep(-.04,.12,beam-.44*y))*(1.-smoothstep(2.8,5.5,y));
    result *= ao*albedo;
    result+=fleck(gl_FragCoord.xy)*.021;
    ${output}
  }`

export const portalFragment = /* glsl */ `
  varying vec2 tex;
  varying vec3 local;
  varying vec3 world;
  uniform sampler2D stone;
  uniform float day;
  uniform float depth;
  ${noise}
  void main(){
    float grain=texture2D(stone,vec2(tex.x*3.,tex.y*.24)).r;
    float bounce=pow(abs(local.x)*.394,2.0);
    float gleam=gaussian(vec2(local.x-.38,(world.y-.8)*.76));
    vec3 deep=mix(vec3(.12,.095,.068),vec3(.30,.245,.17),day);
    vec3 result=mix(deep,vec3(1.,.86,.65),.03+(.5+.08*day)*bounce+.23*gleam);
    result*=.69+.46*tex.y+.1*depth;
    result*=.92+(grain-.55)*1.3;
    result+=fleck(gl_FragCoord.xy)*.026;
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
    horizon: { value: null },
    day: { value: 0 },
    radius: { value: 0 },
    interval: { value: 0 },
    passages: { value: new Float32Array(100) },
    time: { value: 0 },
  },
  vertexShader: /* glsl */ `
    uniform mat4 textureMatrix;
    varying vec4 reflection;
    varying vec3 world;
    void main(){
      reflection=textureMatrix*vec4(position,1.);
      world=(modelMatrix*vec4(position,1.)).xyz;
      gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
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
    uniform vec4 passages[25];
    uniform float time;
    ${noise}
    ${landscape}
    void main(){
      vec2 diagonal=vec2(world.x-world.z,world.x+world.z)*.70710678;
      vec2 tile=floor(diagonal/interval+.5);
      vec4 door=passages[int(clamp(tile.x+2.+5.*(tile.y+2.),0.,24.))];
      bool building=max(abs(tile.x),abs(tile.y))<2.5 && dot(door,vec4(1.))>.5;
      vec2 cell=diagonal-tile*interval;
      vec2 p=vec2(cell.x+cell.y,cell.y-cell.x)*.70710678;
      float edge=radius-max(max(abs(p.x),abs(p.y)),max(abs(cell.x),abs(cell.y)));
      bool across=abs(cell.x)>=abs(cell.y);
      float arm=across ? (cell.x>0.?door.x:door.y) : (cell.y>0.?door.z:door.w);
      diagonal=across?cell:cell.yx;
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
      float view=abs(normalize(cameraPosition-world).y);
      vec2 uv=reflection.xy/reflection.w;
      float grit=fleck(gl_FragCoord.xy);
      bool sea=!building || (edge<0. && (arm<.5 || abs(diagonal.y)>1.305 || abs(diagonal.x)<radius-.001));
      if(sea){
        float d=length(cameraPosition.xz-world.xz);
        vec2 wave=vec2(cell.y,cell.x);
        float ripple=texture2D(slate,wave*vec2(.0625,.125)+vec2(.02,time*.017)).r;
        ripple+=texture2D(slate,wave*vec2(.085,.03125)+vec2(time*.009,.01)).r;
        ripple+=texture2D(stone,wave*vec2(.12,.5)-vec2(.012,.023)*time).r;
        ripple=(ripple-1.19)+.021*sin(wave.y*6.28+wave.x*.47+time*.65);
        vec2 distorted=uv+vec2(ripple*.017,(ripple+.12*grit)*(.041+.1*view));
        vec3 image=sRGBTransferOETF(texture2D(tDiffuse,distorted)).rgb;
        vec3 water=mix(vec3(.06,.081,.096),vec3(.37,.41,.41),day);
        water=mix(water,image,.68-.44*view);
        water+=vec3(.86,.79,.65)*ripple*.24;
        float shade=building?min(arm<.5?3.:max(0.,abs(diagonal.y)-1.33),abs(edge)):3.;
        water*=.65+.35*smoothstep(0.,1.2,shade);
        if(d>31.){
          vec3 side=normalize(world-cameraPosition);
          vec3 shore=mountain(vec3(side.x,abs(side.y),side.z));
          water=mix(water,shore,smoothstep(31.,63.,d));
          water=mix(water,mountain(side),smoothstep(51.,68.,d));
        }
        gl_FragColor=sRGBTransferEOTF(vec4(clamp(water,0.,1.),1.));
        #include <colorspace_fragment>
        return;
      }
      vec2 spread=vec2(.0024,.014)*(.8+view*1.35);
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
      float pool=gaussian((p-vec2(.31,1.6))/vec2(5.,5.));
      float strip=arm*(1.-smoothstep(.37,2.85,abs(diagonal.y)))*min(1.,abs(diagonal.x)/radius);
      vec3 result=base*(.72+.23*pool+.12*strip);
      float fresnel=pow(1.-view,3.);
      result=mix(result,mirror,mix(.26,.115,day)+fresnel*.22+variation*.04);
      result+=mix(vec3(.046,.041,.035),vec3(.21,.19,.16),day)*pool;
      result+=vec3(1.,.82,.61)*strip*(.14+.12*day);
      result+=(grain.x-.26)*.21+(marks-.68)*.135+(n-.26)*.13+grit*.016+variation*.027;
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
      result=mix(result,vec3(.81,.66,.42),.55*(1.-smoothstep(.001,.006+fwidth(line),line)));
      ${output}
    }`,
}

export const skyFragment = /* glsl */ `
  uniform float day;
  ${landscape}
  varying vec3 world;
  void main() {
    vec3 result=mountain(normalize(world-cameraPosition));
    ${output}
  }
`
