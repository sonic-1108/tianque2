import * as THREE from 'three';

type Sample = { base: THREE.Vector3; tip: THREE.Vector3; age: number; length: number };

// A strip lives in world space. Sample only real poses, then reconstruct the
// curved path between them when the blade crosses a large angle in one frame.
export class RibbonTrail {
  mesh: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
  emitting = false;
  private history: Sample[];
  private start = 0;
  private size = 0;
  private connected = false;
  private readonly pos: THREE.BufferAttribute;
  private readonly age: THREE.BufferAttribute;
  private readonly base = new THREE.Vector3();
  private readonly tip = new THREE.Vector3();

  constructor(color: THREE.ColorRepresentation, samples = 30, private lifetime = 0.22, private sym = false) {
    this.history = Array.from({ length: samples }, () => ({
      base: new THREE.Vector3(), tip: new THREE.Vector3(), age: 0, length: 0,
    }));
    // Shots are narrow, camera-facing strips. Subdividing straight flight adds no detail.
    const n = sym ? samples : 1 + (samples - 1) * 5;
    this.pos = new THREE.BufferAttribute(new Float32Array(n * 6), 3).setUsage(THREE.DynamicDrawUsage);
    this.age = new THREE.BufferAttribute(new Float32Array(n * 2), 1).setUsage(THREE.DynamicDrawUsage);
    const idx: number[] = [];
    for (let j = 0; j < (n - 1) * 2; j += 2) idx.push(j, j + 1, j + 2, j + 1, j + 3, j + 2);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', this.pos);
    geo.setAttribute('aAge', this.age);
    geo.setIndex(idx);
    geo.setDrawRange(0, 0);

    // Premultiplied blending combines a translucent coloured body (visible on
    // snow) and additive light (visible at night) in one draw, on both faces.
    const mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, premultipliedAlpha: true,
      uniforms: {
        uColor: { value: new THREE.Color(color) }, uTime: { value: 0 }, uBoost: { value: 1 },
        uSym: { value: sym ? 1 : 0 },
      },
      vertexShader: /* glsl */ `
        attribute float aAge;
        varying vec2 vTrail;
        void main() {
          vTrail = vec2(aAge, float(gl_VertexID & 1));
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
        }`,
      fragmentShader: /* glsl */ `
        uniform vec3 uColor;
        uniform float uTime, uBoost, uSym;
        varying vec2 vTrail;
        void main() {
          float age = clamp(vTrail.x, 0., 1.);
          float life = 1. - age;
          float s = mix(1. - vTrail.y, abs(vTrail.y * 2. - 1.), uSym);
          // The brilliant thread hugs the tip. Its coloured wake splits into
          // two filaments and narrows to a point at the end of the swing.
          float aa = min(.15, .65 * fwidth(s));
          float w = (.19 + .81 * life) * mix(.52, 1., uSym);
          float pulse = sin(12. * age - uTime * 5.);
          float hot = 1. - smoothstep(.008, .043 + aa, abs(s - .022 * (1. - uSym)));
          float wake = 1. - smoothstep(0., w, s);
          float filament = 1. - smoothstep(.002, .016 + aa, abs(s - w * (.25 + .04 * pulse)));
          float silk = 1. - smoothstep(.003, .023 + aa, abs(s - w * (.58 + .06 * pulse)));
          float rim = life * (hot + .42 * filament + .19 * silk);
          float veil = wake * life * life;
          float alpha = .36 * veil + .22 * rim;
          if (alpha < .003) discard;
          vec3 shine = mix(uColor, vec3(1., .98, .95), .84 * hot);
          vec3 radiance = shine * rim + .33 * uColor * veil;
          gl_FragColor = vec4(uColor * .35 * alpha + radiance * uBoost, alpha);
        }`,
    });
    mat.forceSinglePass = true;
    this.mesh = new THREE.Mesh(geo, mat);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 25;
    this.mesh.visible = false;
  }

  setColor(c: THREE.ColorRepresentation, boost = 1) {
    this.mesh.material.uniforms.uColor.value.set(c);
    this.mesh.material.uniforms.uBoost.value = boost;
  }

  get count() { return this.size; }

  private at(i: number) { return this.history[(this.start + i) % this.history.length]; }

  private write(i: number, a: THREE.Vector3, b: THREE.Vector3, age: number) {
    this.pos.setXYZ(i, a.x, a.y, a.z);
    this.pos.setXYZ(i + 1, b.x, b.y, b.z);
    this.age.setX(i, age / this.lifetime);
    this.age.setX(i + 1, age / this.lifetime);
  }

  update(dt: number, base: THREE.Vector3 | null, tip: THREE.Vector3 | null, time: number) {
    if (dt <= 0) return; // hit-stop freezes both the pose and its wake
    for (let i = 0; i < this.size; i++) this.at(i).age += dt;
    while (this.size && this.at(this.size - 1).age >= this.lifetime) this.size--;

    if (this.emitting && base && tip) {
      const prev = this.at(0);
      // Never join two attacks or draw a long streak across a teleport.
      if (!this.connected || base.distanceToSquared(prev.base) > (this.sym ? 144 : 9)) this.size = 0;
      const length = tip.distanceTo(base);
      if (this.size && Math.abs(length - prev.length) > .24 && !this.sym) this.size = 0;
      this.start = (this.start + this.history.length - 1) % this.history.length;
      const s = this.at(0);
      s.base.copy(base);
      s.tip.copy(tip);
      s.age = 0;
      s.length = length;
      this.size = Math.min(this.size + 1, this.history.length);
      this.connected = true;
    } else this.connected = false;

    this.mesh.visible = this.size >= 2;
    if (!this.mesh.visible) return;
    this.mesh.material.uniforms.uTime.value = time;
    let v = 0;
    for (let i = 0; i < this.size; i++) {
      const a = this.at(i);
      this.write(v, a.base, a.tip, a.age);
      v += 2;
      if (this.sym || i === this.size - 1) continue;
      const b = this.at(i + 1);
      const steps = Math.min(5, Math.ceil(a.tip.distanceTo(b.tip) / .12));
      if (steps < 2) continue;
      const prev = this.at(Math.max(0, i - 1)), next = this.at(Math.min(this.size - 1, i + 2));
      const dtAB = b.age - a.age;
      // Time-weighted Hermite tangents prevent uneven frame intervals from
      // stretching a short motion. Constrain reconstructed blades to their length.
      const k0 = dtAB / (b.age - prev.age), k1 = dtAB / (next.age - a.age);
      for (let j = 1; j < steps; j++) {
        const u = j / steps, u2 = u * u, f = u2 * (3 - 2 * u);
        const l = u * (1 - u) * (1 - u) * k0, r = -u2 * (1 - u) * k1;
        this.base.lerpVectors(a.base, b.base, f).addScaledVector(b.base, l).addScaledVector(prev.base, -l)
          .addScaledVector(next.base, r).addScaledVector(a.base, -r);
        this.tip.lerpVectors(a.tip, b.tip, f).addScaledVector(b.tip, l).addScaledVector(prev.tip, -l)
          .addScaledVector(next.tip, r).addScaledVector(a.tip, -r);
        this.tip.sub(this.base).setLength(a.length + (b.length - a.length) * u).add(this.base);
        this.write(v, this.base, this.tip, a.age + dtAB * u);
        v += 2;
      }
    }
    this.mesh.geometry.setDrawRange(0, (v / 2 - 1) * 6);
    this.pos.needsUpdate = this.age.needsUpdate = true;
  }
}
