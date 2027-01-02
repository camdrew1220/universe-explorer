// The only text in the game: lines of the poem, one at a time, a few words that teach a key,
// a small sign while the ship rests, what each part does while one is chosen or grows, the name of
// an area on coming in, and the words at the end of the chapter.

import { AREAS, LESSONS, LINES, NAMES, NOTHING_TO_GROW, PARTS_DO, PRESSING, RESTING, TITLE, VOICES } from './story.js';
import { lightOfName } from './page.js';
import { TUNING as T } from './tuning.js';

// Seconds: a word takes `word` to come up and starts `each` after the one before it, as if somebody
// spoke it. Then the whole line stays, and goes the way it came.
const LINE_SECONDS = { word: 1.7, each: 0.24, breath: 0.7, hold: 4.6, leave: 1.9, leaveEach: 0.1 };

/** @param over the words at the end of the chapter */
export function createWords(root, { over: ending }) {
  const poem = document.createElement('p');
  poem.className = 'poem';
  poem.setAttribute('role', 'status');
  const lesson = document.createElement('p');
  lesson.className = 'lesson';
  lesson.setAttribute('role', 'status');
  const mouse = document.createElement('i');
  mouse.className = 'mouse';
  const resting = document.createElement('p');
  resting.className = 'resting';
  const [filling, full, key, on] = RESTING;
  const restingIs = document.createElement('span');
  const leave = document.createElement('kbd');
  leave.textContent = key;
  const nothing = document.createElement('small');
  resting.append(restingIs, leave, on, nothing);
  const tell = (part, name, what) => {
    const title = document.createElement('b');
    title.textContent = name;
    part.replaceChildren(title, ` ${what}`);
  };
  const parts = Object.fromEntries(Object.entries(PARTS_DO).map(([id, [name, more]]) => {
    const shown = document.createElement('p');
    shown.className = 'part';
    tell(shown, name, more);
    return [id, { shown, share: 0 }];
  }));
  // What there is to do here before a scene: one mark for each, bright once it is done.
  const tally = document.createElement('p');
  tally.className = 'tally';
  let counted = 0; // how clearly it shows
  let told = '';
  const grew = document.createElement('p');
  grew.className = 'lesson grew';
  grew.setAttribute('role', 'status');
  let grown = 0; // how clearly it shows
  let telling = null;
  const area = document.createElement('p');
  area.className = 'area';
  area.setAttribute('role', 'status');
  let entered = null; // the area whose name waits to be shown
  let named = null; // { id, age }
  let hushed = 0; // the name steps back when a scene begins
  const card = document.createElement('p');
  card.className = 'area over';
  card.setAttribute('role', 'status');
  // The name of a ship, small under it, and at the end of its scene its own words. Two are never on top of each other.
  const tags = Object.fromEntries(Object.entries(NAMES).map(([id, name]) => {
    const tag = document.createElement('p');
    tag.className = 'ship-name';
    tag.style.setProperty('--light', lightOfName(id));
    const says = document.createElement('q');
    says.textContent = VOICES[id] ?? '';
    tag.append(name, says);
    tag.setAttribute('role', 'status');
    return [id, { tag, says }];
  }));
  function showNames(names) {
    const last = [];
    for (const [id, { tag, says }] of Object.entries(tags)) {
      const now = names.find((one) => one.id === id);
      tag.style.opacity = now ? now.share.toFixed(3) : 0;
      if (now) tag.style.setProperty('--shown', now.share.toFixed(3));
      says.style.display = now?.voice === null ? 'none' : ''; // its room is kept from the start, so that nothing jumps
      if (!now) continue;
      const text = VOICES[now.words ?? id] ?? '';
      if (says.textContent !== text) says.textContent = text;
      says.style.opacity = (now.voice ?? 0).toFixed(3);
      const wide = tag.offsetWidth / 2 + 16;
      const x = Math.min(innerWidth - wide, Math.max(wide, now.x));
      let y = Math.max(40, now.y);
      for (const other of last) if (Math.abs(other.x - x) < wide + other.wide && y - other.y < other.high && other.y - y < tag.offsetHeight + 4) y = other.y + other.high;
      last.push({ x, y, wide, high: tag.offsetHeight + 4 });
      tag.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translate(-50%, 0)`;
    }
  }
  const tells = document.createElement('p');
  tells.className = 'tells';
  tells.setAttribute('role', 'status');
  root.append(...Object.values(tags).map(({ tag }) => tag), area, tally, card, tells, poem, lesson, resting, ...Object.values(parts).map(({ shown }) => shown), grew, mouse);
  // At the very end: a plain sign for one key, and then the title and the credit.
  const sign = document.createElement('p');
  sign.className = 'sign';
  const signed = document.createElement('kbd');
  sign.append(signed);
  const title = document.createElement('p');
  title.className = 'finale';
  title.textContent = TITLE.name;
  const credits = document.createElement('p');
  credits.className = 'finale credits';
  credits.append(...TITLE.credits.map((text) => { const row = document.createElement('span'); row.textContent = text; return row; }));
  for (const one of [sign, title, credits]) one.setAttribute('role', 'status');
  root.append(sign, title, credits);
  let pressing = 0;
  let rested = 0; // how clearly the sign shows
  const lines = []; // waiting
  let line = null; // { id, age, seconds }
  const lessons = [];
  let teaching = null; // { id, age, done }

  const ease = (x) => { const t = Math.min(1, Math.max(0, x)); return t * t * (3 - 2 * t); };
  return {
    line(id) { lines.push(id); },
    /** @param key a key to show alone, small and plain, or null @param shown the title and the credit, each 0 to 1 */
    ending(dt, key, shown) {
      if (key) signed.textContent = key;
      pressing = Math.min(1, Math.max(0, pressing + (key ? dt / 1.6 : -dt / 0.6)));
      sign.style.opacity = (0.72 * ease(pressing)).toFixed(3);
      title.style.opacity = shown.title.toFixed(3);
      credits.style.opacity = shown.credits.toFixed(3);
    },
    lesson(id) {
      if (!PRESSING.includes(id)) { lessons.push(id); return; }
      const after = lessons.findLastIndex((one) => PRESSING.includes(one)) + 1;
      lessons.splice(after, 0, id);
      if (!teaching || teaching.done !== null || PRESSING.includes(teaching.id)) return;
      lessons.splice(after + 1, 0, teaching.id);
      teaching.done = 0;
    },
    entered(id) { entered = id; },
    /** The names of ships that show now, `[{ id, x, y, share, voice }]`, once the picture is drawn. */
    names: showNames,
    /** A few plain words within a scene, `{ words, share }`, or null. */
    tells(now) {
      if (now && tells.textContent !== now.words) { const line = document.createElement('span'); line.textContent = now.words; tells.replaceChildren(line); }
      tells.style.opacity = (now?.share ?? 0).toFixed(3);
    },
    learned(id) {
      if (teaching?.id === id) teaching.done ??= 0;
      if (lessons.includes(id)) lessons.splice(lessons.indexOf(id), 1);
    },
    /**
     * @param quiet nothing should be shown now @param rest null, 'filling' or 'full' @param why nothing can grow here, 'grown', 'used' or null
     * @param area where I am now, null between the places @param busy a scene is on, so no name may show
     * @param tally how much of what there is to do here is done, `{ done, of }`, or null
     * @param over seconds since the picture began to go dark at the end of the chapter, or null
     * @param choices the parts on offer, `[{ part, x, y, side, chosen }]` @param growing the part that grows now, `{ part, first }`
     */
    update(dt, { mouse: at = null, quiet = false, rest = null, why = null, choices = [], growing = null, area: here = null, busy = false, over = null, telling: watched = false, tally: marks = null }) {
      if (entered && entered !== here) entered = null; // gone again before it could be shown
      if (entered && !busy && !quiet) { named = { id: entered, age: 0 }; entered = null; area.textContent = AREAS[named.id]; }
      if (named) {
        const { wait, comes, holds, goes } = T.area;
        named.age += dt;
        hushed = Math.min(1, Math.max(0, hushed + (busy || quiet ? dt / 0.5 : -dt / 0.5)));
        const left = named.age - wait - comes - holds;
        area.style.opacity = (ease((named.age - wait) / comes) * (1 - ease(left / goes)) * (1 - hushed)).toFixed(3);
        if (left > goes) { named = null; area.textContent = ''; }
      }
      if (over !== null) {
        const { fade, wait, card: stays, leaves } = T.finale;
        if (over > fade && !card.textContent) card.textContent = ending;
        card.style.opacity = (ease((over - fade - wait) / 1.8) * (1 - ease((over - fade - wait - stays) / leaves))).toFixed(3);
      }
      const now = marks && `${marks.done} ${marks.of}`;
      if (now && now !== told) {
        const more = told.endsWith(` ${marks.of}`) && marks.done > Number(told.split(' ')[0]);
        told = now;
        tally.replaceChildren(...Array.from({ length: marks.of }, (_, i) => { const mark = document.createElement('i'); mark.classList.toggle('is-done', i < marks.done); mark.classList.toggle('is-new', more && i === marks.done - 1); return mark; }));
        tally.setAttribute('aria-label', `${marks.done} of ${marks.of}`);
      }
      counted = Math.min(1, Math.max(0, counted + (marks && !quiet && !busy ? dt / 0.8 : -dt / 0.8)));
      tally.style.opacity = ease(counted).toFixed(3);
      for (const [id, one] of Object.entries(parts)) {
        const now = quiet ? null : choices.find(({ part }) => part === id);
        one.share = Math.min(1, Math.max(0, one.share + (now ? dt / 0.4 : -dt / 0.25)));
        one.shown.style.opacity = (ease(one.share) * (one.chosen ? 1 : 0.75)).toFixed(3);
        if (now?.x === undefined) continue;
        one.chosen = now.chosen;
        one.shown.classList.toggle('is-chosen', now.chosen);
        // Beside its bud, on the outer side; the middle one stands above.
        const [across, up] = now.side < 0 ? ['calc(-100% - 2.2em)', '-50%'] : now.side > 0 ? ['2.2em', '-50%'] : ['-50%', 'calc(-100% - 2em)'];
        one.shown.style.transform = `translate(${now.x.toFixed(1)}px, ${now.y.toFixed(1)}px) translate(${across}, ${up})`;
      }
      if (growing && telling !== `${growing.part} ${growing.first}`) { telling = `${growing.part} ${growing.first}`; const [name, more, first] = PARTS_DO[growing.part]; tell(grew, name, growing.first ? first : more); }
      grown = Math.min(1, Math.max(0, grown + (growing && !quiet ? dt / 0.8 : -dt / 0.8)));
      grew.style.opacity = ease(grown).toFixed(3);
      rested = Math.min(1, Math.max(0, rested + (rest && !quiet ? dt / 0.6 : -dt / 0.4)));
      resting.style.opacity = (0.85 * ease(rested)).toFixed(3);
      if (rest) { restingIs.textContent = rest === 'full' ? full : filling; nothing.textContent = NOTHING_TO_GROW[why] ?? ''; }
      if (!line && lines.length && !quiet) {
        const id = lines.shift();
        const text = LINES[id];
        const words = [];
        let from = 0;
        poem.replaceChildren(...text.map((part, i) => {
          const row = document.createElement('span');
          if (i) from += LINE_SECONDS.breath;
          part.split(' ').forEach((word, k) => {
            const node = document.createElement('i');
            node.textContent = word;
            row.append(...(k ? [' ', node] : [node]));
            words.push({ node, from });
            from += LINE_SECONDS.each;
          });
          return row;
        }));
        line = { id, age: 0, words, leaves: from + LINE_SECONDS.word + LINE_SECONDS.hold };
      }
      if (line) {
        line.age += dt;
        let gone = 0;
        line.words.forEach(({ node, from }, i) => {
          gone = ease((line.age - line.leaves - i * LINE_SECONDS.leaveEach) / LINE_SECONDS.leave);
          node.style.opacity = (ease((line.age - from) / LINE_SECONDS.word) * (1 - gone)).toFixed(3);
        });
        if (gone >= 1) { line = null; poem.replaceChildren(); }
      }
      // A lesson waits for the poem, and stays until the key has been used.
      if (!teaching && lessons.length && !line && !lines.length && !quiet && !watched) {
        const id = lessons.shift();
        const [key, what] = LESSONS[id];
        const cap = document.createElement('kbd');
        cap.textContent = key;
        lesson.replaceChildren(cap, ` ${what}`);
        teaching = { id, age: 0, done: null };
      }
      if (teaching) {
        teaching.age += dt;
        if (teaching.done !== null) teaching.done += dt;
        const gone = teaching.done === null ? 0 : ease((teaching.done - 0.3) / 1);
        // After a while it is no longer pressing, but it stays readable.
        lesson.style.opacity = (ease(teaching.age / 1.2) * (1 - gone) * (quiet || watched ? 0 : 1) * (teaching.age > 14 ? 0.75 : 1) * (1 - ease(grown * 2))).toFixed(3);
        if (gone >= 1) { teaching = null; lesson.replaceChildren(); }
      }
      mouse.style.opacity = at && !quiet ? 0.55 : 0;
      if (at) mouse.style.transform = `translate(${(at.x * Math.min(innerWidth, innerHeight) + innerWidth / 2).toFixed(1)}px, ${(innerHeight / 2 - at.y * Math.min(innerWidth, innerHeight)).toFixed(1)}px)`;
    },
    get showing() { return { sign: Number(sign.style.opacity) > 0.01 ? signed.textContent : null, title: Number(title.style.opacity) > 0.01, line: line?.id ?? null, lesson: teaching?.id ?? null, area: named?.id ?? null, over: Number(card.style.opacity) > 0 }; },
  };
}
