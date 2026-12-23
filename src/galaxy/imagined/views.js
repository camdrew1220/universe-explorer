// Which way each Imagined region faces, and where the ship should arrive to see it best.
// Plain numbers, so the list of places does not have to load the scenes.

/** Directions around the ecliptic, in degrees, that each region faces. */
export const CATHEDRAL_DEGREES = 95;
export const SEA_DEGREES = 200;
export const LANTERN_DEGREES = 330;

/** A direction given in a region's own axes: right, up, toward the viewer. */
const facing = (degrees, x, y, z) => {
  const a = (degrees * Math.PI) / 180;
  return Object.freeze({ x: -Math.sin(a) * x + Math.cos(a) * z, y: Math.cos(a) * x + Math.sin(a) * z, z: y });
};
export const UP = Object.freeze({ x: 0, y: 0, z: 1 });
export const CATHEDRAL_VIEW = facing(CATHEDRAL_DEGREES, 0.028, -0.11, 1);
export const SEA_VIEW = facing(SEA_DEGREES, 0.445, 0.334, 1);
export const LANTERN_VIEW = facing(LANTERN_DEGREES, 0.35, 0.2, 1);
