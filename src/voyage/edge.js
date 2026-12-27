// A soft gold light on the edge of the picture, on the side to turn to, while what comes next is out of view.
// rules/cue.js says when, and where.

export function createEdge(root) {
  const light = document.createElement('div');
  light.className = 'edge';
  light.setAttribute('aria-hidden', 'true');
  root.prepend(light);
  let shown = -1;
  return {
    /** @param share 0 to 1 @param at `{ x, y, out }`, from -1 to 1 */
    show(share, at = null, time = 0) {
      const now = at ? share * at.out * (0.8 + 0.2 * Math.sin(time * 2.4)) : 0;
      if (now < 0.004 && shown === 0) return;
      shown = now < 0.004 ? 0 : now;
      light.style.opacity = shown.toFixed(3);
      light.style.visibility = shown ? 'visible' : 'hidden';
      if (at) light.style.transform = `translate(${((at.x + 1) * 50).toFixed(2)}vw, ${((1 - at.y) * 50).toFixed(2)}vh) translate(-50%, -50%)`;
    },
  };
}
