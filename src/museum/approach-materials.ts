// Sun and shoreline are in world space, shared by the camera and the
// reflected camera below the water.
const output = `
  gl_FragColor=sRGBTransferEOTF(vec4(clamp(result,0.,1.),1.));
  #include <colorspace_fragment>
`
const grain = `
float noiseAt(vec2 xy){
  vec3 q=fract(vec3(xy.xyx)*.1031);
  q+=dot(q,q.yzx+33.33);
  return fract((q.x+q.y)*q.z)-.5;
}
`
const air = `
  uniform sampler2D sky;
  uniform float day;
  vec3 horizon(vec3 d) {
    float a=atan(d.x,-d.z);
    float h=atan(d.y,length(d.xz));
    float u=.768+a*.574;
    float v=.35+h*1.01;
    vec3 light=texture2D(sky,vec2(1.-abs(mod(u,2.)-1.),clamp(v,.002,.998))).rgb;
    vec3 high=mix(vec3(.18,.177,.179),vec3(.66,.735,.79),day);
    return mix(light,high,smoothstep(.77,1.25,v));
  }
`
export const thresholdVertex = `
  varying vec3 point;
  varying vec3 norm;
  varying vec3 pos;
  void main(){
    pos=position;
    norm=normalize(mat3(modelMatrix)*normal);
    point=(modelMatrix*vec4(position,1.)).xyz;
    gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
  }`
export const mountainSky = `
  varying vec3 point;
  ${air}
  void main(){
    vec3 result=horizon(normalize(point-cameraPosition));
    ${output}
  }`

export const monolith = `
  varying vec3 point;
  varying vec3 norm;
  varying vec3 pos;
  uniform float day;
  uniform float index;
  uniform sampler2D stone;
  uniform sampler2D slate;
  uniform float radius;
  ${grain}
  void main(){
    vec3 n=normalize(norm);
    vec3 view=normalize(cameraPosition-point);
    vec2 xy=pos.xy;
    vec2 p=vec2(xy.x,xy.y-7.4);
    float rim=length(p)-radius;
    float facing=abs(n.z);
    bool opening=facing<.99&&rim<.14;
    float angle=atan(p.x,p.y);
    float rightEdge=smoothstep(-.94,.76,p.x/radius);
    float sideLight=smoothstep(-.89,.75,dot(n,normalize(vec3(-.44,.75,-.13))));
    vec2 uv=facing>.8?xy:(opening?vec2(angle*radius,pos.z):vec2(point.z,point.y));
    float soot=texture2D(slate,uv*vec2(.24,.048)).g;
    float small=texture2D(stone,uv*.67).r-.64;
    float sand=texture2D(slate,uv*1.79).r-.23;
    float patina=texture2D(stone,uv/11.).g-.64;
    float stains=texture2D(stone,uv*vec2(.44,.064)).r-.66;
    float paper=noiseAt(gl_FragCoord.xy);
    float aged=.98+.78*(texture2D(stone,uv*vec2(.097,.021)).r-.65);
    float surface=(.82+.5*soot+1.48*patina+.90*small+1.23*sand+1.14*stains)*aged;
    vec3 dusk=vec3(.143,.138,.133);
    vec3 chalk=vec3(.67,.625,.554);
    vec3 stoneColour=mix(dusk,chalk,day);
    vec3 sunColour=mix(vec3(1.,.719,.413),vec3(1.,.869,.71),day);
    float skyward=smoothstep(.0,18.9,point.y);
    float seal=1.-.46*exp(-point.y*1.3);
    float amber=smoothstep(.3,4.5,index);
    vec3 result;
    if(opening){
      // Bronze liner cast against a stone form. Reflected sunlight
      // catches the sprung edge and the lower half of the cylinder.
      float inside=pos.z/2.2;
      float bounce=smoothstep(-.65,1.,n.y*.69+n.x*.72);
      float reflection=pow(1.-abs(dot(view,n)),3.);
      float crescent=pow(smoothstep(.08,1.,n.y*.84+n.x*.63),1.6);
      float sun=(.05+.23*bounce+.16*reflection+.87*crescent+.048*index)*(1.-day*.4);
      sun*=.72+.22*(1.-inside)+.12*cos(inside*2.3);
      vec3 metal=mix(vec3(.135,.084,.058),vec3(.319,.247,.165),day);
      result=metal+sunColour*sun;
      result+=sunColour*(.27*exp(-18.*inside)+.19*exp(-18.*(1.-inside)));
      float cuts=abs(fract(angle*12./3.14159265+.5)-.5);
      result*=.66+.34*smoothstep(.0,.009+fwidth(cuts),cuts);
      result*=.21+.78*surface;
      result*=1.-.49*exp(-max(0.,point.y-1.)*.55);
    }else{
      vec2 size=vec2(4.08,3.71);
      vec2 tile=uv/size;
      vec2 unit=abs(fract(tile+.5)-.5);
      float face=noiseAt(floor(tile));
      float aa=max(.0015,min(.015,fwidth(uv.x)+fwidth(uv.y)));
      vec2 seam=unit*size;
      float line=min(seam.x,seam.y);
      float pit=length(abs(fract(tile)-.5)*size-size*.393);
      result=stoneColour*(.77+skyward*.31+.21*face)*surface;
      result+=sunColour*(.073*skyward+.044*rightEdge)*(.5+.13*index);
      result+=sunColour*(.084+.043*index)*exp(-max(0.,rim)*.59)*rightEdge;
      result+=sunColour*(.35+.18*amber)*sideLight*(1.-facing);
      result*=.54+.46*smoothstep(.005,.022+aa,line);
      result+=vec3(.06)*(1.-smoothstep(0.,.018+aa,abs(line-.041)));
      result*=.4+.6*smoothstep(.016,.041+aa,pit);
      result*=.56+.44*smoothstep(.0,.086,abs(rim-.18));
      result+=sunColour*(.15+.23*rightEdge)*exp(-max(0.,rim)*42.);
    }
    vec3 haze=mix(vec3(.94,.733,.49),vec3(1.,.937,.81),day);
    result*=seal;
    result=mix(result,haze,1.-exp(-index*(.148+.08*rightEdge)*(1.-day*.39)));
    result+=paper*.023;
    ${output}
  }`

