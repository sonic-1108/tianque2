import { act, deal, games, modes, reveal, type Mode, type Seat, type Board, type Table } from '../game/duo';
import type { Sim } from '../game/sim';
import { done, addTitle, earn } from '../game/play';
import type { Relay } from './relay';

const day = () => Math.floor((Date.now() + 8 * 3600000) / 86400000);
export const paidToday = (s: Sim, m: Mode) => (s.progress.done?.['duoDay_' + m] ?? -1) >= day();
export const bonus = 120;
type Packet = { id: string; turn: number; n: number };
type Delivery = { board: Board | null; remaining: number };
function settle(s: Sim, b: Board, me: Seat) {
  const d = done(s.progress);
  const won = b.result === 'pass' || b.result === me;
  if (!won && b.mode !== 'sword' && b.mode !== 'four') return '这次没有过关，再试一次吧。';
  const collect = !paidToday(s, b.mode);
  if (won) {
    d['duoWon_' + b.mode] = 1;
    addTitle(s, games[b.mode].title);
    if (['boat', 'pairs', 'sword'].every((m) => d['duoWon_' + m])) addTitle(s, '江湖知己');
    if (modes.every((m) => d['duoWon_' + m])) addTitle(s, '五绝同游');
  }
  if (collect) d['duoDay_' + b.mode] = day();
  earn(s, collect ? bonus : 0);
  return collect ? '已领今日奖励 · ' + bonus + ' 文（另计加成）' : '今日铜钱已领，可自由再战。';
}

// One table in an existing room. The host resolves moves and only sends
// public information to the invited guest. Closing a panel leaves play intact.
export class DuoRoom {
  table: Table | null = null;
  board: Board | null = null;
  until = 0;
  receipt = '';
  private show(s: Sim, b: Board | null, me: Seat) {
    const old = this.board;
    this.board = b;
    if (!b) {
      this.receipt = '';
      return;
    }
    if (old?.id !== b.id) {
      this.receipt = '';
      if (me === 1) s.toast(b.names[0] + ' 邀你玩「' + games[b.mode].name + '」 · 按 O 应邀');
    }
    if (b.phase === 'end' && (old?.id !== b.id || old.phase !== 'end')) {
      this.receipt = settle(s, b, me);
      s.toast(games[b.mode].name + ' · ' + this.receipt);
    }
  }
  clear() {
    this.table = null;
    this.board = null;
    this.until = 0;
    this.receipt = '';
  }
  sync(relay: Relay | null, gid: string) {
    const t = this.table;
    relay?.send({
      t: 'duoBoard',
      gid,
      board: t?.gid === gid ? reveal(t, 1) : null,
      remaining: Math.max(0, this.until - Date.now()),
    });
  }
  private publish(s: Sim, relay: Relay | null) {
    if (!this.table) return;
    this.until = this.table.until;
    this.show(s, reveal(this.table, 0), 0);
    this.sync(relay, this.table.gid);
  }
  invite(s: Sim, relay: Relay | null, m: Mode, gid: string, names: [string, string]) {
    if (this.table || !relay || !gid || !modes.includes(m)) return;
    this.table = deal(m, gid, names);
    this.publish(s, relay);
  }
  cancel(s: Sim, relay: Relay | null, why = '') {
    const gid = this.table?.gid;
    this.clear();
    if (gid) this.sync(relay, gid);
    if (why) s.toast(why);
  }
  receive(s: Sim, m: Delivery) {
    const b = m.board;
    if (
      b &&
      (!modes.includes(b.mode) ||
        !['invite', 'play', 'end'].includes(b.phase) ||
        typeof b.id !== 'string' ||
        !Number.isInteger(b.round) ||
        (b.lead !== 0 && b.lead !== 1) ||
        ![b.boat, b.gate, b.matches, b.current].every(Number.isInteger) ||
        !Array.isArray(b.names) ||
        b.names.length !== 2 ||
        !b.names.every((n) => typeof n === 'string') ||
        b.cards?.length !== (b.mode === 'four' ? 42 : b.mode === 'dragon' ? 9 : b.mode === 'pairs' ? 16 : 0) ||
        ![b.picks, b.hp, b.qi, b.cards, b.last].every(
          (a) => Array.isArray(a) && a.length <= 42 && a.every(Number.isInteger),
        ) ||
        ![b.picks, b.hp, b.qi].every((a) => a.length === 2) ||
        (b.mode === 'dragon' && (b.hp[0] < 0 || b.hp[0] > 3 || b.hp[1] < 0 || b.hp[1] > 15)) ||
        !Number.isInteger(b.turn) ||
        typeof b.log !== 'string' ||
        !Number.isFinite(m.remaining))
    )
      return;
    const old = this.board;
    if (b && old?.id === b.id && old.turn > b.turn) return;
    if (!b && old && old.phase !== 'end') s.toast('双人局已结束');
    this.until = Date.now() + m.remaining;
    this.show(s, b, 1);
  }
  input(s: Sim, relay: Relay | null, gid: string, m: Packet) {
    const t = this.table;
    if (!t || t.gid !== gid || t.board.id !== m.id) return;
    if (m.n === -2) {
      this.cancel(s, relay, '对方已离桌');
      return;
    }
    if (act(t, 1, m.turn, m.n)) this.publish(s, relay);
    else this.sync(relay, gid);
  }
  move(s: Sim, relay: Relay | null, gid: string, b: Board, n: number) {
    if (!relay || this.board?.id !== b.id) return;
    if (this.table) {
      if (n === -2) this.cancel(s, relay);
      else if (act(this.table, 0, b.turn, n)) this.publish(s, relay);
    } else relay.send({ t: 'duoMove', gid, id: b.id, turn: b.turn, n });
  }
  tick(s: Sim, relay: Relay | null, peers: { gid: string }[]) {
    const t = this.table;
    if (!t) return;
    if (!peers.some((p) => p.gid === t.gid)) this.cancel(s, relay, '搭档离队，双人局已结束');
    else if (Date.now() >= t.until) this.cancel(s, relay, t.board.phase === 'end' ? '' : '双人局等待超时');
  }
}
