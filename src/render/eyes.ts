import * as T from 'three';
import { irisFit, irisSurface, irisReflection } from './iris';
import { eyeLandmarks } from './eyeLandmarks';

/** The original eyes are painted into a single skinned surface. Prepare
 * coordinates once before animation, separately for each MeshOpt decode.
 * They interpolate across texture seams and survive the head subdivision. */
export function prepareEyes(root: T.Object3D, file: string, height: number) {
  const pair = eyeLandmarks[file.replace(/\.glb$/, '')];
  if (!pair || !(height > 0)) return;
  const [x0, y0, z0, x1, y1, z1, h] = pair;
  const bones: Record<string, T.Vector3> = {};
  root.traverse((b) => {
    if (!(b instanceof T.Bone)) return;
    const id = b.name
      .toLowerCase()
      .replace(/^mixamorig[:_]?/, '')
      .replace(/[^a-z0-9]/g, '');
    if (['leftarm', 'rightarm', 'hips', 'head'].includes(id)) bones[id] = b.getWorldPosition(new T.Vector3());
  });
  const { leftarm, rightarm, hips, head } = bones;
  if (!leftarm || !rightarm || !head || !hips) return;
  const left = leftarm.sub(rightarm).normalize();
  const forward = left.clone().cross(head.clone().sub(hips)).normalize();
  const up = forward.clone().cross(left);
  if (up.lengthSq() < 0.99) return;
  const point = new T.Vector3();
  root.traverse((mesh) => {
    if (!(mesh instanceof T.SkinnedMesh) || mesh.geometry.hasAttribute('tqOrbit')) return;
    const geo = mesh.geometry;
    const { position, skinIndex, skinWeight } = geo.attributes;
    if (!position || !skinIndex || !skinWeight) return;
    const headWeights = mesh.skeleton.bones.map((b) => /(head|headtopend)$/i.test(b.name));
    if (!headWeights.some(Boolean)) return;
    const attr = new T.Int16BufferAttribute(position.count * 3, 3);
    for (let i = 0; i < position.count; i++) {
      let weight = 0;
      for (let k = 0; k < 4; k++) {
        if (headWeights[skinIndex.getComponent(i, k)]) weight += skinWeight.getComponent(i, k);
      }
      if (weight < 0.25) {
        attr.setXYZ(i, 0, -1600, -3000);
        continue;
      }
      mesh
        .getVertexPosition(i, point)
        .applyMatrix4(mesh.matrixWorld)
        .sub(head)
        .multiplyScalar(1800 / height);
      const t = (point.dot(left) - x0) / (x1 - x0);
      // Keep signed x linear across the nose. Fold only after interpolation.
      const x = (t - 0.5) * 64,
        y = ((point.dot(up) - T.MathUtils.lerp(y0, y1, t)) * 5) / h;
      const z = point.dot(forward) - T.MathUtils.lerp(z0, z1, t);
      attr.setXYZ(i, Math.round(x * 8), Math.round(y * 8), Math.round(z * 8));
    }
    geo.setAttribute('tqOrbit', attr);
  });
}

