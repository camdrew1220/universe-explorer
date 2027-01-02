// Records Voyage while it plays itself, faster than real time, and checks loudness and the song.
// Usage: node tools/voyage-sound.mjs [file.wav] [at=husk|ring|storm|moon|star, or a place of Chapter 2 or 3] [order=ring,storm,moon] [from=0] [to=600] [only=music|effects]
//   chapter=3 plays Chapter 3 (at=end from=60 to=130: the eighth note, the silence and the star). chapter=2 plays Chapter 2; order=nursery,twins,slow does too. scene=stay-ship records one of its scenes.
//   Prints how loud each kind of moment is. The file holds everything between `from` and `to` seconds.
import { writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { serve } from './serve.mjs';

const args = process.argv.slice(2);
const options = Object.fromEntries(args.filter((arg) => arg.includes('=')).map((arg) => arg.split('=')));
const file = args.find((arg) => !arg.includes('='));
const RATE = 32000;
const SECOND = ['shore', 'nursery', 'twins', 'slow', 'stay', 'center'];
const THIRD = ['crossing', 'first', 'silent', 'end', 'after', 'seed', 'last-petal', 'first-ship', 'hollow'];
const chapter = options.chapter === '3' || THIRD.includes(options.at) || THIRD.includes(options.scene) ? 3 : options.chapter === '2' || SECOND.some((id) => [options.at, ...(options.order ?? '').split(','), options.scene?.split('-')[0]].includes(id)) ? 2 : 1;
const { chromium } = createRequire(import.meta.url)('playwright');
const server = await serve(0);
const browser = await chromium.launch();
const page = await browser.newPage();
const problems = [];
page.on('pageerror', (error) => problems.push(String(error)));
page.on('console', (message) => { if (['error', 'warning'].includes(message.type())) problems.push(message.text()); });
// Only the modules are needed, not the game on the page.
await page.goto(`${server.url}src/voyage/story.js`);
const base = new URL('.', server.url).href;
const report = await page.evaluate(async ({ base, rate, at, order, from, to, only, chapter, scene }) => {
  const load = (path) => import(`${base}src/${path}`);
  const [{ createMixer }, { createPlayer }, { makeSamples }, { createGame }, { createAutoplay }, { DEFAULT_SETTINGS }] = await Promise.all(
    ['audio/mixer.js', 'voyage/sound/index.js', 'voyage/sound/samples.js', 'voyage/rules/game.js', 'voyage/autoplay.js', 'engine/settings.js'].map(load));
  const two = chapter === 2 ? Object.assign({}, ...await Promise.all(['game', 'map', 'course', 'tales', 'music'].map((name) => load(`voyage/two/${name}.js`)))) : chapter === 3 ? Object.assign({ pouredAt: () => 0, glowAt: () => 0, FACES: {} }, ...await Promise.all(['game', 'map', 'player', 'tales', 'music'].map((name) => load(`voyage/three/${name}.js`)))) : null;
  const setUp = () => {
    const game = (two?.createGame ?? createGame)({ start: at });
    return { game, bot: chapter === 3 ? two.createPlayer(game) : createAutoplay(game, { course: two?.COURSE, order: order?.split(',') }) };
  };
  if (scene) { // straight to its remembering
    const { createReplay } = await load('voyage/replay.js');
    const { game } = setUp();
    const replay = createReplay([[scene]], { two, game });
    const seconds = (two?.TALES[scene] ?? (await load('voyage/rules/echoes.js')).ECHOES[scene]).seconds + 3;
    return record(seconds, (step) => {
      const { state, happened } = replay.done ? { state: game.state, happened: [] } : replay.step(step);
      return { state, happened, ready: () => false };
    });
  }
  const STEP = 1 / 30;
  // Once without sound, to know how long it takes.
  let { game, bot } = setUp();
  const over = () => (chapter === 3 ? game.isFinished() : game.isOver());
  while (!over() && game.state.time < to) { game.step(STEP, bot()); game.events.length = 0; }
  const seconds = Math.min(to, game.state.time + 14);
  ({ game, bot } = setUp());
  while (game.state.time < from) { game.step(STEP, bot()); game.events.length = 0; }

  return record(seconds - from, (_, time) => {
    while (game.state.time < from + time && !over()) game.step(STEP, bot());
    return { state: game.state, happened: game.events.splice(0), ready: game.isReady };
  });

  async function record(seconds, next) {
    const context = new OfflineAudioContext(2, Math.ceil(rate * seconds), rate);
    const mixer = createMixer(context);
    const volumes = { ...DEFAULT_SETTINGS };
    if (only === 'music') volumes.effectsVolume = 0;
    if (only === 'effects') volumes.musicVolume = 0;
    mixer.setVolumes(volumes);
    const player = createPlayer(context, mixer, makeSamples(), two?.MUSIC);
    const moods = [];
    const events = [];
    const step = (time) => {
      const { state, happened, ready } = next(1 / 30, time);
      for (const { type, id, kind, cue, phase, part, on } of happened) if (!['lesson', 'learned', 'save'].includes(type)) events.push([time, [type, id ?? kind ?? part ?? phase ?? '', cue ?? on ?? ''].join(' ')]);
      player.update({ state, happened, ready });
      if (moods.at(-1)?.[1] !== player.mood) moods.push([time, player.mood]);
    };
    step(0);
    for (let i = 1; i / 30 < seconds; i++) context.suspend(i / 30).then(() => { step(i / 30); context.resume(); });
    const buffer = await context.startRendering();
    const [left, right] = [buffer.getChannelData(0), buffer.getChannelData(1)];
    globalThis.recorded = [left, right];
    const decibels = (value) => 20 * Math.log10(Math.max(value, 1e-9));
    const every = [];
    let peak = 0;
    for (let i = 0; i < left.length; i += rate) {
      let sum = 0;
      let most = 0;
      const end = Math.min(left.length, i + rate);
      for (let k = i; k < end; k++) { sum += (left[k] ** 2 + right[k] ** 2) / 2; most = Math.max(most, Math.abs(left[k]), Math.abs(right[k])); }
      every.push([decibels(Math.sqrt(sum / (end - i))), decibels(most)]);
      peak = Math.max(peak, most);
    }
    return { every, moods, events, peak: decibels(peak), seconds };
  }
}, { base, rate: RATE, at: options.at ?? null, order: options.order, from: Number(options.from ?? 0), to: Number(options.to ?? 3600), only: options.only, chapter, scene: options.scene ?? null });

if (file) {
  const size = await page.evaluate(() => recorded[0].length);
  const parts = [];
  for (let from = 0; from < size; from += 1 << 20) {
    const text = await page.evaluate(([from, to]) => {
      const [left, right] = recorded.map((channel) => channel.subarray(from, to));
      const samples = new Int16Array(left.length * 2);
      for (let i = 0; i < left.length; i++) { samples[2 * i] = left[i] * 32767; samples[2 * i + 1] = right[i] * 32767; }
      const bytes = new Uint8Array(samples.buffer);
      let made = '';
      for (let i = 0; i < bytes.length; i += 32768) made += String.fromCharCode(...bytes.subarray(i, i + 32768));
      return btoa(made);
    }, [from, Math.min(size, from + (1 << 20))]);
    parts.push(Buffer.from(text, 'base64'));
  }
  const data = Buffer.concat(parts);
  const header = Buffer.alloc(44);
  header.write('RIFF', 0); header.writeUInt32LE(36 + data.length, 4); header.write('WAVEfmt ', 8);
  header.writeUInt32LE(16, 16); header.writeUInt16LE(1, 20); header.writeUInt16LE(2, 22);
  header.writeUInt32LE(RATE, 24); header.writeUInt32LE(RATE * 4, 28); header.writeUInt16LE(4, 32);
  header.writeUInt16LE(16, 34); header.write('data', 36); header.writeUInt32LE(data.length, 40);
  writeFileSync(file, Buffer.concat([header, data]));
  if (options.log) writeFileSync(options.log, JSON.stringify(report));
}
await browser.close();
server.close();

const kinds = new Map();
report.every.forEach(([average, peak], second) => {
  const mood = report.moods.findLast(([at]) => at <= second + 0.5)?.[1] ?? '';
  if (!kinds.has(mood)) kinds.set(mood, { sum: 0, count: 0, peak: -200, low: 0 });
  const one = kinds.get(mood);
  one.sum += 10 ** (average / 10);
  one.count += 1;
  one.peak = Math.max(one.peak, peak);
  one.low = Math.min(one.low, average);
});
for (const [mood, { sum, count, peak, low }] of kinds) console.log(`${mood.padEnd(8)} ${String(count).padStart(4)} s  average ${(10 * Math.log10(sum / count)).toFixed(1)} dB, quietest second ${low.toFixed(0)}, peak ${peak.toFixed(1)}`);
const ok = !problems.length && report.peak < -0.1 && report.peak > -20;
if (problems.length) console.log([...new Set(problems)].slice(0, 5).join('\n'));
console.log(`${ok ? 'PASS' : 'FAIL'} ${report.seconds.toFixed(0)} seconds, peak ${report.peak.toFixed(1)} dB`);
process.exitCode = ok ? 0 : 1;
