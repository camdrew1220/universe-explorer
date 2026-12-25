// The map: small, from above, with a "You are here" marker. It can be turned off, and goes from
// everything we can see, through the measured galaxies and our own, to the nearest stars.

import { OLDEST_LIGHT_LY, lyToMpc } from '../core/cosmology.js';
import { KM_PER_LIGHT_YEAR, distanceKm } from '../core/frames.js';
import { MODEL_AXES } from '../galaxy/milky-way/model.js';
import { galacticPlace } from '../core/navigation.js';
import { rotate, scale, vec } from '../core/vec3.js';
import { formatDistance } from '../core/units.js';
import { h, key, setHidden, setText, setTruth, truthMark } from './dom.js';
import { placeLabels } from './label-layout.js';
import { MAP_VIEWS, chartGalaxies, mapLight, mapMiddle, onMap, shortLy, toPixels, viewFor } from './map-math.js';

const SIZE = 288; // CSS pixels, square
const PAINT = 384; // pixels of the painted galaxy
const PAINT_HALF_LY = 62000;
const EASE_SECONDS = 0.22;
const CHART_REACH = 1.8; // a chart of the galaxies goes this much past its view, for when the ship pulls the map along
const MILKY_WAY_FROM_LY = 200000; // in views wider than this our galaxy is a point on the map
const CROWDED = 0.035; // of the view: a place closer to home than this would sit on top of it
const RANK = { galaxy: 5, region: 5, 'black-hole': 6, nebula: 4, cluster: 3, star: 2 };
const COLORS = { galaxy: '#ffdfae', nebula: '#ff9fb0', region: '#eaa8f5', cluster: '#a5cbff', 'black-hole': '#ffd08a', star: '#f3eee3' };

/** The galaxy itself, painted once. */
function paintGalaxy() {
  const canvas = Object.assign(document.createElement('canvas'), { width: PAINT, height: PAINT });
  const pen = canvas.getContext('2d');
  const image = pen.createImageData(PAINT, PAINT);
  for (let j = 0, p = 0; j < PAINT; j++) {
    for (let i = 0; i < PAINT; i++, p += 4) {
      const { arms, disk, bulge } = mapLight(((i + 0.5) / PAINT * 2 - 1) * PAINT_HALF_LY, ((j + 0.5) / PAINT * 2 - 1) * PAINT_HALF_LY);
      const blue = arms * (0.28 + 0.55 * disk);
      const warm = 0.35 * disk + 0.9 * bulge;
      image.data[p] = 255 * Math.min(1, 0.03 + 0.62 * blue + warm);
      image.data[p + 1] = 255 * Math.min(1, 0.035 + 0.74 * blue + 0.87 * warm);
      image.data[p + 2] = 255 * Math.min(1, 0.055 + blue + 0.68 * warm);
      image.data[p + 3] = 255;
    }
  }
  pen.putImageData(image, 0, 0);
  return canvas;
}

/** The measured galaxies around ours, each a speck of light. */
function paintChart(herds, halfLy) {
  const sparse = halfLy < 2e8; // so few that each needs a larger speck to be seen
  const side = sparse ? PAINT : PAINT * 2;
  const canvas = Object.assign(document.createElement('canvas'), { width: side, height: side });
  const pen = canvas.getContext('2d');
  const image = pen.createImageData(canvas.width, canvas.height);
  const [sunward, along, north] = MODEL_AXES;
  const { light, warmth } = chartGalaxies(herds, [scale(along, -1), sunward, north], lyToMpc(halfLy), canvas.width);
  // However many there are, a crowded spot is bright and a lone galaxy still shows.
  const lit = light.filter((value) => value > 0).sort();
  const strong = lit[Math.floor(lit.length * 0.97)] || 1;
  for (let i = 0, p = 0; i < light.length; i++, p += 4) {
    const glow = light[i] ? Math.min(1, (sparse ? 0.5 : 0.2) + 0.8 * (light[i] / strong) ** 0.6) : 0;
    const warm = light[i] ? warmth[i] / light[i] : 0;
    image.data[p] = 255 * (0.62 + 0.38 * warm);
    image.data[p + 1] = 255 * (0.72 + 0.12 * warm);
    image.data[p + 2] = 255 * (1 - 0.35 * warm);
    image.data[p + 3] = 235 * glow;
  }
  pen.putImageData(image, 0, 0);
  return canvas;
}

