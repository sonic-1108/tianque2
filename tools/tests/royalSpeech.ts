import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { attachSpeech, royalCues, speakRoyal, vocalLevel } from '../../src/audio/royalSpeech';
let started = 0,
  stopped = 0;
const ctx = {
  createBufferSource: () => ({
    connect() {},
    disconnect() {},
    start() {
      started++;
    },
    stop() {
      stopped++;
    },
  }),
  createAnalyser: () => ({
    connect() {},
    disconnect() {},
    getFloatTimeDomainData(a: Float32Array) {
      a.fill(0.1);
    },
  }),
  decodeAudioData: async (b: ArrayBuffer) => {
    assert.ok(b.byteLength > 6000);
    return b;
  },
};
const flush = () => new Promise((resolve) => setImmediate(resolve));
const previous = globalThis.fetch;
let caption = '';
const set = (s: string) => {
  caption = s;
};
assert.equal(speakRoyal(0, 0, set), undefined);
attachSpeech({ context: ctx } as unknown as GainNode);
try {
  globalThis.fetch = async (url) => new Response(readFileSync('public' + url));
  speakRoyal(0, 0, set);
  speakRoyal(1, 0, set);
  await flush();
  assert.equal(started, 1);
  assert.equal(caption, royalCues[1][0]);
  for (const i of [0, 1, 2])
    for (const j of [0, 1, 2, 3]) {
      const stop = speakRoyal(i, j, set)!;
      await flush();
      assert.equal(caption, royalCues[i][j]);
      assert.ok(vocalLevel(i) > 0.45 && !vocalLevel((i + 1) % 3));
      stop();
      assert.equal(caption, '');
      assert.equal(vocalLevel(i), 0);
    }
  assert.equal(started, 13);
  assert.equal(stopped, 13);
  console.log('OK: all twelve voice paths, interruptions, captions and speech meters');
} finally {
  globalThis.fetch = previous;
}
