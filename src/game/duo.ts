// 双人江湖. Only the room host holds the deck and unresolved sword choices.
export const games = {
  boat: {
    name: '同舟渡险',
    summary: '一人掌舵，一人划桨，合力闯过八道礁口。',
    seal: '渡',
    type: '协作',
    story: '夜潮冲断了浮桥。阿照举灯引路，请你们护送最后一船乡亲渡过八道礁口。',
    rules: '一人掌舵定方向，一人划桨定格数。直行不换道，最后再算上潮流。每过一关交换分工，撞礁三次就会沉船。',
    title: '同舟共济',
  },
  pairs: {
    name: '照影寻双',
    summary: '一人翻一张，记住灯影的位置，找齐八对。',
    seal: '影',
    type: '记忆',
    story: '小满打翻了灯匣，十六片灯影散落一地。两人各翻一片，把一样的影子收回匣中。',
    rules: '每轮各翻一张，配对成功就留下。下轮交换先手，十六轮内找齐八对。',
    title: '心有灵犀',
  },
  sword: {
    name: '月下问剑',
    summary: '暗选剑招，猜对手的心思。双方属性相同。',
    seal: '剑',
    type: '对决',
    story: '借归潮钟的一声余韵，在月下过几招。双方各有九点气血，不看等级和装备。',
    rules:
      '同时暗选。快剑打 2 点并打断重剑，格挡反伤快剑 2 点。蓄气加 2 气（上限 4），重剑耗 2 气、破挡打 4 点。十二回合后比较气血。',
    title: '月下剑客',
  },
} as const;
export type Mode = keyof typeof games;
export const modes = Object.keys(games) as Mode[];
export const faces = ['月', '潮', '鲸', '鹤', '莲', '灯', '竹', '雪'];
export const blades = ['快剑', '格挡', '蓄气', '重剑'];
export type Seat = 0 | 1;
export type Board = {
  id: string;
  mode: Mode;
  phase: 'invite' | 'play' | 'end';
  names: [string, string];
  turn: number;
  round: number;
  lead: Seat;
  picks: number[];
  log: string;
  result: 'pass' | 'lose' | 'draw' | Seat | null;
  hp: number[];
  qi: number[];
  boat: number;
  gate: number;
  current: number;
  cards: number[];
  last: number[];
  matches: number;
};
export type Table = { board: Board; deck: number[]; gid: string; until: number };
export const lifetime = (b: Board) => (b.phase === 'play' ? 180000 : 60000);
function channel(b: Board) {
  const choices: number[][] = [];
  for (let flow = -1; flow <= 1; flow++)
    for (let d = -2; d <= 2; d++) {
      const target = b.boat + flow + d;
      if (target >= 0 && target < 5 && target !== b.boat) choices.push([target, flow]);
    }
  [b.gate, b.current] = choices[Math.floor(Math.random() * choices.length)];
}
export function deal(mode: Mode, gid: string, names: [string, string], now = Date.now()): Table {
  const board: Board = {
    mode,
    id: now.toString(36) + '-' + Math.random().toString(36).slice(2, 9),
    names,
    phase: 'invite',
    turn: 0,
    round: 1,
    lead: 0,
    picks: [-1, -1],
    log: '',
    result: null,
    hp: [mode === 'boat' ? 3 : 9, 9],
    qi: [0, 0],
    boat: 2,
    gate: 0,
    current: 0,
    cards: [],
    last: [],
    matches: 0,
  };
  const deck: number[] = [];
  if (mode === 'boat') channel(board);
  if (mode === 'pairs') {
    board.cards = Array(16).fill(-1);
    for (let k = 0; k < 16; k++) deck.push(k % 8);
    for (let k = 15; k > 0; k--) {
      const j = Math.floor(Math.random() * (k + 1));
      [deck[j], deck[k]] = [deck[k], deck[j]];
    }
  }
  return { board, deck, gid, until: now + lifetime(board) };
}
export function view(b: Board, me: Seat): Board {
  const picks = [...b.picks];
  if (b.mode === 'sword' && picks[1 - me] >= 0) picks[1 - me] = -2;
  return { ...b, picks };
}
export function legal(b: Board, me: Seat, n: number) {
  if (b.phase !== 'play' || !Number.isInteger(n) || n < 0 || b.picks[me] !== -1) return false;
  if (b.mode === 'pairs')
    return (
      n < 16 &&
      (b.cards[n] === -1 || b.last.includes(n)) &&
      b.picks[1 - me] !== n &&
      (b.lead === me || b.picks[b.lead] !== -1)
    );
  if (b.mode === 'sword') return n < 4 && (n !== 3 || b.qi[me] >= 2);
  return n < 3;
}
function pairFlip(t: Table, me: Seat, n: number) {
  const b = t.board;
  b.last = [];
  b.picks[me] = n;
  if (b.picks[1 - me] < 0) return;
  const [a, c] = b.picks;
  if (t.deck[a] === t.deck[c]) {
    b.cards[a] = b.cards[c] = t.deck[a];
    b.matches++;
    b.log = '收回一对「' + faces[t.deck[a]] + '」';
  } else {
    b.last = [a, c];
    b.log = '记住这两张，翻下一张时会盖回去。';
  }
  if (b.matches === 8) b.result = 'pass';
  else if (b.round === 16) b.result = 'lose';
}
export function reveal(t: Table, me: Seat) {
  const b = view(t.board, me);
  if (b.mode === 'pairs') {
    b.cards = [...b.cards];
    for (const k of [...b.last, ...b.picks]) if (k >= 0) b.cards[k] = t.deck[k];
  }
  return b;
}
function row(b: Board) {
  const direction = b.picks[b.lead] - 1,
    power = b.picks[1 - b.lead];
  const x = b.boat + direction * power + b.current,
    ok = x === b.gate;
  if (!ok) b.hp[0]--;
  b.log = ['左', '直', '右'][direction + 1] + '舵 · ' + power + ' 格，' + (ok ? '顺利过礁！' : '撞礁，船身受损。');
  b.boat = Math.max(0, Math.min(4, x));
  if (!b.hp[0]) b.result = 'lose';
  else if (b.round === 8) b.result = 'pass';
  else channel(b);
}
function duel(b: Board) {
  const dmg = [0, 0];
  b.picks.forEach((move, i) => {
    const other = 1 - i,
      opp = b.picks[other];
    if (move === 0) dmg[opp === 1 ? i : other] += 2;
    if (move === 2) b.qi[i] = Math.min(4, b.qi[i] + 2);
    if (move === 3) {
      b.qi[i] -= 2;
      if (opp !== 0) dmg[other] += 4;
    }
  });
  b.hp = b.hp.map((v, i) => Math.max(0, v - dmg[i]));
  b.log = b.picks.map((k, i) => b.names[i] + ' · ' + blades[k] + (dmg[i] ? ' −' + dmg[i] : '')).join('　/　');
  if (!b.hp[0] || !b.hp[1] || b.round === 12) b.result = b.hp[0] === b.hp[1] ? 'draw' : b.hp[0] > b.hp[1] ? 0 : 1;
}
export function act(t: Table, me: Seat, turn: number, n: number, now = Date.now()) {
  const b = t.board;
  // Two inputs may cross on the wire. Accept the other player's first
  // response to the same open round, but never a move from a prior one.
  const crossed =
    b.mode !== 'pairs' && b.phase === 'play' && turn === b.turn - 1 && b.picks[1 - me] >= 0 && b.picks[me] === -1;
  if (t.until <= now || (!crossed && turn !== b.turn)) return false;
  if (b.phase === 'invite') {
    if (me !== 1 || n !== -1) return false;
    b.phase = 'play';
  } else {
    if (!legal(b, me, n)) return false;
    if (b.mode === 'pairs') pairFlip(t, me, n);
    else b.picks[me] = n;
    if (b.picks.every((k) => k >= 0)) {
      if (b.mode === 'boat') row(b);
      if (b.mode === 'sword') duel(b);
      b.picks = [-1, -1];
      if (b.result !== null) b.phase = 'end';
      else {
        b.round++;
        b.lead = b.lead === 0 ? 1 : 0;
      }
    }
  }
  b.turn++;
  t.until = now + lifetime(b);
  return true;
}
