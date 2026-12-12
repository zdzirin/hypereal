import * as T from 'three'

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

export function paintedMaterial() {
  return new T.ShaderMaterial({ vertexShader: vertex, fragmentShader: fragment })
}
