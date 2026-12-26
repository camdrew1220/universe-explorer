// The two echoes of Chapter 1: ghosts of ships, shown where it happened. Pure data.
//
// Each ghost has moments: seconds, place beside the lost ship (meters, +Z is the dark),
// where it faces (degrees: 0 is the dark, 180 away from it), how far its roots are spread
// and how bright it is. They must look as if something came. Nothing did (VOYAGE.md).

const m = (at, x, y, z, turn, spread, light) => Object.freeze({ at, position: Object.freeze({ x, y, z }), turn, spread, light });

export const ECHOES = Object.freeze({
  // It comes in fast, stops, turns to the dark, spreads its roots and goes out.
  'ring-lost': Object.freeze({
    seconds: 15,
    ghosts: [{
      size: 1.5, color: 'ring',
      moments: [
        m(0, -170, 70, -210, 150, 0.1, 0), m(1.5, -120, 46, -140, 140, 0.1, 1), m(5, -14, 9, -22, 110, 0.15, 1),
        m(7, 0, 0, 0, 40, 0.3, 1), m(9, 0, 0, 0, 0, 1, 1.3), m(12, 0, 0, 0, 0, 1, 1), m(13.2, 0, 0, 0, 0, 1, 0.25), m(15, 0, 0, 0, 0, 1, 0),
      ],
    }],
  }),
  // Two flee side by side. The larger turns back and puts itself between the small one and the dark.
  'storm-lost': Object.freeze({
    seconds: 17,
    ghosts: [{
      size: 1.6, color: 'storm',
      moments: [
        m(0, 60, 40, 200, 180, 0.1, 0), m(1.5, 50, 34, 150, 180, 0.1, 1), m(5, 16, 14, 24, 180, 0.12, 1),
        m(6.4, 6, 6, 2, 100, 0.3, 1), m(8.6, 0, 0, 0, 0, 1, 1.4), m(13, 0, 0, 0, 0, 1, 1.3), m(15, 0, 0, 0, 0, 1, 0.35), m(17, 0, 0, 0, 0, 1, 0),
      ],
    }, {
      size: 0.7, color: 'sheltered',
      moments: [
        m(0, 84, 34, 186, 180, 0.1, 0), m(1.5, 74, 28, 134, 180, 0.1, 0.8), m(5, 30, 6, 2, 180, 0.1, 0.8),
        m(7.4, 12, -4, -26, 176, 0.2, 0.7), m(9, 6, -5, -30, 178, 0.35, 0.9), m(11.5, 2, 0, -60, 180, 0.1, 1), m(15, -60, 60, -330, 180, 0.1, 0.8), m(17, -90, 90, -480, 180, 0.1, 0),
      ],
    }],
  }),
});

/** One ghost at a moment. Eases between its moments. */
export function ghostAt({ moments }, seconds) {
  const next = moments.findIndex(({ at }) => at > seconds);
  if (next === 0) return moments[0];
  if (next < 0) return moments.at(-1);
  const a = moments[next - 1];
  const b = moments[next];
  const t = (seconds - a.at) / (b.at - a.at);
  const e = t * t * (3 - 2 * t);
  const mix = (x, y) => x + (y - x) * e;
  return {
    position: { x: mix(a.position.x, b.position.x), y: mix(a.position.y, b.position.y), z: mix(a.position.z, b.position.z) },
    turn: mix(a.turn, b.turn), spread: mix(a.spread, b.spread), light: mix(a.light, b.light),
  };
}
