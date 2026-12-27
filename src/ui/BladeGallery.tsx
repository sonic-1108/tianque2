import { useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { bladeStyles, makeBlade, patterns, type Style } from '../render/blades';
import { HEROES } from '../game/heroes';

const catalog = Object.entries(bladeStyles).map(([file, style]) => ({
  style, title: patterns[style].title, owner: HEROES.find(hero => hero.model === file)?.title ?? '散人',
}));
const notes: Record<Style, string> = {
  reed: '细剑微收，青丝绕柄。顺着剑脊看，能见一线霜色。',
  cloud: '剑根束腰，剑尖修长。两侧的血槽在转动时明暗交替。',
  imperial: '朱丝配金装，剑肩宽厚，护手两翼向上扬起。',
  cleaver: '刀腹向外鼓起，刀尖前探。成对挥动时，赤色刀光沿弧刃扫出。',
  swallow: '刃短而弯，尖端斜挑。双刀各有一线碧光。',
  thorn: '折锋如棘，护手倒钩。反握时，刀尖顺着小臂指向身后。',
  spear: '乌杆缠红丝，锋下系长缨。杆尾另装一枚尖锐的枪鐏。',
};

function Exhibit({ style, turn, detail }: { style: Style; turn: number; detail: boolean }) {
  const size = useThree(s => s.size);
  const blade = useMemo(() => {
    const { group } = makeBlade(style);
    const mesh = group.children[0] as THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>;
    mesh.material.emissive.set(patterns[style].stone);
    mesh.material.emissiveIntensity = .32;
    mesh.geometry.computeBoundingBox();
    const box = mesh.geometry.boundingBox!;
    return { group, material: mesh.material, middle: (box.min.y + box.max.y) / 2, length: box.max.y - box.min.y };
  }, [style]);
  useEffect(() => () => blade.material.dispose(), [blade]);
  const aspect = size.width / Math.max(1, size.height);
  const angle = Math.atan2(aspect, .69);
  const scale = Math.hypot(size.width * .81, size.height * .56) / (detail ? .48 : blade.length);
  return (
    <group rotation-z={-angle} scale={scale}>
      <group rotation-y={turn}>
        <primitive object={blade.group} position-y={detail ? -(style === 'spear' ? 1.115 : .055) : -blade.middle} />
      </group>
    </group>
  );
}

export function BladeGallery({ model }: { model: string }) {
  const [style, setStyle] = useState<Style>(() => bladeStyles[model] ?? 'reed');
  const [turn, setTurn] = useState(.18);
  const [detail, setDetail] = useState(false);
  const drag = useRef<{ id: number; x: number; turn: number } | null>(null);
  const spec = patterns[style];
  return <div className="blade-gallery">
    <div className="blade-stage" role="group" aria-label="兵器立体展示"
      onPointerDown={e => {
        if (e.button !== 0) return;
        drag.current = { id: e.pointerId, x: e.clientX, turn };
        e.currentTarget.setPointerCapture(e.pointerId);
      }}
      onPointerMove={e => {
        const d = drag.current;
        if (d?.id === e.pointerId) setTurn(d.turn + (e.clientX - d.x) * .016);
      }}
      onLostPointerCapture={() => { drag.current = null; }}>
      <div className="blade-legend"><b>{spec.title}</b><span>门派兵器　/　{catalog.find(x => x.style === style)?.owner}</span></div>
      <Canvas orthographic camera={{ position: [0, 0, 1600], near: .1, far: 4000, zoom: 1 }} frameloop="demand" dpr={[1, 2]}
        gl={{ antialias: true, alpha: true }} style={{ pointerEvents: 'none' }}>
        <hemisphereLight args={['#dcefff', '#f6bc82', 1.45]} />
        <directionalLight color="#fff4da" position={[-3, 5, 6]} intensity={2.2} />
        <directionalLight color="#a6ddff" position={[3, -1, -2]} intensity={2} />
        <Exhibit style={style} turn={turn} detail={detail} />
      </Canvas>
      <span className="blade-hint">左右拖动旋转</span>
    </div>
    <div className="blade-tools">
      <p>{notes[style]}</p>
      <div>
        <button type="button" onClick={() => setTurn(t => t + Math.PI / 4)}>转动</button>
        <button type="button" aria-pressed={detail} onClick={() => setDetail(d => !d)}>{detail ? '看全貌' : '看细节'}</button>
        <button type="button" onClick={() => { setDetail(false); setTurn(.18); }}>复位</button>
      </div>
    </div>
    <div className="blade-list" role="group" aria-label="选择门派兵器">
      {catalog.map(item => <button key={item.style} type="button" aria-pressed={item.style === style}
        onClick={() => { setStyle(item.style); setTurn(.18); setDetail(false); }}>
        <strong>{item.title}</strong><span>{item.owner}</span>
      </button>)}
    </div>
  </div>;
}
