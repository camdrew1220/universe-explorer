// Renders the music and ship sounds faster than real time and checks loudness.
// Usage: node tools/sound.mjs [file.wav]   (the file holds the title, the flight music and the cues)
import { writeFileSync } from 'node:fs';
import { openApp } from './browser.mjs';

const RATE = 48000;
const { page, problems, close } = await openApp('paused');
const rendered = await page.evaluate(async ({ rate, wantWav }) => {
  const { createMixer } = await import('./src/audio/mixer.js');
  const { createMusic } = await import('./src/audio/music.js');
  const { createShipSound } = await import('./src/audio/ship.js');
  const { createTitleConductor } = await import('./src/audio/title.js');
  const { createTitleClock } = await import('./src/title/timeline.js');
  const { MOODS } = await import('./src/audio/score.js');
  const { cathedralMoment } = await import('./src/audio/region.js');
  const { createTitleMusic } = await import('./src/audio/title-music.js');
  const volumes = explorer.settings.all();

  /** @param inside plays the Cathedral's music, flying from its edge to its middle */
  async function render(seconds, volumesUsed, perStep, inside = false) {
    const context = new OfflineAudioContext(2, rate * seconds, rate);
    const mixer = createMixer(context);
    mixer.setVolumes(volumesUsed);
    const music = createMusic(context, mixer.music);
    const ship = createShipSound(context, mixer.effects);
    const cathedral = inside && createTitleMusic(context, mixer.music);
    const step = (time) => (inside ? cathedral.follow(cathedralMoment(time, time / seconds), 1.6) : perStep({ time, music, ship }));
    step(0);
    for (let time = 0.5; time < seconds; time += 0.5) {
      context.suspend(time).then(() => { step(time); context.resume(); });
    }
    const buffer = await context.startRendering();
    return [buffer.getChannelData(0), buffer.getChannelData(1)];
  }
  /** The title from black, Begin at 50 seconds, and the flight music it settles into. */
  async function renderTitle(volumesUsed) {
    const seconds = 64;
    const context = new OfflineAudioContext(2, rate * seconds, rate);
    const mixer = createMixer(context);
    mixer.setVolumes(volumesUsed);
    const clock = createTitleClock('intro');
    const conductor = createTitleConductor({ title: clock.state });
    let music = null;
    const step = (time) => {
      if (time >= 50) clock.begin();
      if (time > 0) clock.update(0.1, () => true, true);
      const settling = conductor.update({ context, mixer });
      if (!settling && clock.state.phase !== 'off') return;
      music ??= createMusic(context, mixer.music, { firstMove: 0 });
      music.update(MOODS.earth);
    };
    step(0);
    for (let i = 1; i < seconds * 10; i++) context.suspend(i / 10).then(() => { step(i / 10); context.resume(); });
    const buffer = await context.startRendering();
    return [buffer.getChannelData(0), buffer.getChannelData(1)];
  }
  const cut = (channels, from, to) => channels.map((channel) => channel.subarray(from * rate, to * rate));
  const measure = ([left, right], from = 0) => {
    let peak = 0;
    let sum = 0;
    const start = from * rate;
    for (let i = start; i < left.length; i++) {
      peak = Math.max(peak, Math.abs(left[i]), Math.abs(right[i]));
      sum += (left[i] ** 2 + right[i] ** 2) / 2;
    }
    const decibels = (value) => 20 * Math.log10(Math.max(value, 1e-9));
    return { peak: decibels(peak), average: decibels(Math.sqrt(sum / (left.length - start))) };
  };

  /** How much of the time there is next to nothing to hear, 0 to 1. */
  const quietShare = ([left]) => {
    let quiet = 0;
    const seconds = left.length / rate;
    for (let at = 0; at < seconds; at++) if (measure([left.subarray(at * rate, (at + 1) * rate), left.subarray(at * rate, (at + 1) * rate)]).average < -58) quiet++;
    return quiet / seconds;
  };

  const cues = ['speed', 'target', 'departed', 'camera', 'arrived', 'canceled', 'blocked', 'jumped'];
  const report = {};
  const titles = [renderTitle(volumes), renderTitle({ masterVolume: 1, musicVolume: 1, effectsVolume: 1, muted: false })]; // these run beside the rest
  const music = await render(60, volumes, (s) => s.music.update(MOODS.earth));
  report.music = measure(music, 10);
  report.deep = measure(await render(40, volumes, (s) => s.music.update(MOODS.deep)), 10);
  report.idle = measure(await render(12, volumes, (s) => s.ship.setEngine(0, false)), 4);
  report.engine = measure(await render(12, volumes, (s) => s.ship.setEngine(3e5, false)), 4);
  const play = (s) => { if (s.time % 3 === 1 && cues[(s.time - 1) / 3]) s.ship.cue(cues[(s.time - 1) / 3]); };
  const effects = await render(26, volumes, play);
  report.cues = measure(effects);
  report.muted = measure(await render(6, { ...volumes, muted: true }, (s) => { s.music.update(MOODS.earth); s.ship.setEngine(3e8, true); }), 1);
  report.loudest = measure(await render(26, { masterVolume: 1, musicVolume: 1, effectsVolume: 1, muted: false },
    (s) => { s.music.update(MOODS.sun); s.ship.setEngine(3e8, true); play(s); }));

  // Among the stars: each mood by itself, a change halfway, and the Cathedral from arrival to its middle.
  const among = ['between', 'nebula', 'center', 'imagined', 'galaxy', 'cluster', 'wreck', 'tempest', 'duel', 'hearth', 'drifter', 'void', 'edge'];
  const moods = await Promise.all(among.map((name) => render(MOODS[name].sparse ? 90 : 34, volumes, (s) => s.music.update(MOODS[name]))));
  among.forEach((name, i) => { report[name] = measure(moods[i], 10); });
  report.silence = { share: 100 * quietShare(moods[among.indexOf('edge')]) };
  report.change = measure(cut(await render(24, volumes, (s) => s.music.update(s.time < 12 ? MOODS.between : MOODS.nebula)), 13, 24));
  report.loudNebula = measure(await render(34, { masterVolume: 1, musicVolume: 1, effectsVolume: 1, muted: false }, (s) => s.music.update(MOODS.nebula)));
  const region = await render(60, volumes, null, true);
  report.inCathedral = measure(region, 25);

  const [title, loudTitle] = await Promise.all(titles);
  report.blossom = measure(cut(title, 1, 5));
  report.cathedral = measure(cut(title, 32, 40));
  report.web = measure(cut(title, 20.5, 22.5));
  report.staying = measure(cut(title, 45, 50));
  report.begin = measure(cut(title, 52, 55));
  report.settled = measure(cut(title, 59, 64));
  report.loudTitle = measure(loudTitle);

  let wav = '';
  if (wantWav) {
    const samples = new Int16Array([title, music, effects, ...moods, region].reduce((sum, [left]) => sum + left.length, 0) * 2);
    [title, music, effects, ...moods, region].reduce((at, [left, right]) => {
      for (let i = 0; i < left.length; i++) { samples[at++] = left[i] * 32767; samples[at++] = right[i] * 32767; }
      return at;
    }, 0);
    const bytes = new Uint8Array(samples.buffer);
    for (let i = 0; i < bytes.length; i += 32768) wav += String.fromCharCode(...bytes.subarray(i, i + 32768));
    wav = btoa(wav);
  }
  return { report, wav };
}, { rate: RATE, wantWav: Boolean(process.argv[2]) });
await close();

