// The interface: puts the parts together, and handles its keys and messages.
// Numbers refresh ten times a second; names and markers move every frame.

import { getSpeed } from '../core/speeds.js';
import { formatDistance, formatDuration } from '../core/units.js';
import { distanceKm } from '../core/frames.js';
import { LEFT_HOME_KM } from '../core/atlas.js';
import { createCrossing } from './crossing.js';
import { createDestinations } from './destinations.js';
import { h, key, setHidden, setText } from './dom.js';
import { createFrameRate } from './frame-rate.js';
import { createGalaxyMap } from './galaxy-map.js';
import { createGuide } from './guide.js';
import { createHud, speedName } from './hud.js';
import { createInfo } from './info.js';
import { createJourneyDisplay } from './journey.js';
import { createLabels } from './labels.js';
import { createMenu } from './menu.js';
import { createPhoto } from './photo.js';
import { createTelescopeView } from './telescope-view.js';

const REFRESH_MS = 100;
const MESSAGE_MS = 6000;
const STILL_KEYS = ['KeyI', 'KeyP', 'KeyM', 'KeyH']; // what the stillness of The Last Journey has room for

export function createUI(ctx, root) {
  const { view, atlas, settings, events, input, flight } = ctx;

  const message = h('p.message', { role: 'status' });
  let messageTimer = 0;
  function say(text) {
    if (journey.isAway || ctx.journey.phase === 'home') return; // no words on The Last Journey
    message.textContent = text;
    message.classList.add('is-on');
    clearTimeout(messageTimer);
    messageTimer = setTimeout(() => message.classList.remove('is-on'), MESSAGE_MS);
  }

  const hud = createHud(ctx, {
    toggleInfo: () => toggleInfo('nearest'),
    toggleDestinations: () => toggleDestinations(),
  });
  const labels = createLabels(ctx);
  const info = createInfo(ctx, { close: () => toggleInfo() });
  const destinations = createDestinations(ctx, { close: () => toggleDestinations(), goHome });
  const map = createGalaxyMap(ctx, { close: () => settings.set('galaxyMap', false) });
  const crossing = createCrossing(ctx, { say });
  const guide = createGuide(ctx);
  const menu = createMenu(ctx, { changed: panelsChanged, replayGuide: () => guide.start(), replayIntro: () => events.emit('title:replay') });
  const frameRate = createFrameRate(ctx);
  const photo = createPhoto(ctx, root, { close: () => togglePhoto(), say });

  const telescope = createTelescopeView(ctx);
  const journey = createJourneyDisplay(ctx, root, { changed: () => {
    if (ctx.journey.riding) {
      message.classList.remove('is-on');
      if (menu.isOpen) menu.close();
      if (photo.isOpen) photo.close();
      if (info.isOpen) info.close();
      if (destinations.isOpen) destinations.close();
    }
    panelsChanged();
  } });

  const soundText = h('span', {});
  const homeButton = h('button.home', { hidden: true, title: 'Fly back to Earth in one Cruise', onclick: () => goHome() }, 'Go home');
  const freeCamButton = h('button.free-cam', {
    title: 'Look anywhere and stay there while the ship carries on  Z', 'aria-pressed': 'false',
    onclick: () => flight.setFreeCam(!flight.state.freeCam),
  }, 'Free cam', key('Z'));
  const telescopeButton = h('button.telescope', {
    title: 'Hold Y to zoom in on what is in the middle of the screen, or click to keep it on', 'aria-pressed': 'false',
    onclick: () => flight.setTelescope(!flight.state.telescope?.isOn),
  }, 'Telescope', key('Y'));
  const top = h('nav.top', { 'aria-label': 'Menus' },
    homeButton,
    h('button.far', { onclick: () => toggleDestinations() }, 'Destinations', key('O')),
    h('button.far', { onclick: () => toggleMap() }, 'Map', key('K')),
    telescopeButton,
    freeCamButton,
    h('button', { onclick: () => togglePhoto() }, 'Photo', key('P')),
    h('button', { onclick: () => toggleMute() }, soundText, key('M')),
    h('button', { onclick: () => menu.open('settings') }, 'Settings'),
    h('button', { onclick: () => menu.open('controls') }, 'Help', key('H')),
    frameRate.element);

  root.append(labels.layer, ...hud.elements, top, journey.symbol, telescope.mark, telescope.card, info.panel, map.panel, destinations.panel, h('div.notices', {}, guide.card, crossing.card, message), photo.bar, menu.dialog);

  // Panels ---------------------------------------------------------------
  let boxesAge = Infinity;
  let clearArea = null;
  let taken = [];

  const titleOn = () => Boolean(ctx.title) && ctx.title.phase !== 'off';

  function panelsChanged() {
    showMap();
    root.classList.toggle('has-info', info.isOpen);
    root.classList.toggle('has-destinations', destinations.isOpen); // they have their own trip buttons
    input.blocked = titleOn() || menu.isOpen || destinations.isOpen || ctx.journey.riding;
    boxesAge = Infinity;
    redrawAt = 0;
    if (!input.blocked && !root.contains(document.activeElement?.closest('.info'))) view.canvas.focus({ preventScroll: true });
  }
  function toggleInfo(which) {
    if (info.isOpen) info.close();
    else info.open(which);
    panelsChanged();
  }
  function toggleDestinations() {
    if (destinations.isOpen) destinations.close();
    else destinations.open();
    panelsChanged();
  }
  function togglePhoto() {
    if (photo.isOpen) photo.close();
    else {
      destinations.close();
      message.classList.remove('is-on'); // nothing old in the way of the view
      photo.open();
    }
    panelsChanged();
  }
  /** The map keeps its setting, and steps aside while the destinations are open. */
  function showMap() {
    const wanted = settings.get('galaxyMap') && !destinations.isOpen && ctx.journey.phase === 'off';
    if (wanted !== map.isOpen) wanted ? map.open() : map.close();
  }
  function toggleMap() {
    if (destinations.isOpen) toggleDestinations();
    settings.set('galaxyMap', !settings.get('galaxyMap'));
  }
  function goHome() {
    if (!flight.goHome()) say(flight.state.trip?.targetId === 'earth' ? 'Already on the way home.' : 'You are home.');
  }
  function toggleMute() {
    settings.set('muted', !settings.get('muted'));
    say(settings.get('muted') ? 'Sound off.' : 'Sound on.');
  }

  /** Finds the part of the screen without panels, for arrows and names. */
  function measure() {
    const { width, height } = view.size;
    const box = (node) => node.getBoundingClientRect();
    const solid = [hud.place, top, frameRate.element, hud.bottom, info.panel, map.panel, destinations.panel, guide.card].filter((node) => !node.hidden);
    taken = solid.map(box);
    clearArea = {
      left: info.isOpen ? box(info.panel).right + 24 : 32,
      right: destinations.isOpen ? box(destinations.panel).left - 24 : map.isOpen ? box(map.panel).left - 24 : width - 32,
      top: Math.max(box(hud.place).bottom, box(top).bottom) + 24,
      bottom: Math.min(height, box(hud.bottom).top) - 24,
    };
    if (clearArea.right - clearArea.left < 80 || clearArea.bottom - clearArea.top < 80) {
      clearArea = { left: 32, right: width - 32, top: 32, bottom: height - 32 };
    }
  }

  // Keys -----------------------------------------------------------------
  const KEYS = {
    KeyO: toggleDestinations,
    KeyI: () => toggleInfo(),
    KeyP: togglePhoto,
    KeyM: toggleMute,
    KeyK: toggleMap,
    KeyL() {
      settings.set('labels', !settings.get('labels'));
      say(settings.get('labels') ? 'Names on.' : 'Names off.');
    },
    KeyH: () => (menu.isOpen ? menu.close() : menu.open('controls')),
  };
  addEventListener('keydown', (event) => {
    if (titleOn()) return; // it has its own keys
    if (event.metaKey || event.ctrlKey || event.altKey || event.repeat) return;
    const { target, code } = event;
    if (code === 'Escape') {
      if (menu.isOpen) return; // the dialog closes itself
      if (ctx.journey.riding) journey.escape();
      else if (destinations.isOpen) toggleDestinations();
      else if (flight.state.telescope?.isOn) flight.setTelescope(false);
      else if (photo.isOpen) togglePhoto();
      else if (info.isOpen) toggleInfo();
      else journey.escape();
      return;
    }
    if (journey.isAway && ctx.journey.phase !== 'still' && code !== 'KeyM') return;
    if (ctx.journey.phase === 'still' && !STILL_KEYS.includes(code)) return;
    if (target instanceof Element && target.matches('input[type="search"], input[type="text"], textarea, select')) return;
    if (photo.isOpen) {
      if (code === 'KeyP') togglePhoto();
      else if (code === 'Enter' && !(target instanceof HTMLButtonElement)) photo.take();
      return;
    }
    if (menu.isOpen && code !== 'KeyH') return;
    if (destinations.isOpen && code !== 'KeyO') return;
    if (!KEYS[code]) return;
    event.preventDefault(); // or O would be typed into the search box it opens
    KEYS[code]();
  });
  // A clicked button would otherwise catch the next press of Space.
  root.addEventListener('click', (event) => {
    if (event.detail > 0 && !input.blocked && event.target.closest('button')) view.canvas.focus({ preventScroll: true });
  });

  // Messages -------------------------------------------------------------
  const nameOf = (id) => atlas.get(id).name;
  events.on('flight:arrived', ({ targetId, totalSeconds }) => {
    say(`You have arrived at ${nameOf(targetId)}. The trip took ${totalSeconds < 1 ? 'less than a second' : formatDuration(totalSeconds)}.`);
  });
  events.on('flight:blocked', ({ bodyId, backward }) => {
    // state.altitudeKm is still last frame's here, which is far off at high speed.
    const { position, radiusKm, name } = atlas.get(bodyId);
    const km = distanceKm(flight.state.position, position) - radiusKm;
    say(`Safety stop ${formatDistance(km, settings.get('units'))} from ${name}. ${backward ? 'Fly forward' : 'Turn away or back up'}.`);
  });
  events.on('flight:canceled', () => say('Autopilot off. You have the controls.'));
  events.on('flight:target', ({ targetId }) => { if (!targetId) say('Nothing selected. Fly anywhere.'); });
  events.on('flight:jumped', ({ targetId }) => atlas.get(targetId).secret || say(`Jumped to ${nameOf(targetId)}.`));
  events.on('flight:view', ({ bodyId }) => say(bodyId ? `Keeping ${nameOf(bodyId)} in view. Fly any direction.` : 'Looking ahead again.'));
  events.on('flight:free-cam', ({ on }) => {
    freeCamButton.setAttribute('aria-pressed', String(on));
    say(on ? 'Free cam on. Drag to look anywhere, scroll to zoom.' : 'Free cam off.');
  });
  events.on('flight:camera', ({ keepingId }) => {
    if (keepingId) say(`${nameOf(keepingId)} is out of sight from the cockpit, so the view moved outside.`);
  });
  events.on('flight:speed', ({ speedId }) => {
    if (flight.state.trip?.cruise) say(`${speedName(getSpeed(speedId))} is set for later. This Cruise keeps its own pace.`);
  });
  const calm = () => root.classList.toggle('is-calm', settings.get('reducedMotion'));
  calm();
  events.on('settings:changed', ({ key: name, value }) => {
    redrawAt = 0;
    if (name === 'reducedMotion') calm();
    if (name === 'galaxyMap') panelsChanged();
    if (name === 'cruiseSeconds') say(value ? `Cruise: autopilot trips take ${value} seconds.` : 'Exact speed: autopilot holds the speed you pick.');
  });
  events.on('view:resized', () => { boxesAge = Infinity; });

  // The title sequence covers everything, then the display eases in.
  const showTitle = (on) => {
    root.classList.toggle('is-title', on);
    root.classList.toggle('is-arriving', !on);
    if (!on) view.canvas.focus({ preventScroll: true });
  };
  events.on('title:started', () => showTitle(true));
  events.on('title:done', () => showTitle(false));
  if (titleOn()) showTitle(true);

  let redrawAt = 0;
  panelsChanged(); // the map may be on from last time
  guide.startIfNew();

  return {
    /** True while the menu or the destinations cover the view, which can then be drawn less often. */
    get isBehindMenu() { return !titleOn() && (menu.isOpen || destinations.isOpen); },
    update(frame) {
      frameRate.add(frame.dt);
      journey.update(info.isOpen || menu.isOpen || destinations.isOpen || photo.isOpen, frame.dt);
      if (journey.isAway) return;
      const now = performance.now();
      if (now >= redrawAt || ctx.loop.frame.dt === 0) {
        redrawAt = now + REFRESH_MS;
        homeButton.title = ctx.journey.phase === 'still' ? 'Begin the way home' : 'Fly back to Earth in one Cruise';
        if (photo.isOpen) photo.draw();
        else {
          hud.draw();
          guide.draw();
          crossing.draw();
          telescope.draw();
          const looking = String(Boolean(flight.state.telescope?.isOn));
          if (telescopeButton.getAttribute('aria-pressed') !== looking) telescopeButton.setAttribute('aria-pressed', looking);
          setHidden(homeButton, distanceKm(flight.state.position, atlas.get('sun').position) < LEFT_HOME_KM || flight.state.trip?.targetId === 'earth');
          setText(soundText, settings.get('muted') ? 'Sound off' : 'Sound on');
          if (info.isOpen) info.draw();
          if (destinations.isOpen) destinations.draw();
          boxesAge += 1;
          if (boxesAge > 10) {
            boxesAge = 0;
            measure();
          }
        }
      }
      if (photo.isOpen) return;
      labels.draw(clearArea, taken);
      if (map.isOpen) map.draw(frame.dt);
    },
  };
}
