// 图鉴 as pictures (owner: all text, nobody wants to read that). Every entry has a picture in public/codex/: beasts,
// fish and treasures are Tripo renders (b-*, cx-f-*, cx-*), places and wonders a round window on the map (pl-*, w-*),
// folk their faces (p-npc-*), bosses their bodies (boss-*). What you haven't found shows as a dark shape; a card
// opens to a big picture with its words.
import { useState } from 'react';
import type { Sim } from '../game/sim';
import { ITEMS } from '../game/economy';
import { BEASTS, ZONE_NAME, bookList, known, placed, type BookKind } from '../game/explore';

const BASE = import.meta.env.BASE_URL + 'codex/';
export const picOf = (kind: BookKind, id: string) => {
  if (kind === 'b') return `${BASE}b-${id}.webp`;
  if (kind === 'f') return `${BASE}cx-f-${id}.webp`;
  if (kind === 'p') return `${BASE}pl-${id}.webp`;
  if (kind === 't') return `${BASE}cx-${id.replace(/_/g, '-')}.webp`;
  return `${BASE}w-${id}.webp`;
};
export const facePic = (model: string) => `${BASE}p-${model.replace(/\.glb$/, '')}.webp`;
const FISH_IDS = new Set(['crucian', 'grass', 'carp', 'eel', 'mandarin', 'goldcarp', 'shrimp', 'crab', 'sturgeon']);
/** a bag thing's picture: the Tripo render made for it (it-*), the codex's own for fish, beasts for mounts, the
 *  giver's face for a keepsake; materials and errand things have none (Pic draws a seal) */
export function itemPic(id: string, faceOf?: (name: string) => string | undefined): string {
  if (FISH_IDS.has(id)) return `${BASE}cx-f-${id}.webp`;
  if (id === 'nanzhu') return `${BASE}cx-sea-pearl.webp`;
  if (id === 'hen') return `${BASE}b-hen.webp`;
  if (id.startsWith('m:')) return `${BASE}b-${/tuo/.test(id) ? 'camel' : 'horse'}.webp`;
  if (id.startsWith('ks:')) {
    const m = faceOf?.(id.slice(3));
    return m ? facePic(m) : `${BASE}none.webp`;
  }
  if (id.startsWith('er_') || /_(c|r|x)$/.test(id) || id === 'iron' || id === 'hide' || id === 'xuan') return `${BASE}none.webp`;
  return `${BASE}it-${id.replace(/[_:]/g, '-')}.webp`;
}
export const bodyPic = (model: string) => `${BASE}${model.replace(/\.glb$/, '')}.webp`;

const BEAST_TEXT: Record<string, string> = {
  deer: '成群在林边吃草，一惊就一起跑。猎户说，鹿角秋天最硬。',
  rabbit: '草丛里一窜就没了影。烤着吃最香。',
  fox: '红毛白尾巴，见了人就溜，从来不回头。',
  boar: '先刨地吼两声，再一头撞过来。别硬碰。',
  ox: '村边的老黄牛，比放牛娃岁数还大。',
  dog: '村里的大黄，在村里会一直跟着你。',
  hen: '王婆婆家的芦花鸡，跑得飞快，悄悄靠近再按 F。',
  crane: '永安城宫苑里的仙鹤，一条腿站着打盹。',
  horse: '驿站和草原上的马，骑上跑得快多了。',
  wolf: '雪岭北坡的狼群，会绕着你转，一头一头打。',
  sheep: '敕勒川的羊群，认人，别吓着它们。',
  camel: '三天不喝水也走得动，沙地里比马快。',
};
const CURIO_TEXT: Record<string, string> = {
  bronze_jue: '三足的青铜酒爵，铜锈下面还能摸到饕餮纹。', old_mirror: '背面铸着瑞兽葡萄，照人还清清楚楚。', jade_cicada: '含在口中的玉蝉，古人说能让魂魄重生。',
  tq_scroll: '烧焦了边的《天阙志》残卷，字迹淡得快看不清了。', gilt_hook: '鎏金的龙形带钩，镶着绿松石。', white_bowl: '薄得透光的白瓷碗，釉面开着细细的冰裂。',
  jade_suit: '几片用金丝连着的玉片，是金缕玉衣上掉下来的。', sword_book: '线装的旧剑谱，翻开一页画着剑招。',
  wolf_gold: '狼头形的金饰，眼睛嵌着绿松石，草原贵族的佩饰。', bone_flute: '鹿角磨成的骨笛，六个孔，吹起来像风。', stirrup: '一对铜马镫，皮带都磨断了。',
  turquoise: '绿松石和红珊瑚串成的项链。', wolf_bowl: '银碗外壁锤出一圈奔跑的狼。', saddle_ring: '马鞍上的银饰，刻着骑马的人。',
  wolf_totem: '木头刻的苍狼头，挂着马鬃，是狼帐的图腾。', ice_jade: '冰一样的蓝玉，摸着凉丝丝的。',
  silver_ewer: '粟特商人的银壶，壶身上锤着跳舞的胡人。', glass_cup: '从波斯来的琉璃杯，磨着蜂窝一样的面。', camel_bell: '驼队的铜铃，一响就知道商队到了。',
  sogd_coin: '一摞粟特金币，上头压着国王的像。', night_cup: '薄得能透光的玉杯，葡萄美酒夜光杯。', wood_slip: '一捆木简，写着谁也认不得的佉卢文。',
  apsara: '敦煌壁画上剥下来的一块，飞天的飘带还在。', hetian_bi: '羊脂一样白的和田玉璧。',
  miao_collar: '一层一层的苗银项圈，挂满银叶子和小铃铛。', bronze_drum: '鼓面上铸着太阳和青蛙的铜鼓。', batik: '靛蓝的蜡染布，染着蝴蝶和鸟。',
  horn_cup: '水牛角做的酒杯，口上镶着银。', butterfly_pin: '银丝编的蝴蝶簪，一动就叮当响。', lusheng: '苗家的芦笙，几根竹管插在木斗上。',
  gu_box: '刻着虫纹的玉匣子，不知道里面装过什么。', night_pearl: '夜里自己发光的夜明珠。',
  coral: '一株红珊瑚，像一棵小树。', conch: '海螺号，吹起来呜呜地响，渔船听见就回港。', blue_plate: '青花瓷盘，画着浪里的龙，边上磕了个口。',
  jiaoxiao: '鲛人织的纱，薄得像月光。', compass: '风水先生的罗盘，一圈一圈写满了字。', ambergris: '一块灰金色的龙涎香，闻着又腥又香。',
  sea_pearl: '一颗金光闪闪的南海大珠，躺在蚌壳里。', gold_ingot: '沉船里捞上来的金锭，粘着藤壶和珊瑚。',
  tomb_crown: '西域古王的金冠，嵌着绿松石和石榴石。', sea_seal: '盘着海龙的铜印，是镇海用的。', gu_slough: '金蚕王蜕下来的皮，金灿灿的，透着邪气。',
};
const PLACE_KIND: Record<string, string> = { town: '城镇', place: '去处', view: '望景', cave: '秘洞', wild: '野外' };