if (process.argv[2]) {
  const data = Buffer.from(rendered.wav, 'base64');
  const header = Buffer.alloc(44);
  header.write('RIFF', 0); header.writeUInt32LE(36 + data.length, 4); header.write('WAVEfmt ', 8);
  header.writeUInt32LE(16, 16); header.writeUInt16LE(1, 20); header.writeUInt16LE(2, 22);
  header.writeUInt32LE(RATE, 24); header.writeUInt32LE(RATE * 4, 28); header.writeUInt16LE(4, 32);
  header.writeUInt16LE(16, 34); header.write('data', 36); header.writeUInt32LE(data.length, 40);
  writeFileSync(process.argv[2], Buffer.concat([header, data]));
}

// Decibels below full scale: quiet by default, silent when muted, never clipping.
const limits = {
  music: { average: [-40, -22] }, deep: { average: [-42, -22] }, idle: { average: [-60, -30] },
  engine: { average: [-46, -24] }, cues: { peak: [-30, -6] }, muted: { peak: [-200, -80] }, loudest: { peak: [-20, -0.1] },
  blossom: { average: [-56, -38] }, cathedral: { average: [-28, -18] }, web: { average: [-46, -26] }, staying: { average: [-32, -19] }, begin: { average: [-26, -14] },
  settled: { average: [-40, -26] }, between: { average: [-44, -24] }, nebula: { average: [-42, -22] }, center: { average: [-42, -22] },
  imagined: { average: [-42, -22] }, galaxy: { average: [-42, -22] }, cluster: { average: [-42, -22] }, wreck: { average: [-42, -22] },
  tempest: { average: [-40, -20] }, duel: { average: [-40, -20] }, hearth: { average: [-42, -22] }, drifter: { average: [-44, -24] },
  void: { average: [-52, -30] }, edge: { average: [-56, -34] }, silence: { share: [20, 80] },
  change: { average: [-46, -22] }, loudNebula: { peak: [-20, -0.1] }, inCathedral: { average: [-34, -21] }, loudTitle: { peak: [-20, -0.1] },
};
let failed = problems.length > 0;
if (failed) console.error(problems.join('\n'));
for (const [name, values] of Object.entries(rendered.report)) {
  const ok = Object.entries(limits[name]).every(([key, [low, high]]) => values[key] >= low && values[key] <= high);
  failed ||= !ok;
  const found = 'share' in values ? `${values.share.toFixed(0)}% of the time at the edge` : `average ${values.average.toFixed(1)} dB, peak ${values.peak.toFixed(1)} dB`;
  console.log(`${ok ? 'PASS' : 'FAIL'} ${name.padEnd(11)} ${found}`);
}
process.exitCode = failed ? 1 : 0;
