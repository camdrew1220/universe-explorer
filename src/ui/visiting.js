// Which names to leave out while the ship is at a nebula or region, so that the view is its own. Pure.

const QUIET_GROUPS = ['nebulae', 'imagined'];
const family = (body) => body.parent ?? body.id;

/**
 * @param here from currentPlace
 * @returns a test for whether a place's name may show: the place itself, what lies inside it, and the target
 */
export function namesAllowed(here, targetId) {
  if (!here.near || !QUIET_GROUPS.includes(here.body.group)) return () => true;
  return (body) => body.id === targetId || family(body) === family(here.body);
}
