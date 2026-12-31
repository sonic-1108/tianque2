import * as T from 'three';

// 新年快乐. Outlined brush strokes keep the same lettering even on devices without a CJK font.
const strokes = [
  'M20 5 Q39 8 33 19 L28 22 Z M6 24 L41 17 Q50 18 48 23 L10 30 Z M13 31 Q31 33 23 43 L19 44 Z M36 25 L45 29 L31 43 L28 42 Z M2 46 L43 38 L50 43 L6 52 Z M6 59 L41 52 L47 57 L10 65 Z M22 49 L31 46 L30 85 Q27 99 22 92 L12 81 L22 84 Z M16 65 L22 70 Q11 82 1 84 Z M33 64 Q49 65 45 76 L41 76 Z M52 25 Q74 16 81 6 L94 15 Q80 21 61 26 Q62 77 34 95 Q54 68 52 25 Z M59 44 L90 36 L99 42 L60 49 Z M72 46 L83 43 L81 89 Q78 104 73 91 Z',
  'M29 3 L42 10 Q27 33 5 44 Q23 24 29 3 Z M29 23 L76 15 Q88 16 88 22 L30 30 Z M22 43 L70 35 L81 40 L78 43 L25 50 Z M23 44 L34 46 L32 65 L23 67 Z M3 68 Q53 58 88 54 L99 60 L94 63 Q48 63 10 76 Z M48 27 L61 25 L59 90 Q55 105 50 93 Z',
  'M10 33 Q13 55 3 55 Q-1 48 10 33 Z M14 7 L26 12 L23 86 Q20 104 15 90 Z M26 28 Q43 31 35 42 Z M37 29 L73 22 L84 28 L78 51 L68 52 L72 30 L40 36 Z M29 55 L88 46 L98 52 L93 55 L32 62 Z M49 5 L62 10 Q63 79 28 95 Q54 67 49 5 Z M59 55 Q75 76 99 86 L82 92 Q69 81 56 59 Z',
  'M18 25 Q54 16 71 5 L84 15 Q59 23 28 27 L21 50 L81 39 L93 45 L89 48 Q45 50 17 59 L10 52 Z M44 29 L56 31 L55 84 Q52 103 44 94 L29 80 L44 83 Z M28 60 L38 67 Q23 83 2 87 Q19 76 28 60 Z M64 58 Q97 65 93 83 L87 85 Q78 72 64 58 Z',
];
function greeting() {
  const canvas = document.createElement('canvas');
  canvas.width = 1536;
  canvas.height = 384;
  const ctx = canvas.getContext('2d')!;
  ctx.scale(2, 2);
  const gold = ctx.createLinearGradient(0, 40, 0, 154);
  for (const [offset, color] of [
    [0, '#ffed9e'],
    [0.34, '#ffffeb'],
    [0.58, '#ffdf65'],
    [0.88, '#ff9e26'],
    [1, '#fff9ae'],
  ] as const)
    gold.addColorStop(offset, color);
  const text = new Path2D();
  strokes.forEach((d, i) => {
    text.addPath(
      new Path2D(d),
      new DOMMatrix()
        .translate(142 + i * 122, i === 1 || i === 2 ? 36 : 41)
        .scale(1.16)
        .skewX(-5),
    );
  });
  ctx.lineJoin = 'round';
  ctx.shadowColor = '#ff6f16';
  ctx.shadowBlur = 38;
  ctx.strokeStyle = '#b03d12';
  ctx.lineWidth = 7;
  ctx.stroke(text);
  ctx.shadowBlur = 9;
  ctx.strokeStyle = '#ff9c24';
  ctx.lineWidth = 4;
  ctx.stroke(text);
  ctx.shadowBlur = 0;
  ctx.fillStyle = ctx.strokeStyle = gold;
  ctx.lineWidth = 1.7;
  ctx.stroke(text);
  ctx.fill(text);
  // Mirrored ruyi clouds and starbursts on either side of the inscription.
  for (const s of [1, -1]) {
    ctx.save();
    if (s === -1) {
      ctx.translate(768, 0);
      ctx.scale(-1, 1);
    }
    const cloud = new Path2D(
      'M14 111 Q27 106 43 109 C77 115 78 90 103 94 C145 100 111 127 96 111 C88 102 104 98 108 105 M41 104 Q64 102 73 93 C80 86 87 79 108 87 M53 117 Q71 118 85 108 M85 51 L89 67 L101 71 L89 75 L85 88 L81 75 L69 71 L81 67 Z',
    );
    ctx.shadowColor = '#ff7a18';
    ctx.shadowBlur = 13;
    ctx.strokeStyle = '#b8491e';
    ctx.lineWidth = 5;
    ctx.stroke(cloud);
    ctx.strokeStyle = gold;
    ctx.lineWidth = 2.7;
    ctx.stroke(cloud);
    ctx.restore();
  }
  const tex = new T.CanvasTexture(canvas);
  tex.colorSpace = T.SRGBColorSpace;
  return tex;
}

