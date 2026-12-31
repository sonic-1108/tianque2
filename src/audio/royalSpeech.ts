// The player has already unlocked the game audio context by pressing F.
// One source at a time, including during rapid clicks or a slow first download.
const names = ['sun', 'bull', 'six'];
export const royalCues = [
  ['嘿！你也来俺这水帘洞耍耍？', '别眨眼，俺老孙的棍子可快得很！', '来，考考你的眼力！', '猜中了！'],
  [
    '哈哈，来得正好！陪俺走一段？',
    '你看，俺这对角，又挂上桃花了。',
    '俺有一问，敢不敢接？',
    '好眼力！这份礼，收下吧。',
  ],
  ['你来了。山脚下，我就听见了。', '风在说话，你听得懂吗？', '听仔细了，我只问一遍。', '不错。这回，算你赢。'],
];
let bus: GainNode | undefined;
export function attachSpeech(master: GainNode) {
  bus = master;
}
const cache = new Map<string, AudioBuffer>();
let current: { king: number; meter: AnalyserNode; stop: () => void } | undefined;
const samples = new Float32Array(512);
export function vocalLevel(king: number) {
  if (!current || king !== current.king) return 0;
  current.meter.getFloatTimeDomainData(samples);
  let sum = 0;
  for (const v of samples) sum += v * v;
  return Math.min(1, Math.sqrt(sum / samples.length) * 6);
}
export function voicesOn() {
  try {
    return localStorage.getItem('tq2_speech') !== 'off';
  } catch {
    return true;
  }
}
export function saveSpeech(on: boolean) {
  try {
    localStorage.setItem('tq2_speech', on ? 'on' : 'off');
  } catch {}
}
export function speakRoyal(king: number, cue: number, caption: (s: string) => void) {
  current?.stop();
  const output = bus;
  if (!output || !royalCues[king]?.[cue]) return;
  const ctx = output.context,
    source = ctx.createBufferSource(),
    meter = ctx.createAnalyser();
  meter.fftSize = samples.length;
  const controller = new AbortController();
  const url = (import.meta.env?.BASE_URL ?? '/') + 'voices/' + names[king] + '-' + cue + '.mp3';
  let playing = false;
  function stop() {
    if (current?.meter !== meter) return;
    current = undefined;
    controller.abort();
    source.onended = null;
    if (playing) source.stop();
    source.disconnect();
    meter.disconnect();
    caption('');
  }
  current = { king, meter, stop };
  async function play() {
    let buf = cache.get(url);
    if (!buf) {
      const response = await fetch(url, { signal: controller.signal });
      if (!response.ok) throw new Error('Voice unavailable');
      buf = await ctx.decodeAudioData(await response.arrayBuffer());
      cache.set(url, buf);
    }
    if (controller.signal.aborted) return;
    source.buffer = buf;
    source.connect(meter);
    meter.connect(output!);
    source.onended = stop;
    source.start();
    playing = true;
    caption(royalCues[king][cue]);
  }
  void play().catch(stop);
  return stop;
}