export const pathStone = `
  varying vec3 point;
  varying vec3 norm;
  uniform sampler2D slate;
  uniform sampler2D stone;
  uniform float day;
  ${grain}
  void main(){
    vec3 p=point;
    vec2 st=p.xz;
    float worn=texture2D(slate,st*.22).r-.29;
    float soft=texture2D(stone,st*.12).r-.62;
    float grain=texture2D(slate,st*.65).g-.24;
    float line=abs(fract(st.y*.8+.5)-.5);
    float groove=1.-smoothstep(.0,.012+min(.15,fwidth(st.y)),line);
    float path=abs(st.x);
    float wet=worn*.57+soft*.76+grain*.43;
    float depth=clamp(-st.y*.02,0.,1.);
    vec3 base=mix(vec3(.207,.19,.161),vec3(.65,.602,.541),day);
    vec3 amber=mix(vec3(.86,.64,.39),vec3(.97,.882,.774),day);
    float gleam=exp(-abs(st.x-.7)*.48)*(.51+worn);
    float sun=.59+.41*cos((st.y+st.x*1.16)*.675);
    float brightness=.3+.61*(1.-smoothstep(-3.,9.,st.y))+.15*sun;
    vec3 result=base*(.74+wet*1.35)+amber*gleam*brightness;
    result+=amber*sun*.19*(1.-day*.4)*brightness;
    result+=step(2.21,path)*.092;
    result*=1.-groove*.18;
    result+=amber*(soft+grain*.45)*.38;
    result+=amber*pow(max(0.,(gleam*.9+wet*.34)),1.8)*.31;
    result*=.38+.62*max(norm.y,0.);
    result=mix(result,amber,depth*.73);
    result+=noiseAt(gl_FragCoord.xy)*.026;
    ${output}
  }`

export const mirrorWater = {
  name: 'Water before the gate',
  uniforms: {
    color: { value: null },
    tDiffuse: { value: null },
    textureMatrix: { value: null },
    sky: { value: null },
    slate: { value: null },
    time: { value: 0 },
    day: { value: 0 },
  },
  vertexShader: `
    varying vec3 point;
    varying vec4 reflection;
    uniform mat4 textureMatrix;
    void main(){
      reflection=textureMatrix*vec4(position,1.);
      point=(modelMatrix*vec4(position,1.)).xyz;
      gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
    }
  `,
  fragmentShader: `
    varying vec3 point;
    varying vec4 reflection;
    uniform sampler2D tDiffuse;
    uniform sampler2D slate;
    uniform float time;
    ${air}
    ${grain}
    float tide(vec2 p,float t){
      float f=texture2D(slate,p*vec2(.022,.089)+vec2(.0,.019*t)).r;
      f+=.67*texture2D(slate,p*vec2(.069,.29)-vec2(.017,.026)*t).r;
      f+=.36*texture2D(slate,p.yx*vec2(.57,.13)+vec2(.033,.04)*t).r;
      return (f-.58)*2.+.076*sin(4.5*p.y+.71*p.x+.75*t);
    }
    void main(){
      vec3 view=normalize(point-cameraPosition);
      float d=distance(point,cameraPosition);
      vec2 uv=reflection.xy/reflection.w;
      vec2 p=point.xz;
      float wave=tide(p,time)*1.55;
      float still=1.-smoothstep(4.,45.,d);
      float grit=noiseAt(gl_FragCoord.xy);
      vec2 wrinkled=uv+vec2(.017*wave,(wave+.085*grit)*(.044+.086*still));
      vec3 mirror=sRGBTransferOETF(texture2D(tDiffuse,wrinkled)).rgb;
      vec3 water=mix(vec3(.09,.103,.113),vec3(.46,.52,.54),day);
      vec3 result=mix(water,mirror,.81-.43*abs(view.y));
      result+=vec3(1.,.91,.75)*(.194*wave+.029*grit);
      result*=.57+.43*smoothstep(2.36,4.1,abs(p.x));
      result*=.67+.33*smoothstep(.0,3.8,abs(p.y)+max(0.,abs(p.x)-12.24));
      vec3 distant=horizon(vec3(view.x,abs(view.y),view.z));
      result=mix(result,distant,smoothstep(35.,105.,d));
      result=mix(result,horizon(view),smoothstep(82.,165.,d));
      ${output}
    }`,
}