// Two draws for the sky display. Sidereal directions are relative to the viewer, timing is shared.
export function newYearSky() {
  const root = new T.Group();
  root.name = '新年快乐';
  const map = greeting();
  const words = new T.Mesh(
    new T.PlaneGeometry(1, 0.25),
    new T.MeshBasicMaterial({ map, transparent: true, depthWrite: false, fog: false, toneMapped: false }),
  );
  const rays = 72,
    steps = 9,
    bursts = 4,
    count = rays * steps * bursts * 2;
  const geo = new T.BufferGeometry(),
    pos = new T.BufferAttribute(new Float32Array(count * 3), 3),
    colors = new T.BufferAttribute(new Float32Array(count * 4), 4);
  geo.setAttribute('position', pos);
  geo.setAttribute('color', colors);
  const shells = new T.LineSegments(
    geo,
    new T.LineBasicMaterial({
      transparent: true,
      depthWrite: false,
      vertexColors: true,
      fog: false,
      toneMapped: false,
    }),
  );
  shells.frustumCulled = false;
  root.add(shells, words);
  const palette = ['#ffb327', '#ff5553', '#ffe391', '#ff8743'].map((c) => new T.Color(c));
  const forward = new T.Vector3();
  function update(cam: T.PerspectiveCamera, ms: number) {
    cam.getWorldDirection(forward);
    // Keep the greeting above the horizon. Roofs, mountain ridges and characters occlude it normally.
    const pitch = Math.asin(T.MathUtils.clamp(forward.y, -1, 1));
    const elevation = T.MathUtils.clamp(pitch + ((cam.fov * Math.PI) / 180) * 0.37, 0.173, 0.49);
    const range = 85;
    forward.y = 0;
    forward.normalize().multiplyScalar(range * Math.cos(elevation));
    forward.y = range * Math.sin(elevation);
    root.position.copy(cam.position).add(forward);
    root.lookAt(cam.position);
    root.scale.setScalar(range * 2 * Math.tan((cam.fov * Math.PI) / 360) * Math.min(0.71, 0.76 * cam.aspect));
    const t = (ms % 12000) / 1000;
    let n = 0;
    for (let b = 0; b < bursts; b++) {
      const age = (t + 12 - 3 * b) % 12;
      if (age > 3.8) continue;
      const cx = (b % 2 ? 1 : -1) * (b < 2 ? 0.65 : 0.56),
        cy = b < 2 ? 0.015 : -0.063;
      const tint = palette[b];
      for (let j = 0; j < rays; j++) {
        const a = j * 2.39996 + b,
          r = (0.108 + 0.077 * Math.sin(j * 47) ** 2) * (b < 2 ? 1 : 0.72);
        const dx = r * Math.cos(a),
          dy = r * Math.sin(a);
        const life = 2.6 + 0.96 * Math.sin(j * 71) ** 2;
        if (age > life) continue;
        for (let k = 0; k < steps; k++) {
          for (let m = 0; m < 2; m++) {
            const u = (k + m) / steps,
              sec = Math.max(0, age - u * (0.38 + 0.34 * age));
            const spread = 1 - Math.exp(-sec * 1.91);
            const fade = (1 - u) * Math.min(1, life - age) * (0.83 + 0.17 * Math.cos(t * 13 + j));
            pos.setXYZ(n, cx + dx * spread, cy + dy * spread - 0.016 * sec * sec, -0.023);
            const hot = Math.max(0, 1 - u * 6);
            colors.setXYZW(n++, tint.r, tint.g + hot * 0.42, tint.b + hot * 0.36, fade);
          }
        }
      }
    }
    geo.setDrawRange(0, n);
    pos.needsUpdate = colors.needsUpdate = true;
  }
  function dispose() {
    map.dispose();
    words.geometry.dispose();
    words.material.dispose();
    geo.dispose();
    shells.material.dispose();
  }
  return { root, update, dispose };
}
