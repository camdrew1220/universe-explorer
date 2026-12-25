// Turns frame times into the numbers and text that ?bench shows. Pure, so Node can test it.

const one = (x) => x.toFixed(1);

/** @param frames milliseconds between frames */
export function summarize(frames) {
  if (!frames.length) return { fps: 0, median: 0, slow: 0, worst: 0, late: 0 };
  const sorted = [...frames].sort((a, b) => a - b);
  const at = (share) => sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * share))];
  const total = frames.reduce((sum, ms) => sum + ms, 0);
  return {
    fps: (1000 * frames.length) / total,
    median: at(0.5),
    slow: at(0.95), // 19 of 20 frames are at least this quick
    worst: sorted.at(-1),
    late: frames.filter((ms) => ms > 50).length,
  };
}

/** What happened just before a slow frame, from counts taken before and after it. */
export function causesOf(before, after) {
  const causes = [];
  if (after.pixels !== before.pixels) causes.push('new resolution');
  if (after.programs > before.programs) causes.push(`${after.programs - before.programs} new shaders`);
  if (after.textures > before.textures) causes.push(`${after.textures - before.textures} new textures`);
  const pictures = before.work.filter((name) => name.startsWith('picture'));
  if (pictures.length) causes.push(`${pictures.length} pictures arriving`);
  causes.push(...before.work.filter((name) => !pictures.includes(name)));
  return causes.length ? [...new Set(causes)].join(', ') : 'nothing known';
}

const since = (sharpening, key) => {
  if (!sharpening) return '-';
  return sharpening[key] === null ? `over ${sharpening.gaveUp} s` : `${one(sharpening[key])} s`;
};

/** Were the living ship's roots drawn wherever its hull was? `roots` counts from src/ship/tree/watch.js. */
function aboutRoots(places) {
  const reports = places.map(({ roots }) => roots).filter(Boolean);
  if (!reports.length) return "The ship's roots were not checked.";
  const lost = Math.max(...reports.map((report) => report.lost));
  if (lost) return `The ship's roots were missing in ${lost} checks, first at ${places.find(({ roots }) => roots?.lost).name}, and ${reports.at(-1).seen ? 'came back' : 'did not come back'}.`;
  return reports.at(-1).seen ? "The ship's roots were drawn everywhere." : "The ship's roots were never seen.";
}

const pad = (cells, widths) => cells.map((cell, i) => (i ? String(cell).padStart(widths[i]) : String(cell).padEnd(widths[i]))).join('  ').trimEnd();

/** The text to copy. */
export function writeReport({ date, browser, card, quality, drawn, window: page, limits, places, stalls, textures }) {
  const head = ['Place', 'turning fps', 'ms', 'slow ms', 'still fps', 'ms', 'sharp after', 'finished after', 'ready after', 'code ms', 'drawn at', 'rays'];
  const rows = places.map(({ name, turning, still, sharpening, readySeconds, codeMs, size, rays }) => [
    name, one(turning.fps), one(turning.median), one(turning.slow), still ? one(still.fps) : '-', still ? one(still.median) : '-',
    ...['sharp', 'finished'].map((key) => since(sharpening, key)), readySeconds === null ? '-' : `${one(readySeconds)} s`, one(codeMs), size, rays || '-',
  ]);
  const widths = head.map((title, i) => Math.max(title.length, ...rows.map((row) => String(row[i]).length)));
  return [
    `Universe Explorer speed test, ${date}`,
    `${browser}; ${card}`,
    `Quality: ${quality}. Drawn at ${drawn}, window ${page}. ${limits}`,
    '',
    pad(head, widths),
    ...rows.map((row) => pad(row, widths)),
    '',
    stalls.length ? 'Longest single frames, and what was going on:' : 'No frame took longer than 50 ms.',
    ...stalls.map(({ ms, where, cause }) => `  ${Math.round(ms)} ms  ${where}: ${cause}`),
    '',
    `Pictures held by the graphics card: ${textures.start} at the start, ${textures.most} at most, ${textures.end} back at Earth.`,
    aboutRoots(places),
    '',
    '"slow ms": 19 of 20 frames were quicker. "still fps": after the clouds were finished.',
    '"sharp after": how long clouds took to look sharp once the view was let go, and "finished after": until they stopped working.',
    '"code ms": the app\'s own work in each frame, without the graphics card. "rays": lines of sight followed in each frame.',
  ].join('\n');
}
