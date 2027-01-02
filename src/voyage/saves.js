// Progress and settings, kept in the browser under Voyage's own names, so Explore's are never touched.
// Each chapter has its own save. What one leaves to the next, and which scenes I have seen, is in
// `journey`, which "Begin again" never clears.

const PROGRESS = { 1: 'universe-explorer.voyage.chapter-1', 2: 'universe-explorer.voyage.chapter-2', 3: 'universe-explorer.voyage.chapter-3' };
const JOURNEY = 'universe-explorer.voyage.journey';
const SETTINGS = 'universe-explorer.voyage.settings';
const OPTIONS = 'universe-explorer.voyage.options'; // what only Voyage can be set to
const VERSION = 1;
/** What was given light in a save of Chapter 1, and the scene it remembers. */
const REMEMBERED = ['ring-lost', 'storm-lost', 'moon-garden'];

function browserStorage() {
  try { return globalThis.localStorage; } catch { return null; }
}

export function createSaves(storage = browserStorage()) {
  const read = (key) => { try { const saved = JSON.parse(storage?.getItem(key) ?? 'null'); return saved?.version === VERSION ? saved.game : null; } catch { return null; } }; // damaged: start over
  const write = (key, game) => { try { storage?.setItem(key, JSON.stringify({ version: VERSION, game })); } catch { /* full or blocked: play on */ } };
  return {
    /** A chapter to go on with, or null. */
    load(chapter = 1) { const game = read(PROGRESS[chapter]); return game && !game.ended ? game : null; },
    store(game, chapter = 1) { write(PROGRESS[chapter], game); },
    clear(chapter = 1) {
      try { storage?.removeItem(PROGRESS[chapter]); } catch { /* nothing to clear */ }
    },
    /** `{ met, before, last, ended, stars }`: scenes seen, my ship as Chapter 1 left it, the chapter played last, those finished, and how many stars I have become. */
    journey() {
      const kept = { met: [], before: null, last: 1, ended: [], stars: 0, ...read(JOURNEY) };
      const first = read(PROGRESS[1]); // from before this record was kept
      if (first) {
        for (const id of REMEMBERED) if (first.things?.[id]?.awake && !kept.met.includes(id)) kept.met.push(id);
        if (first.ended) {
          kept.before = { grown: first.grown, seen: first.seen };
          if (!kept.ended.includes(1)) kept.ended.push(1);
        }
      }
      return kept;
    },
    keepJourney(journey) { write(JOURNEY, journey); },
    /** `{ taps }`: tap Space at the end instead of holding it. */
    options: () => ({ taps: false, ...read(OPTIONS) }),
    keepOptions(options) { write(OPTIONS, options); },
    /** For createSettings: starts from Explore's choices, but saves apart from them. */
    settings: {
      getItem: (key) => storage?.getItem(SETTINGS) ?? storage?.getItem(key) ?? null,
      setItem: (_, value) => storage?.setItem(SETTINGS, value),
    },
  };
}
