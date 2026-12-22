// Phase 1 stand-in: an empty black sky. Owned by the sky and sound thread.

export function createSky() {
  return { update() {} };
}
