// The edge of everything that can be seen from Earth, and how quiet it is there.
// Only the one number that the rest of the app may read exists so far.

export function createEnding() {
  return {
    /** How far the ending has taken over, 0 to 1: the display fades, the blossoms dim and the music thins with it. */
    calm: 0,
    update() {},
  };
}
