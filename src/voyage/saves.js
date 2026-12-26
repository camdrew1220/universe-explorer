// Progress and settings, kept in the browser under Voyage's own names, so Explore's are never touched.

const PROGRESS = 'universe-explorer.voyage.chapter-1';
const SETTINGS = 'universe-explorer.voyage.settings';
const VERSION = 1;

function browserStorage() {
  try { return globalThis.localStorage; } catch { return null; }
}

export function createSaves(storage = browserStorage()) {
  return {
    load() {
      try {
        const saved = JSON.parse(storage?.getItem(PROGRESS) ?? 'null');
        return saved?.version === VERSION && !saved.game.ended ? saved.game : null;
      } catch { return null; } // damaged: start over
    },
    store(game) {
      try { storage?.setItem(PROGRESS, JSON.stringify({ version: VERSION, game })); } catch { /* full or blocked: play on */ }
    },
    clear() {
      try { storage?.removeItem(PROGRESS); } catch { /* nothing to clear */ }
    },
    /** For createSettings: starts from Explore's choices, but saves apart from them. */
    settings: {
      getItem: (key) => storage?.getItem(SETTINGS) ?? storage?.getItem(key) ?? null,
      setItem: (_, value) => storage?.setItem(SETTINGS, value),
    },
  };
}