export function createGalaxyMap({ flight, atlas, settings, universe }, { close }) {
  const { state } = flight;
  const sun = atlas.get('sun');
  const places = atlas.places.filter(({ id, drawn, parent, secret }) => drawn && !secret && !parent && id !== 'milky-way').map((place) => ({
    place, map: onMap(place.position), ly: distanceKm(place.position, sun.position) / KM_PER_LIGHT_YEAR,
    node: h('button.map-name', { hidden: true, title: `Set ${place.name} as your target`, onclick: () => flight.setTarget(place.id) }, place.name),
    width: 0,
  }));
  const home = onMap(sun.position);

  const canvas = h('canvas', { width: SIZE, height: SIZE, 'aria-hidden': 'true' });
  const you = h('span.map-you', {}, 'You are here');
  const homeName = h('span.map-home', {});
  const truth = truthMark('modeled');
  const sheet = h('div.map-sheet', {}, canvas, ...places.map(({ node }) => node), homeName, you);
  const viewName = h('span', {});
  const caption = h('p.dim.small', {});
  const wider = h('button', { 'aria-label': 'Show more', title: 'Show more', onclick: () => step(-1) }, '−');
  const closer = h('button', { 'aria-label': 'Close in', title: 'Close in', onclick: () => step(1) }, '+');
  const panel = h('section.panel.map', { hidden: true, 'aria-label': 'Map' },
    sheet, h('h2', {}, 'Map'), h('button.close', { onclick: close, 'aria-label': 'Close' }, key('K')), h('div.map-foot', {}, truth, viewName, h('span.map-zoom', {}, wider, closer)), caption);
  sheet.addEventListener('wheel', (event) => {
    event.preventDefault();
    if (Math.abs(event.deltaY) < 4 || performance.now() < wheelAfter) return;
    wheelAfter = performance.now() + 260;
    step(event.deltaY > 0 ? -1 : 1);
  }, { passive: false });

  let painted = null;
  const charts = new Map(); // by view, painted when first seen
  let view = 0;
  let halfLy = MAP_VIEWS[0].halfLy;
  let wheelAfter = 0;

  function step(by) {
    view = Math.min(MAP_VIEWS.length - 1, Math.max(0, view + by));
  }

  function draw(dt) {
    const wanted = MAP_VIEWS[view].halfLy;
    const share = settings.get('reducedMotion') ? 1 : 1 - Math.exp(-dt / EASE_SECONDS);
    halfLy = Math.abs(Math.log(halfLy / wanted)) < 0.004 ? wanted : halfLy * (wanted / halfLy) ** share;
    const ratio = Math.min(2, globalThis.devicePixelRatio || 1);
    if (canvas.width !== SIZE * ratio) canvas.width = canvas.height = SIZE * ratio;
    painted ??= paintGalaxy();

    const ship = onMap(state.position);
    const middle = mapMiddle(ship, halfLy);
    const spot = (point) => toPixels(point, middle, halfLy, SIZE);
    const pen = canvas.getContext('2d');
    pen.setTransform(ratio, 0, 0, ratio, 0, 0);
    pen.fillStyle = '#080910';
    pen.fillRect(0, 0, SIZE, SIZE);
    const lay = (picture, reachLy, alpha) => {
      const wide = (reachLy / halfLy) * SIZE;
      pen.globalAlpha = alpha;
      pen.drawImage(picture, SIZE / 2 - (middle.x / halfLy) * (SIZE / 2) - wide / 2, SIZE / 2 - (middle.y / halfLy) * (SIZE / 2) - wide / 2, wide, wide);
      pen.globalAlpha = 1;
    };
    const isVast = halfLy > MILKY_WAY_FROM_LY;
    for (const [index, { vast, halfLy: chartLy }] of MAP_VIEWS.entries()) {
      const near = 1 - Math.abs(Math.log(halfLy / chartLy)) / 1.3; // one chart melts into the next
      if (!vast || near <= 0) continue;
      const herds = universe.measured;
      if (!charts.has(index) && herds) charts.set(index, paintChart(herds, chartLy * CHART_REACH));
      if (charts.has(index)) lay(charts.get(index), chartLy * CHART_REACH, near);
    }
    if (halfLy > 2e9) drawEdge(pen, middle);
    // Close in, the arms are far wider than the map, so only a hint of them is left.
    if (halfLy < 1.5e6) lay(painted, PAINT_HALF_LY, Math.min(0.92, 0.3 + 0.62 * (halfLy / 9000)));

    const here = spot(ship);
    // Rings around home, at round distances.
    const homeSpot = { x: SIZE / 2 + ((home.x - middle.x) / halfLy) * (SIZE / 2), y: SIZE / 2 + ((home.y - middle.y) / halfLy) * (SIZE / 2) };
    const ringLy = 10 ** Math.floor(Math.log10(halfLy * 0.7));
    pen.lineWidth = 1;
    pen.font = '10px B612, sans-serif';
    for (const times of [1, 2, 5, 10]) {
      const radius = ((ringLy * times) / halfLy) * (SIZE / 2);
      if (radius < 36 || radius > SIZE || ringLy * times > OLDEST_LIGHT_LY) continue;
      pen.strokeStyle = 'rgb(243 238 227 / .13)';
      pen.beginPath();
      pen.arc(homeSpot.x, homeSpot.y, radius, 0, 2 * Math.PI);
      pen.stroke();
      const isClear = Math.hypot(here.x - homeSpot.x, here.y - homeSpot.y - radius) > 50;
      if (homeSpot.y + radius < SIZE - 6 && isClear) {
        pen.fillStyle = 'rgb(243 238 227 / .5)';
        pen.textAlign = 'center';
        pen.fillText(shortLy(ringLy * times), homeSpot.x, homeSpot.y + radius - 4);
      }
    }

    // Places, with as many names as fit.
    const items = [];
    for (const entry of places) {
      const { place, map, ly, node } = entry;
      const at = spot(map);
      const isTarget = place.id === state.targetId;
      const show = at.inside && (isTarget || ly > halfLy * CROWDED);
      if (!show) { setHidden(node, true); continue; }
      pen.fillStyle = isTarget ? '#ffbd59' : COLORS[place.kind] ?? COLORS.star;
      pen.strokeStyle = pen.fillStyle;
      pen.beginPath();
      pen.arc(at.x, at.y, isTarget ? 3.5 : 2.6, 0, 2 * Math.PI);
      if (place.label === 'imagined') pen.stroke(); else pen.fill();
      if (!entry.width) {
        node.hidden = false;
        entry.width = node.offsetWidth;
        entry.height = node.offsetHeight;
      }
      items.push({ entry, x: at.x, y: at.y, radiusPx: 2, width: entry.width, height: entry.height, slot: entry.slot, priority: isTarget ? 99 : RANK[place.kind] ?? 1 });
    }

    // You, pointing the way the ship faces.
    const facing = onMapDirection();
    pen.save();
    pen.translate(here.x, here.y);
    pen.strokeStyle = '#ffbd59';
    pen.fillStyle = '#ffbd59';
    pen.lineWidth = 1.5;
    pen.beginPath();
    pen.arc(0, 0, 7, 0, 2 * Math.PI);
    pen.stroke();
    pen.rotate(Math.atan2(facing.y, facing.x));
    pen.beginPath();
    pen.moveTo(14, 0);
    pen.lineTo(8.5, -3.6);
    pen.lineTo(8.5, 3.6);
    pen.fill();
    pen.restore();
    const isHome = Math.hypot(here.x - homeSpot.x, here.y - homeSpot.y) < 10;
    pen.fillStyle = '#fff';
    pen.beginPath();
    pen.arc(homeSpot.x, homeSpot.y, 2, 0, 2 * Math.PI);
    pen.fill();
    const homeLy = atlas.lyFromHome(state.position);
    setText(homeName, isVast ? 'Milky Way' : 'Home');
    setText(you, homeLy < 0.05 ? 'You are here, at home' : 'You are here');
    // Your own marker goes first, so its words are never crowded out.
    const own = { you: true, x: here.x, y: here.y, radiusPx: 9, width: you.offsetWidth, height: you.offsetHeight, slot: youSlot, priority: 1000 };
    const homeItem = { home: true, x: homeSpot.x, y: homeSpot.y, radiusPx: 3, width: homeName.offsetWidth, height: homeName.offsetHeight, priority: 500 };
    const kept = placeLabels([own, ...(isHome ? [] : [homeItem]), ...items], { width: SIZE, height: SIZE });
    const byEntry = new Map(kept.map((item) => [item.entry ?? (item.you ? 'you' : 'home'), item]));
    const move = (node, item) => {
      node.style.visibility = item ? '' : 'hidden';
      if (item) node.style.transform = `translate(${item.left.toFixed(1)}px, ${item.top.toFixed(1)}px)`;
    };
    move(you, byEntry.get('you'));
    youSlot = byEntry.get('you')?.slot ?? youSlot;
    move(homeName, byEntry.get('home'));
    for (const { entry } of items) {
      const item = byEntry.get(entry);
      setHidden(entry.node, !item);
      if (!item) continue;
      entry.slot = item.slot;
      move(entry.node, item);
      entry.node.classList.toggle('is-target', entry.place.id === state.targetId);
    }

    setText(viewName, MAP_VIEWS[view].name);
    setTruth(truth, MAP_VIEWS[view].label);
    wider.disabled = view === 0;
    closer.disabled = view === MAP_VIEWS.length - 1;
    const { centerLy, aboveLy, isBeyond } = galacticPlace(state.position);
    if (isBeyond || isVast) {
      setText(caption, isBeyond ? `${formatDistance(homeLy * KM_PER_LIGHT_YEAR)} from home`
        : view === 0 ? 'The ring is where the oldest light set out.' : 'Each speck is a galaxy in its measured place.');
      return;
    }
    const height = Math.abs(aboveLy) < 100 ? '' : `, ${formatDistance(Math.round(Math.abs(aboveLy) / 100) * 100 * KM_PER_LIGHT_YEAR)} ${aboveLy > 0 ? 'above' : 'below'} the disk`;
    setText(caption, `${formatDistance(centerLy * KM_PER_LIGHT_YEAR, settings.get('units'))} from the center${height}`);
  }

  /** The edge of all we can see from Earth: a circle around home, and only darkness on the map past it. */
  function drawEdge(pen, middle) {
    const [x, y] = [home.x - middle.x, home.y - middle.y].map((value) => SIZE / 2 + (value / halfLy) * (SIZE / 2));
    const radius = (OLDEST_LIGHT_LY / halfLy) * (SIZE / 2);
    const glow = pen.createRadialGradient(x, y, 0, x, y, radius);
    glow.addColorStop(0, 'rgb(120 130 170 / .05)');
    glow.addColorStop(0.8, 'rgb(130 120 150 / .12)');
    glow.addColorStop(1, 'rgb(226 160 110 / .34)');
    pen.fillStyle = glow;
    pen.beginPath();
    pen.arc(x, y, radius, 0, 2 * Math.PI);
    pen.fill();
  }

  let youSlot = 0;
  function onMapDirection() {
    const ahead = rotate(state.orientation, vec(0, 0, -1));
    const tip = onMap({ ...ahead, frame: 'galaxy' }); // the galaxy's axes are the app's, so a direction works like a place
    return Math.hypot(tip.x, tip.y) > 1e-6 ? tip : { x: 0, y: -1 };
  }

  return {
    panel,
    draw,
    open() {
      view = viewFor(onMap(state.position));
      halfLy = MAP_VIEWS[view].halfLy;
      setHidden(panel, false);
    },
    close: () => setHidden(panel, true),
    get isOpen() { return !panel.hidden; },
  };
}
