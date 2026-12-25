// User settings, saved in the browser. Changing one emits 'settings:changed'.

const STORAGE_KEY = 'universe-explorer.settings';

export const DEFAULT_SETTINGS = Object.freeze({
  units: 'mi', // 'mi' | 'km'
  quality: 'medium', // 'low' | 'medium' | 'high'
  frameLimit: 60, // frames a second at most: 60 | 30 | 0 for as many as the screen shows
  cooler: false, // fewer frames, and slower sharpening of clouds, for a cooler and quieter computer
  labels: true,
  markers: true,
  beltOverlay: false,
  lightFromHome: true, // between the stars: when the Earthlight here left home
  galaxyMap: false,
  masterVolume: 0.7,
  musicVolume: 0.6,
  effectsVolume: 0.7,
  muted: false,
  mouseSensitivity: 1,
  invertY: false, // flips up and down when dragging
  flipArrows: false, // the up arrow raises the nose; flipped, it lowers it
  drag: 'look', // what a plain drag does: 'look' | 'steer'; a right-drag does the other
  cruiseSeconds: 0, // autopilot trip length, or 0 to hold the selected speed exactly
  ship: 'tree', // 'tree' | 'wren'
  reducedMotion: false, // starts on if the computer asks for less motion
  guideSeen: false,
  unlockJourney: false, // offer The Last Journey without visiting three galaxies first
  introSeen: false, // later visits open the title sequence in the cathedral
});

function browserStorage() {
  try {
    return globalThis.localStorage;
  } catch {
    return null; // blocked in some private windows
  }
}

export function createSettings(events, storage = browserStorage()) {
  const values = { ...DEFAULT_SETTINGS };
  values.reducedMotion = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
  try {
    const saved = JSON.parse(storage?.getItem(STORAGE_KEY) ?? '{}');
    for (const key of Object.keys(DEFAULT_SETTINGS)) {
      if (typeof saved?.[key] === typeof DEFAULT_SETTINGS[key]) values[key] = saved[key];
    }
  } catch {
    // Damaged settings fall back to the defaults.
  }
  return {
    get: (key) => values[key],
    all: () => ({ ...values }),
    set(key, value) {
      if (!(key in DEFAULT_SETTINGS)) throw new Error(`Unknown setting: ${key}`);
      if (values[key] === value) return;
      values[key] = value;
      try {
        storage?.setItem(STORAGE_KEY, JSON.stringify(values));
      } catch {
        // Full or blocked storage: the setting still applies for this visit.
      }
      events.emit('settings:changed', { key, value });
    },
  };
}
