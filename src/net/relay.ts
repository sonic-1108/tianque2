// The server (relay/: 联机 rooms, and the hub: accounts, cloud saves, the big 江湖): tianque2's own Cloudflare worker,
// deployed from sonic-1108/tianque-assets (its `t2 relay` workflow, where the Cloudflare secrets are). VITE_T2_RELAY
// overrides it at build time; ?relay=ws://... in the address at run time (a local `wrangler dev` for tests).
export interface Relay {
  send(m: unknown): void;
  close(): void;
}
const fromUrl = typeof location !== 'undefined' ? new URLSearchParams(location.search).get('relay') : null;
export const RELAY_URL: string = fromUrl || (import.meta as any).env?.VITE_T2_RELAY || 'wss://tianque2-relay.msjzxy2022.workers.dev';

export function openRelay(room: string, side: 'h' | 'g', onMsg: (m: any) => void, onState: (s: string) => void): Relay {
  let ws: WebSocket | null = null;
  let closed = false;
  let tries = 0;
  const queue: string[] = [];
  const open = () => {
    let done = false;
    // once per try, whether it ends in an error, a close, or hangs half open (a failed connect may only say error)
    const again = () => {
      if (closed || done) return;
      done = true;
      try {
        ws?.close();
      } catch {
        /* gone */
      }
      // the network blinked: try again, and keep trying (it used to give up after five tries and the room went quiet
      // for good while both sides still thought they were in it)
      tries++;
      // (in mainland China the server, on Cloudflare's workers.dev, is often unreachable without a VPN: say so plainly)
      onState(tries > 6 ? `连不上联机服务器，还在重试（${tries}）……在国内多半要开 VPN，两边都要开` : `连接断了，重连中（${tries}）……`);
      setTimeout(open, Math.min(5000, 800 * tries));
    };
    try {
      ws = new WebSocket(`${RELAY_URL}/r/${room}?side=${side}`);
    } catch {
      onState('连不上联机服务器');
      setTimeout(again, 2000);
      return;
    }
    const sock = ws;
    setTimeout(() => sock.readyState === 0 && again(), 8000);
    ws.onopen = () => {
      tries = 0;
      onState('open');
      // (what piled up while away is stale: positions, snapshots; only the newest few go)
      for (const q of queue.splice(0).slice(-4)) ws!.send(q);
    };
    ws.onmessage = (e) => {
      try {
        onMsg(JSON.parse(typeof e.data === 'string' ? e.data : ''));
      } catch {
        /* not ours */
      }
    };
    ws.onclose = () => again();
    ws.onerror = () => again();
  };
  open();
  return {
    send(m) {
      const s = JSON.stringify(m);
      if (ws && ws.readyState === 1) ws.send(s);
      else if (queue.length < 20) queue.push(s);
    },
    close() {
      closed = true;
      try {
        ws?.close();
      } catch {
        /* gone */
      }
    },
  };
}
