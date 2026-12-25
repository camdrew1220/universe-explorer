// Names, the target marker and the off-screen arrow, drawn over the 3D view.

import { formatDistance } from '../core/units.js';
import { LEFT_HOME_KM } from '../core/atlas.js';
import { distanceKm, moveKm } from '../core/frames.js';
import { currentPlace, galacticPlace } from '../core/navigation.js';
import { rotate, vec } from '../core/vec3.js';
import { h, setHidden, setText } from './dom.js';
import { edgeArrow, isClear, isCovered, placeLabels, ringCover } from './label-layout.js';
import { createOutline } from './outline.js';
import { isInside, namesAllowed } from './visiting.js';

const RANK = { star: 700, planet: 600, dwarf: 400, moon: 200, 'black-hole': 700, nebula: 650, region: 650, cluster: 640, 'neutron-star': 300, galaxy: 100 };
const MOST = 0.85; // of the screen, for the target's brackets
const CROWD_PX = 34; // among the stars, a lesser name this close to a greater one is left out
const FORWARD = vec(0, 0, -1);
/** Width or height of the brackets around something that reaches `half` as many pixels to each side. */
const bracket = (half) => Math.max(26, 2 * (half + Math.min(half * 0.1, 10)));
const move = (node, x, y) => { node.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`; };

export function createLabels(ctx) {
  const { view, system, atlas, galaxy, flight, settings } = ctx;
  const outline = createOutline(ctx);
  const layer = h('div.labels', {});
  const sun = system.get('sun');
  const names = new Map([...system.bodies, ...atlas.places.filter(({ drawn, secret }) => drawn && !secret)].map((body) => {
    const node = h('button.name', {
      hidden: true, tabIndex: -1, title: `Set ${body.name} as your target`, onclick: () => flight.setTarget(body.id),
    }, body.name);
    const ring = h('i.spot', { hidden: true });
    layer.append(ring, node);
    return [body.id, { body, node, ring, width: 0, height: 0, slot: 0 }];
  }));
  const heading = h('i.heading', { hidden: true });
  const reticle = h('div.reticle', { hidden: true }, h('i', {}), h('i', {}), h('i', {}), h('i', {}));
  const arrowTip = h('i', {});
  const arrowText = h('span', {});
  const arrow = h('div.arrow', { hidden: true }, arrowTip, arrowText);
  layer.append(heading, reticle, arrow);

  // Names are measured again once the real font has loaded.
  document.fonts?.ready.then(() => { for (const entry of names.values()) entry.width = 0; });

  /** Tells where a world's bright rings are, so its name can keep off them. */
  function ringsOf(body, spot) {
    if (!body.rings?.prominent || spot.radiusPx < 5) return null;
    const { x, y, z, w } = view.camera.orientation;
    const toView = (direction) => rotate({ x: -x, y: -y, z: -z, w }, direction);
    const { width, height } = view.size;
    return ringCover({
      north: toView(rotate(atlas.orientationAt(body, 0), vec(0, 1, 0))), center: toView(view.relativeKm(body.position)),
      outerKm: body.rings.outerKm, focal: height / 2 / Math.tan((view.camera.fov * Math.PI) / 360), x: width / 2, y: height / 2,
    });
  }

  /** Separate from its planet on screen, or close enough to see as a disk. */
  function isApart(body, spot, spots) {
    if (!(body.kind === 'moon' || (body.galactic && body.parent)) || spot.radiusPx > 1.5) return true;
    const parent = spots.get(body.parent);
    if (!parent) return true;
    const [dx, dy] = [parent.x - spot.x, parent.y - spot.y];
    return Math.hypot(dx, dy) > Math.max(26, parent.radiusPx * 1.05) && Math.hypot(dx / parent.rx, dy / parent.ry) > 1.05; // clear of its rings too
  }

  /** The size of the brackets around the target, or null if there are none: inside it, or when it nearly fills the screen and their corners would hang at the edges. */
  function bracketsOf(body, spot) {
    if (!spot || !settings.get('markers') || isInside(flight.state.position, body, galaxy.extentOf(body))) return null;
    const [wide, high] = [bracket(spot.rx), bracket(spot.ry)];
    return wide > view.size.width * MOST || high > view.size.height * MOST ? null : { wide, high };
  }

  function drawNames(spots, blockers, taken, away) {
    const wanted = [];
    const aimedAt = flight.state.telescope?.placeId; // its card already says its name
    if (settings.get('labels')) {
      const allowed = namesAllowed(currentPlace(flight.state, atlas), flight.state.targetId);
      for (const entry of names.values()) {
        const { body } = entry;
        const spot = spots.get(body.id);
        if (!spot || !allowed(body) || body.id === aimedAt) continue;
        const isTarget = body.id === flight.state.targetId;
        if (!spot.onScreen || isCovered(spot, blockers) || !(isTarget || isApart(body, spot, spots))) continue;
        if (!entry.width) {
          entry.node.hidden = false;
          entry.width = entry.node.offsetWidth;
          entry.height = entry.node.offsetHeight;
        }
        const brackets = isTarget ? bracketsOf(body, spot) : null;
        wanted.push({
          entry, x: spot.x, y: spot.y, radiusPx: spot.radiusPx, rx: spot.rx, ry: spot.ry, width: entry.width, height: entry.height, slot: entry.slot, rings: ringsOf(body, spot),
          frame: brackets ? brackets.wide / 2 : 0,
          frameY: brackets ? brackets.high / 2 : 0,
          crowd: away && !isTarget ? CROWD_PX : 0,
          priority: isTarget ? 1e4 : away && body === sun ? 2000 : RANK[body.kind] + Math.min(150, spot.radiusPx) + Math.log10(body.radiusKm),
        });
      }
    }
    const kept = new Map(placeLabels(wanted, view.size, taken, blockers.filter((spot) => spot.radiusPx > 20)).map((item) => [item.entry, item]));
    for (const entry of names.values()) {
      const item = kept.get(entry);
      setHidden(entry.node, !item);
      setHidden(entry.ring, !item || item.radiusPx > 3 || entry.body.id === flight.state.targetId);
      if (!item) continue;
      entry.slot = item.slot;
      move(entry.node, item.left, item.top);
      if (!entry.ring.hidden) move(entry.ring, item.x, item.y);
      const isTarget = entry.body.id === flight.state.targetId;
      if (entry.isTarget !== isTarget) entry.node.classList.toggle('is-target', entry.isTarget = isTarget);
    }
  }

  function drawMarkers(spots, blockers, area) {
    const on = settings.get('markers');
    const { state } = flight;
    const ahead = view.project(moveKm(state.position, rotate(state.orientation, FORWARD), 1e6));
    setHidden(heading, !on || !ahead.onScreen || Boolean(state.telescope));
    if (!heading.hidden) move(heading, ahead.x, ahead.y);

    const target = on && state.targetId ? atlas.get(state.targetId) : null;
    const spot = target && spots.get(target.id);
    const brackets = target ? bracketsOf(target, spot) : null;
    setHidden(reticle, !brackets || !isClear(spot, area));
    if (!reticle.hidden) {
      const { wide, high } = brackets;
      move(reticle, spot.x - wide / 2, spot.y - high / 2);
      reticle.style.width = `${Math.round(wide)}px`; // whole pixels, so it is redrawn less often
      reticle.style.height = `${Math.round(high)}px`;
      reticle.classList.toggle('is-covered', isCovered(spot, blockers));
    }
    // No arrow while the target's disk still reaches into view.
    const inView = spot && spot.inFront && spot.x + spot.rx > area.left && spot.x - spot.rx < area.right
      && spot.y + spot.ry > area.top && spot.y - spot.ry < area.bottom;
    setHidden(arrow, !spot || Boolean(inView) || Boolean(state.telescope));
    if (!arrow.hidden) {
      const edge = edgeArrow(spot, area);
      move(arrow, edge.x, edge.y);
      arrow.dataset.side = edge.x > (area.left + area.right) / 2 ? 'right' : 'left';
      arrowTip.style.transform = `rotate(${edge.angle.toFixed(3)}rad)`;
      setText(arrowText, `${target.name}, ${formatDistance(spot.distanceKm, settings.get('units'))}`);
    }
  }

  return {
    layer,
    /** @param area the part of the screen with no panels, @param taken boxes that names must avoid */
    draw(area, taken) {
      const spots = new Map();
      const blockers = [];
      const away = distanceKm(flight.state.position, sun.position) > LEFT_HOME_KM;
      const where = galacticPlace(flight.state.position);
      // From between the galaxies ours is one of them, and all it holds is one point. From inside it, the others are lost among its stars.
      const isInSight = (body) => (where.isBeyond ? body.extragalactic || body.id === 'milky-way' : !body.extragalactic || where.isOutside);
      for (const { body } of names.values()) {
        // Near home, only the solar system. Between the stars, that is one point: the Sun.
        const counts = away ? body.galactic || body === sun : !body.galactic;
        if (!counts && body.id !== flight.state.targetId) continue;
        if (body.id !== flight.state.targetId && !isInSight(body)) continue;
        if (body.id === 'milky-way' && !where.isOutside) continue; // you are in it
        const spot = outline(body);
        spots.set(body.id, spot);
        if (spot.inFront && spot.radiusPx > 2 && body.solid !== false) blockers.push(spot);
      }
      drawNames(spots, blockers, taken, away);
      drawMarkers(spots, blockers, area);
    },
  };
}
