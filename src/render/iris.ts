import { Vector4 } from 'three';

// In the local coordinates prepared in eyes.ts, positive x goes towards
// the temple on either side. Each aperture fits the existing lash line.
// Per eye: horizontal offset, height offset, half span and corner tilt.
// Shared: open half height, iris radius, height scale, olive/brown mix.
const profiles: Record<string, number[][]> = {
  'hero-jianke.glb': [
    [1.2, -0.45, 12.6, 2.5],
    [1.35, -0.35, 12.7, 2.35],
    [3.82, 5.78, 1.24, 0],
  ],
  'hero-qinshi.glb': [
    [1.3, -0.16, 14.25, 2.6],
    [-1.1, -0.05, 14.15, 2.72],
    [4.65, 6.6, 1, 0.04],
  ],
  'hero-yushou.glb': [
    [-1.9, -0.3, 14.65, 1.45],
    [0.4, 0.1, 13.7, 1.32],
    [4.56, 6.22, 0.94, 0.65],
  ],
};

export function irisFit(file: string) {
  return profiles[file]?.map(([x, y, z, w]) => new Vector4(x, y, z, w));
}

// Modulate the original skinned material only inside the lid opening.
// The paired centres share a gaze axis. Colour goes through the scene's
// physical lighting, shadows, fog and tone mapping like the rest of the face.
export const irisSurface = /* glsl */ `
  float eyeSign = sign(tqEyePos.x);
  vec4 aperture = eyeSign < 0. ? tqEyeLeft : tqEyeRight;
  vec2 localEye = ep - aperture.xy;
  float across = localEye.x / aperture.z;
  float bow = max(0.,1.-across*across);
  float arch = pow(bow,.80);
  float middle = aperture.w*across - 1.1*(1.-bow);
  float upper = middle + tqIris.x*arch*(1.0-.1*across);
  float lowerEdge = middle - tqIris.x*arch*(1.0+.11*across);
  float underLid = upper-localEye.y;
  float aboveLid = localEye.y-lowerEdge;
  float aa = max(.29,.52*footprint);
  float opening = min(min(underLid,aboveLid),aperture.z-abs(localEye.x));
  float cover = smoothstep(-aa-.6,aa+.45,opening);
  float amount = closeEye * (1.-smoothstep(5.5,12.,abs(tqEyePos.z)))
               * smoothstep(.05,.41,dot(tqSmoothNormal,normalize(vViewPosition)));
  // Some lower lids have baked white flecks under the tear duct.
  // Soften only pale, low-chroma fragments below the waterline.
  float tear = smoothstep(.5,1.8,-aboveLid)*(1.-smoothstep(4.,8.,-aboveLid))
             *(1.-smoothstep(.74,1.26,abs(across)));
  float pale = smoothstep(.23,.52,diffuseColor.g)*(1.-smoothstep(.14,.44,diffuseColor.r-diffuseColor.b));
  diffuseColor.rgb = mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.67,.47,.42),amount*tear*pale);
  float margin = (1.-smoothstep(.91,1.07,abs(across)))* smoothstep(-1.35-aa,-.1,underLid)*smoothstep(-.65,1.1,aboveLid);
  tqDetail = amount*max(cover,margin);
  if (tqDetail>.001) {
    vec2 uv = vec2((localEye.x+.91)*eyeSign,(localEye.y-.83)/tqIris.z)/tqIris.y;
    float r = length(uv);
    float blur = aa/tqIris.y;
    float disc = 1.-smoothstep(.94-blur,1.+blur,r);
    float pupil = 1.-smoothstep(.385-blur,.49+blur,r);
    float theta = atan(uv.y,uv.x+.00001);
    float fibres = (.09*sin(39.*theta+7.*r)+.06*sin(63.*theta-9.*r))
                  * (1.-smoothstep(.10,.48,footprint));
    vec3 pigment = mix(vec3(.116,.054,.024),vec3(.068,.093,.063),tqIris.w);
    float ray = (.73-.4*uv.y+fibres)*(1.-smoothstep(.69,.96,r));
    vec3 colour = mix(vec3(.013,.009,.011)+pigment*ray,vec3(.004,.003,.005),pupil);
    vec3 sclera = mix(vec3(.455,.40,.356),vec3(.315,.166,.122),smoothstep(.42,1.,abs(across)));
    float softShadow = (.41+.59*smoothstep(.0,4.7,underLid))*(.76+.24*smoothstep(0.,1.8,aboveLid));
    vec3 surface = mix(sclera,colour,disc)*softShadow;
    // Feather the wet edge under the existing lashes, retain the canthi.
    float lash = (1.-smoothstep(.2,1.55+aa,abs(underLid+.34)))*smoothstep(0.,.5,bow);
    vec3 border = mix(diffuseColor.rgb,vec3(.02,.009,.008),.78*lash);
    diffuseColor.rgb = mix(diffuseColor.rgb,mix(border,surface,cover),tqDetail);
    vec3 curved = normalize(tqSmoothNormal+vec3(uv.x*.24,uv.y*.28,0.));
    normal = normalize(mix(normal,curved,tqDetail*cover*.83));
    tqWet = vec3(uv,cover);
  }
`;

export const irisReflection = /* glsl */ `
  if (tqDetail>0.) {
    // Directional highlight and a soft sky reflection, clipped at the lids.
    // Suppress the original specular flecks instead of doubling reflections.
    vec2 shine = tqWet.xy-source*.54;
    float spread = .019+.013*footprint*footprint;
    float reflection = .39*exp(-dot(shine,shine)/spread)
                     + .031*exp(-dot(shine,shine)/.21);
    float light = clamp(dot(totalDiffuse,vec3(.26,.65,.09))/max(base,.003),0.,1.15);
    vec3 wet = outgoingLight-.82*totalSpecular + vec3(.97,1.,1.)*reflection*light;
    result = mix(result,wet,tqWet.z);
  }
`;