/** a picture that hides itself if the file isn't there yet (a seal-like circle with the first character stands in) */
export function Pic({ src, name, dark, round, small }: { src: string; name: string; dark?: boolean; round?: boolean; small?: boolean }) {
  const [bad, setBad] = useState(false);
  const sm = small ? ' small' : '';
  // the first character of the name stands in (skipping 买 / 卖 / 送 on a shop's button)
  const ch = name.replace(/^(买|卖|送上|送)/, '').slice(0, 1);
  if (bad || src.endsWith('/none.webp')) return <span className={'cx-pic cx-none' + sm + (dark ? ' dark' : '')}>{dark ? '？' : ch}</span>;
  return <img className={'cx-pic' + sm + (dark ? ' dark' : '') + (round ? ' round' : '')} src={src} alt={dark ? '' : name} loading="lazy" onError={() => setBad(true)} />;
}

type Entry = { id: string; name: string; hint: string; zone?: string; got: boolean; pic: string; text: string; sub: string };
function entries(sim: Sim, kind: BookKind): Entry[] {
  const P = sim.progress, pl = placed();
  return bookList(kind).map((x) => {
    const got = known(P, kind, x.id);
    let text = '', sub = x.zone ? ZONE_NAME[x.zone as keyof typeof ZONE_NAME] ?? '' : '';
    if (kind === 'b') text = BEAST_TEXT[x.id] ?? '';
    if (kind === 'f') text = ITEMS[x.id]?.desc ?? '';
    if (kind === 't') text = CURIO_TEXT[x.id] ?? '';
    if (kind === 'p') {
      const s = pl.sites.find((q) => q.id === x.id);
      sub = `${sub}${s ? ' · ' + (PLACE_KIND[s.kind] ?? '') : ''}`;
      text = got ? '去过了。大地图上能看到它在哪儿。' : '';
    }
    if (kind === 'w') {
      const w = pl.wonders.find((q) => q.id === x.id);
      text = got ? w?.text ?? '' : '';
      sub = w?.hint ?? sub;
    }
    return { id: x.id, name: x.name, hint: x.hint, zone: x.zone, got, pic: picOf(kind, x.id), text, sub };
  });
}

/** one part of the book as a wall of pictures */
export function PicBook({ sim, kind }: { sim: Sim; kind: BookKind }) {
  const [open, setOpen] = useState<string | null>(null);
  const list = entries(sim, kind);
  const e = open ? list.find((x) => x.id === open) : null;
  const round = kind === 'p' || kind === 'w';
  if (e)
    return (
      <div className="cx-detail">
        <div className="cx-big">
          <Pic src={e.pic} name={e.name} dark={!e.got} round={round} />
        </div>
        <div className="cx-words">
          <h3>{e.got ? e.name : '？？？'}</h3>
          <div className="cx-sub">{e.sub}</div>
          <p>{e.got ? e.text || '已收录。' : `还没见过。${e.hint ? '线索：' + e.hint : ''}`}</p>
          <button onClick={() => setOpen(null)}>返回</button>
        </div>
      </div>
    );
  return (
    <div className={'cx-wall' + (kind === 'p' ? ' small' : '')}>
      {list.map((x) => (
        <button key={kind + x.id} className={'cx-card' + (x.got ? ' got' : '')} onClick={() => setOpen(x.id)} title={x.got ? x.name : x.hint}>
          <Pic src={x.pic} name={x.name} dark={!x.got} round={round} />
          <b>{x.got ? x.name : '？？？'}</b>
          {!x.got && x.hint && <span>{x.hint}</span>}
        </button>
      ))}
    </div>
  );
}
export const BEAST_IDS = BEASTS.map(([id]) => id);
