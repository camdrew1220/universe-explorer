// The only text in the game: lines of the poem, one at a time, and a few words that teach a key.

import { LESSONS, LINES } from './story.js';

const LINE_SECONDS = { fadeIn: 2.6, hold: 5.2, more: 2.2, fadeOut: 3.4 };

export function createWords(root) {
  const poem = document.createElement('p');
  poem.className = 'poem';
  poem.setAttribute('role', 'status');
  const lesson = document.createElement('p');
  lesson.className = 'lesson';
  lesson.setAttribute('role', 'status');
  const mouse = document.createElement('i');
  mouse.className = 'mouse';
  root.append(poem, lesson, mouse);
  const lines = []; // waiting
  let line = null; // { id, age, seconds }
  const lessons = [];
  let teaching = null; // { id, age, done }

  const ease = (x) => { const t = Math.min(1, Math.max(0, x)); return t * t * (3 - 2 * t); };
  return {
    line(id) { lines.push(id); },
    lesson(id) { lessons.push(id); },
    learned(id) {
      if (teaching?.id === id) teaching.done ??= 0;
      else if (lessons.includes(id)) lessons.splice(lessons.indexOf(id), 1);
    },
    /** @param quiet nothing should be shown now */
    update(dt, { mouse: at = null, quiet = false }) {
      if (!line && lines.length && !quiet) {
        const id = lines.shift();
        const text = LINES[id];
        poem.replaceChildren(...text.map((part) => { const span = document.createElement('span'); span.textContent = part; return span; }));
        line = { id, age: 0, seconds: LINE_SECONDS.hold + LINE_SECONDS.more * (text.length - 1) };
      }
      if (line) {
        line.age += dt;
        const { fadeIn, fadeOut } = LINE_SECONDS;
        const parts = [...poem.children];
        const out = ease((line.age - fadeIn - line.seconds) / fadeOut);
        parts.forEach((part, i) => { part.style.opacity = (ease((line.age - i * 1.6) / fadeIn) * (1 - out)).toFixed(3); });
        if (out >= 1) { line = null; poem.replaceChildren(); }
      }
      // A lesson waits for the poem, and stays until the key has been used.
      if (!teaching && lessons.length && !line && !lines.length && !quiet) {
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
        lesson.style.opacity = (ease(teaching.age / 1.2) * (1 - gone) * (quiet ? 0 : 1) * (teaching.age > 14 ? 0.55 : 0.85)).toFixed(3);
        if (gone >= 1) { teaching = null; lesson.replaceChildren(); }
      }
      mouse.style.opacity = at && !quiet ? 0.55 : 0;
      if (at) mouse.style.transform = `translate(${(at.x * Math.min(innerWidth, innerHeight) + innerWidth / 2).toFixed(1)}px, ${(innerHeight / 2 - at.y * Math.min(innerWidth, innerHeight)).toFixed(1)}px)`;
    },
    get showing() { return { line: line?.id ?? null, lesson: teaching?.id ?? null }; },
  };
}
