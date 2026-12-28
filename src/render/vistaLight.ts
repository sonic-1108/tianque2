import * as T from 'three';
import { Reflector } from 'three/examples/jsm/objects/Reflector.js';
import type { GfxLevel } from './gfx';

export type SkyTime = { value: number };
function noiseTexture() {
  const data = new Uint8Array(256 * 256);
  let seed = 82439;
  for (let i = 0; i < data.length; i++) {
    seed = (Math.imul(seed, 1664525) + 1013904223) | 0;
    data[i] = seed >>> 24;
  }
  const t = new T.DataTexture(data, 256, 256, T.RedFormat);
  t.wrapS = t.wrapT = T.RepeatWrapping;
  t.magFilter = t.minFilter = T.LinearFilter;
  t.needsUpdate = true;
  return t;
}
const noise = noiseTexture();
const vapour = `
uniform sampler2D grains;
uniform float age;
float mist(vec2 p){
  float n=0., a=.535;
  for(int i=0;i<5;i++){
    n+=a*texture2D(grains,p/256.).r;
    p=mat2(1.7,-1.19,1.19,1.7)*p;
    a*=.49;
  }
  return n;
}
`;
export function firmament(peak: boolean, age: SkyTime) {
  const mat = new T.ShaderMaterial({
    uniforms: { grains: { value: noise }, age },
    side: T.BackSide,
    depthWrite: false,
    vertexShader: `varying vec3 line;
    void main(){
      vec4 w=modelMatrix*vec4(position,1.);
      line=w.xyz-cameraPosition;
      gl_Position=projectionMatrix*viewMatrix*w;
    }`,
    fragmentShader: `varying vec3 line;
    ${vapour}
    void main(){
      vec3 d=normalize(line);
      float h=max(0.,d.y);
      vec2 sky=d.xz/(.07+abs(d.y));
      vec2 flow=sky*1.58+vec2(age*.014,0.);
      float f=mist(flow);
      float clouds=smoothstep(.43,.74,f)*smoothstep(.005,.18,h);
      ${
        peak
          ? `
        vec3 sun=normalize(vec3(.34,.24,-1.));
        float q=distance(d,sun);
        vec3 col=mix(vec3(1.54,1.02,.68),vec3(.093,.38,.63),smoothstep(-.08,.54,h));
        col=mix(col,mix(vec3(1.6,1.35,1.03),vec3(.41,.59,.71),smoothstep(.52,.8,f)),clouds);
        col+=vec3(1.5,.78,.29)*(.018/(.012+q*q)+4.*(1.-smoothstep(.049,.051,q)));
        float ray=mist(vec2(atan(d.y-sun.y,d.x-sun.x)*36.,age*.027));
        col+=vec3(.38,.28,.12)*ray*exp(-q*3.);
        float foam=mist(d.xz/(.022+abs(d.y))*.85+vec2(age*.02,0.));
        col=mix(col,mix(vec3(.38,.6,.7),vec3(1.6,1.36,1.1),smoothstep(.29,.68,foam)),1.-smoothstep(-.3,-.002,d.y));
      `
          : `
        vec3 col=mix(vec3(.43,.20,.31),vec3(.013,.027,.132),smoothstep(-.05,.27,h));
        col=mix(col,vec3(.002,.007,.038),smoothstep(.28,.9,h));
        float a=atan(d.x,-d.z);
        float arc= .33+.09*sin(4.*a+.2*age)+.05*sin(9.*a+.25*age);
        float haze=exp(-abs(h-arc)*9.)*smoothstep(.26,.83,mist(vec2(a*13.,h*2.+age*.08)));
        col+=haze*mix(vec3(.13,.26,.7),vec3(.02,.65,.63),sin(5.*a)*.5+.5);
        vec2 cell=sky*62.;
        float spark=texture2D(grains,(floor(cell)+.5)/256.).r;
        col+=smoothstep(.946,1.,spark)*(1.-smoothstep(0.,.14,length(fract(cell)-.5)))*2.3;
        col=mix(col,vec3(.25,.13,.31),clouds*.65);
        vec3 lunar=normalize(vec3(.33,.255,-1.));
        float q=distance(d,lunar);
        float moon=mist(d.xy*42.);
        col+=vec3(.55,.75,1.)*.017/(.024+q*q);
        col=mix(col,vec3(.85,1.12,1.55)*(1.+1.9*moon),1.-smoothstep(.117,.1185,q));
      `
      }
      gl_FragColor=vec4(col,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
  });
  const sky = new T.Mesh(new T.SphereGeometry(1250, 48, 28), mat);
  sky.renderOrder = 1;
  return sky;
}

export function mirrorLake(age: SkyTime, lv: GfxLevel) {
  const plane = new T.PlaneGeometry(490, 490);
  const width = lv === 'high' ? 1024 : lv === 'mid' ? 640 : 320;
  const lake = new Reflector(plane, { textureWidth: width, textureHeight: width, clipBias: 0.0008, multisample: 0 });
  const mat = lake.material as T.ShaderMaterial;
  mat.uniforms.age = age;
  mat.uniforms.walker = { value: new T.Vector2() };
  mat.uniforms.grains = { value: noise };
  mat.vertexShader = mat.vertexShader.replace('void main() {', 'varying vec2 water; void main() { water = position.xy;');
  mat.fragmentShader = mat.fragmentShader
    .replace('void main() {', vapour + ' uniform vec2 walker; varying vec2 water; void main() {')
    .replace(
      'vec4 base = texture2DProj( tDiffuse, vUv );',
      `
      vec2 p=water*vec2(.9,3.);
      float ripple=texture2D(grains,(p+vec2(age*.7,age*.85))/256.).r-.5;
      ripple+=.45*sin(water.y*11.+age*1.55+3.*sin(water.x*3.+age)+5.*ripple);
      float distanceToFeet=length(water-walker);
      float rings=sin(distanceToFeet*15.-age*5.)*(1.-smoothstep(.35,2.7,distanceToFeet));
      ripple+=rings*.24;
      vec2 off=vec2(.003,.013)*ripple;
      vec4 base=texture2D(tDiffuse,vUv.xy/vUv.w+off);`,
    )
    .replace(
      'blendOverlay( base.rgb, color )',
      'base.rgb*vec3(.56,.68,.77)+vec3(.004,.028,.075)+vec3(.1,.23,.35)*pow(max(rings,0.),5.)+.055*pow(abs(ripple),4.)',
    );
  lake.rotation.x = -Math.PI / 2;
  lake.position.y = 0.025;
  return lake;
}
export function cataract(age: SkyTime) {
  return new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
    uniforms: { age, grains: { value: noise } },
    vertexShader: `varying vec2 v;void main(){v=uv; vec3 p=position;
    p.z+=.025*sin(uv.x*34.);gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}`,
    fragmentShader: `varying vec2 v;
    ${vapour}
    void main(){
      float water=mist(vec2(v.x*21.,v.y*9.+age*1.8));
      float opacity=smoothstep(.02,.46,v.y)*smoothstep(0.,.16,min(v.x,1.-v.x));
      gl_FragColor=vec4(mix(vec3(.06,.56,.65),vec3(1.8,1.97,1.85),water),opacity*(.26+water));
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
  });
}