// Extend the existing material, with no extra draw calls,
// atlas samples, time loop, or emissive layer. Keep skin and hair untouched.
export function shadeEyes(mat: T.MeshStandardMaterial, file: string, amount = { value: 1 }) {
  const compile = mat.onBeforeCompile;
  const key = mat.customProgramCacheKey();
  const fit = irisFit(file);
  mat.customProgramCacheKey = () => key + (fit ? '|iris3' : '|eyes1');
  mat.onBeforeCompile = function (shader, renderer) {
    compile.call(this, shader, renderer);
    shader.uniforms.tqEyeAmount = amount;
    if (fit) {
      shader.uniforms.tqEyeLeft = { value: fit[0] };
      shader.uniforms.tqEyeRight = { value: fit[1] };
      shader.uniforms.tqIris = { value: fit[2] };
      shader.fragmentShader = 'uniform vec4 tqEyeLeft,tqEyeRight,tqIris;\n' + shader.fragmentShader;
    }
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec3 tqOrbit;\nvarying vec3 tqEyePos;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\ntqEyePos = tqOrbit * 0.125;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 tqEyePos;\nuniform float tqEyeAmount;')
      .replace(
        '#include <normal_fragment_maps>',
        `
        vec3 tqSmoothNormal = normal;
        #include <normal_fragment_maps>
        vec2 ep = vec2(abs(tqEyePos.x)-32.,tqEyePos.y);
        float footprint = max(fwidth(ep.x),fwidth(ep.y));
        float closeEye = tqEyeAmount * (1.-smoothstep(1.4,4.,footprint));
        float tqOrbitMask = 0.;
        ${fit ? 'float tqDetail=0.; float falloffEye=0.; vec3 tqWet=vec3(0.);' : ''}
        if (closeEye>0. && abs(ep.x)<${fit ? '24.' : '21.'} && abs(ep.y)<${fit ? '17.' : '10.'} && abs(tqEyePos.z)<${fit ? '24.' : '15.'}) {
          float side = smoothstep(${fit ? '.05,.41' : '.19,.68'},dot(tqSmoothNormal,normalize(vViewPosition)));
          float mask = closeEye * side * (1.-smoothstep(7.,15.,abs(tqEyePos.z)));
          vec2 socket = ep / ${fit ? 'vec2(20.,10.)' : 'vec2(19.,8.)'};
          mask *= 1.-smoothstep(.45,1.,dot(socket,socket));
          ${fit ? `
          // The inner lower lid turns towards the nose, outside the iris depth band.
          vec2 duct = (ep-vec2(-10.,-6.))/vec2(13.,10.);
          falloffEye = 1.-smoothstep(.4,1.,dot(duct,duct));
          mask = max(mask,closeEye*falloffEye*(1.-smoothstep(14.,24.,abs(tqEyePos.z))));` : ''}
          // Suppress the bright spots from creases in the baked normal map.
          tqOrbitMask = mask;
          normal = normalize(mix(normal,tqSmoothNormal,.78*mask));
          metalnessFactor *= 1.-mask;
          roughnessFactor = mix(roughnessFactor,.64,mask);
          ${fit ? irisSurface : ''}
        }`,
      )
      .replace(
        '#include <opaque_fragment>',
        `
        if (tqOrbitMask>0.) {
          float base = dot(diffuseColor.rgb,vec3(.26,.65,.09));
          float lit = dot(outgoingLight,vec3(.26,.65,.09));
          float iris = (1.-smoothstep(.035,.17,base)) * (1.-smoothstep(4.3,8.4,length(ep)));
          float white = smoothstep(.20,.53,base)*(1.-smoothstep(.08,.38,diffuseColor.r-diffuseColor.b));
          float lid = smoothstep(-2.,5.,ep.y);
          // Reduce harsh whites and preserve the shadow cast by the upper lid.
          vec3 result = outgoingLight - ${fit ? '(.68+.30*falloffEye)' : '.68'}*totalSpecular;
          result *= 1.-.27*white-.14*lid;
          result += totalDiffuse*.08*(1.-lid)*(1.-white);
          float lightLevel = clamp(lit/max(base,.015),0.,1.35);
          float lower = exp(-.14*pow(abs(ep.y+2.65),2.));
          result += lightLevel*iris*lower*vec3(.026,.012,.005);
          // A broad, low-energy reflection, on the same side of both pupils.
          // Use screen-space light direction and fade before it becomes a pixel.
          vec2 source = vec2(-.55,.76);
          #if NUM_DIR_LIGHTS > 0
            source = clamp(directionalLights[0].direction.xy,vec2(-1.,.2),vec2(1.));
          #endif
          vec2 delta = vec2(sign(tqEyePos.x)*ep.x,ep.y)-source*2.35;
          float gloss = exp(-dot(delta,delta)/2.2);
          result += vec3(.145,.14,.13)*gloss*iris*lightLevel;
          ${fit ? irisReflection : ''}
          outgoingLight = mix(outgoingLight,result,tqOrbitMask);
        }
        #include <opaque_fragment>`,
      );
  };
  mat.needsUpdate = true;
}
