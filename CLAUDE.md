# Universe Explorer

A true-to-scale 3D space explorer: the solar system, the Milky Way and the galaxies beyond. Plain HTML, CSS, JavaScript modules and a bundled Three.js. No build step. Hosted on GitHub Pages at `/universe-explorer/`, so every path is relative.

## Commands

- `node tools/serve.mjs` — run locally at http://127.0.0.1:8080/universe-explorer/
- `node --test tests/` — all tests (loads every `tests/<area>/*.test.js`)
- `node tools/smoke.mjs` — real browser: exact speed, autopilot, collision, no console errors
- `node tools/ui.mjs` — real browser: guide, destination picker, accuracy label, settings, photo mode
- `node tools/universe-ui.mjs [folder]` — real browser: telescope, Universe tab, map and notices
- `node tools/telescope.mjs [quality=] [from=earth] [seconds=6] <place|l,b> ...` — what the telescope shows (`OUT=folder`)
- `node tools/last-journey.mjs [from=andromeda] [quality=low] [name=journey] [moment ...]` — pictures of The Last Journey, each and on one sheet: `62` (seconds on the way out), `0..95/5` (every 5), `still:20@180,10` (looking around and up), `home:0..74/4`. `reduced=1` for reduced motion, `model=wren`, `camera=cockpit`
- `node tools/last-journey-ui.mjs [folder]` — real browser: earning it, the symbol, no words on the way, Esc, pausing, the stillness, a click on home
- `node tools/title.mjs [second ...]` — pictures of the title at any moment; `20+0.4` is the dive from 20 s, 40% done and `s58` is 58 seconds after opening (`MODE=calm`, `QUALITY=high`, `TEXT=1`)
- `node tools/title-text.mjs` — real browser: title words, Begin, sound button, Replay intro, return visits, Play from the beginning, and the choice of Explore or Voyage
- `node tools/jitter.mjs` — measures jitter at four planets and two far stars
- `node tools/journey.mjs [quality=low] [place ...]` — flies from Earth to a place in the galaxy and back, or on a tour such as `earth/proxima/orion-nebula/earth`, or `andromeda`, and fails on any visible cut. `last:andromeda` is The Last Journey from there, out and home (2 to 3 minutes)
- `node tools/nebula.mjs <place> [quality=low] [view ...]` — one nebula or region from any side: `40,10,2` (degrees around, above, radii), `x,y,z>x,y,z@fov` in its own units, or `ship`
- `node tools/galaxy.mjs [view ...]` — pictures from anywhere in the galaxy: `vega`, `vega*4*50@30` (4 radii away, turned 50 degrees, 30 degree lens, no ship), or a free camera such as `0,90,60000>center@60`; `frames=14` for the sharpness it has at rest
  From outside the galaxy too: `0,60,3e6>center@50` (3 million light-years up, looking back), `andromeda*3*180@45`
- `node tools/refine.mjs <place> [quality=high]` — how sharp a cloud is while turning and at rest, and whether moving again makes it pop
- `node tools/bench.mjs [place,place]` — checks that the `?bench` page works (the numbers need a real graphics card)
- `node tools/motion.mjs` — checks that Reverse, Keep in view and Cruise do not shake at eight planets, even with uneven frames
- `node tools/ship.mjs [view ...]` — ship close-ups from every side and state (`SHIP=wren`, `AT=saturn`)
- `node tools/roots.mjs` — the ship's roots are drawn everywhere, and come back by themselves when broken on purpose
- `node tools/sound.mjs [file.wav]` — renders the music and ship sounds and checks loudness; `node tools/sound.mjs journey [file.wav]` only The Last Journey (50 s)
- `node tools/flight.mjs` — flies the real app: keys, mouse, autopilot to every body
- `python3 tools/worlds/bake-maps.py <sources> [body ...]` — rebuilds `assets/worlds/` from the original maps (rarely needed)
- `node tools/worlds/gallery.mjs out.jpg earth:60 venus:20 sky:0:0:80` — contact sheet of worlds and sky without the ship
- `python3 tools/sky/sum-gaia.py <folder>`, then `bake-milky-way.py <folder>` — rebuilds the Milky Way (streams 30 GB; rarely needed)
- `python3 tools/nebulae/bake-maps.py orion|carina|pillars|crab|ring` — rebuilds `assets/nebulae/` from Hubble and Webb (rarely needed)
- `python3 tools/stars/find-gaia.py <folder>`, then `find-distances.py`, then `node tools/build-star-distances.mjs` — rebuilds the star distances (rarely needed)
- `python3 tools/stars/find-clusters.py <named_objects.json>` — then rebuilds the two clusters and the globular list, and corrects the Pleiades in the distances (rarely needed)
- `python3 tools/universe/find-galaxies.py <folder>`, then `grow-web.py`, then `build-galaxies.py` — rebuilds `assets/universe/` from DESI, NGC and IC and a gravity simulation (reads 11 GB; rarely needed)
- `node tools/island.mjs <place> [quality=high] [view ...]` — one galaxy beyond ours, or a viewpoint in it: `40,10,2@50` (degrees around, above, radii), `x,y,z>x,y,z@60` in its recipe's units, or `ship`
- `node tools/imagined/tear-galaxies.mjs` — rebuilds `assets/imagined/tempest.bin`, the collision of the Tempest (10 s; rarely needed)
- `python3 tools/galaxies/bake-maps.py <folder> andromeda|cigar|...` — rebuilds `assets/galaxies/` from WISE, GALEX, Gaia, Hubble, Webb and Pan-STARRS (rarely needed)
- `node tools/galaxies/portraits.mjs [id ...]` — takes the small pictures of the galaxies as seen from Earth again
- `node tools/voyage-view.mjs [at=ring] [quality=low] [awake=ring-1] [strike=0.05] "eye>look@fov" ...` — Voyage from anywhere, one place at a time: `"ring-1+0,20,60>ring-2"`, or with a final `!` the game's own view (`OUT=folder`)
- `node tools/voyage.mjs [at=ring] [order=ring,storm,moon] [quality=low] <seconds or event ...>` — pictures of Voyage while it plays itself (Chapter 2: `at=nursery` or `order=nursery,twins,slow`): `12`, `wake:ring-lost+6`, `phase:blaze+3`; `fine=50` for smooth ribbons of light (`OUT=folder`)
- `node tools/voyage-ship.mjs [at=star] ['3,2,1,0@150,20,2+give' ...]` — my ship in Voyage from any side at any growth: roots, leaves, shield, blossoms @ degrees around, above, ship lengths away; `+light=0.2`, `+give`, `+thrust`, `+storm`
- `node tools/voyage-play.mjs [ring,storm,moon | nursery,twins,slow | star | chapters | sight]` — real browser: Voyage's menu, saving and leaving; a whole chapter played with real keys; the Dark Moon by a player that knows only what can be seen; or the choice of chapters and Memories (about a minute each)
- `node tools/voyage-bench.mjs [place,place | all]` — checks that Voyage's speed check (`?voyage&bench`) works; the numbers need a real graphics card (`OUT=folder` for pictures of every stop)
- `node tools/voyage-sound.mjs [file.wav] [chapter=2] [at=ring] [order=ring,storm,moon] [scene=stay-ship] [from=0] [to=600] [only=music|effects]` — records Voyage while it plays itself, or one scene of Chapter 2, and says how loud each kind of moment is (Chapter 1 80 s, Chapter 2 two minutes; give a stretch to be quicker)
- `node tools/voyage-finale.mjs [whole] [ending] [memories] [title]` — real browser, Chapter 3: played to the title with real keys, letting go of Space and tapping, Memories, and the star beside Voyage (about a minute; `OUT=folder`)
- `node tools/voyage-portraits.mjs [held ... | chapter-1 | chapter-2 | chapter-3]` — takes the pictures on the Memories page and of the chapter choice again (`assets/voyage/`), after a ship or place has changed its look
- `node tools/voyage-tale.mjs <scene> [quality=high] [grown=4] [fine=1] <second | from..to/step ...>` — a scene of Voyage as the player sees it, with its names, each and on one sheet (trails are only smooth with `fine=1`, which is slow); below 0 is the remembering: `stay-ship -8..75/3`. Chapter 3's are `last-petal`, `first-ship` and `hollow`. `cast 'stayed@30,15,2+light=0.1,bow=0.5'` shows a returning ship up close, in any pose (`OUT=folder`)
- `node tools/shots.mjs [body ...]` — screenshots into `screenshots/` (not committed)

The browser tools need Playwright: if it is installed globally, `export NODE_PATH=$(npm root -g)`.
URL options: `?title=intro|cathedral|calm|off`, `?t=21` (start the title at this second), `?date=2030-01-01T00:00:00Z`, `?at=saturn`, `?fps` (shows the frame rate), `?bench` or `?bench=saturn,orion-nebula` or `?bench=journey` (the speed test in `src/bench/`; add a new place to `stops.js` there), `?paused` (then call `explorer.loop.step(dt)`), `?at=edge` (the stillness), `?journey` (starts it), `?journey=62`, `still:65` or `home:12` (that moment). `explorer` in the console is `ctx`. `?voyage` is another game: see “Voyage”.

## Who owns what

Each area is worked on separately. Edit only your own files. If you need a change in a shared file, keep it small and additive.

| Area | Files |
| --- | --- |
| Foundation (shared) | `src/core/`, `src/engine/`, `src/bench/`, `src/main.js`, `index.html`, `css/base.css`, `tools/`, `vendor/` |
| Worlds | `src/worlds/`, `assets/worlds/`, `tests/worlds/` |
| Flight | `src/flight/`, `assets/flight/`, `tests/flight/` |
| Ship | `src/ship/`, `tests/ship/` |
| Title sequence | `src/title/`, `tests/title/` |
| Interface | `src/ui/`, `css/ui.css`, `css/title.css`, `assets/ui/`, `tests/ui/` |
| Sky and sound | `src/sky/`, `src/audio/`, `assets/sky/`, `assets/audio/`, `tests/sky/`, `tests/audio/` |
| Galaxy foundation (shared) | `src/galaxy/index.js`, `scenes.js`, `noise.js`, `src/galaxy/places/index.js`, `tests/galaxy/places.test.js`, `sky.test.js` |
| Galaxy: stars and the Milky Way | `src/galaxy/stars/`, `src/galaxy/milky-way/`, `src/galaxy/places/stars.js`, `assets/stars/`, `tests/galaxy/stars/` |
| Galaxy: nebulae, black hole, Imagined | `src/galaxy/nebulae/`, `src/galaxy/black-hole/`, `src/galaxy/imagined/`, `src/galaxy/places/nebulae.js`, `places/imagined.js`, `assets/nebulae/`, `tests/galaxy/nebulae/` |
| Galaxy: flight, interface, sound | the Flight and Interface rows, `src/galaxy/places/viewpoints.js`, `src/audio/`, `src/core/cruise.js`, `src/core/navigation.js` |
| Universe | see “Who owns what in the universe” below |
| Voyage | `VOYAGE.md`, `src/voyage/`, `css/voyage.css`, `tools/voyage*.mjs`, `tests/voyage/` |

In `DECISIONS.md` and `CREDITS.md`, write only under your own heading. In the universe chapter, start a heading for your area, such as “Universe: real galaxies”.

`src/core/` is pure math and data: no Three.js and no DOM, so Node can test it. Put new physics there or in a pure file in your own folder.

## How the parts connect

Each area exports one `create…(ctx)` from its `index.js` and returns an object with `update(frame)`. `ctx` holds `system, atlas, view, sunlight, settings, events, input, params, loop, noise`, plus `flight, worlds, sky, galaxy, universe, journey, audio, ui`, and `accuracyOf(place or null)`, the label on screen (null is open space). Creation order is flight, worlds, sky, galaxy, universe, journey, audio, ui, so read a later one only inside `update`. Update order each frame: journey, flight, sunlight, worlds, sky, galaxy, universe, `journey.draw`, audio, ui, render. `frame` is `{ index, time, dt }` in real seconds.

**system** — `bodies` (parents before moons), `get(id)`, `moonsOf(id)`, `orientationAt(body, time)`, `date`. A body has `id, name, kind ('star'|'planet'|'dwarf'|'moon'), parent, position, radiusKm, radiiKm, color, cloudTopKm?, rings?, spin, orbit`. `cloudTopKm` raises the ship's safety limit above opaque clouds.

**atlas** — every place, near and far, behind one interface; use it instead of `system` for anything the ship can reach. `get(id)`, `has(id)`, `bodies` (all that is solid and drawn), `places` (all beyond the solar system), `stars`, `around(id)`, `starOf(body)`, `lyFromHome(position)`. Places have the same fields as bodies, plus `galactic: true`, and beyond our galaxy `extragalactic: true` too. Ours has the id `milky-way`, so test for that and not for `kind === 'galaxy'` when you mean it.

**view** — `getLayer('space'|'galaxy'|'sky'|'universe').scene`, `place(object, position)` every frame, `project(position, radiusKm)` for labels, `relativeKm(position)`, `setPost(post)`, `capture(frame)` for photos, `camera` (only flight and the title call `setCamera`). `setStage({ prepare, layers })` lets the title draw its own layers around the game's, and `compile(layer)` prepares shaders without a stall.

**flight** — `state` is read-only outside flight: `position, orientation, speedKmS` (never negative), `speedId, throttle` (-1 to 1), `reverse, mode, cameraMode, targetId, speeds, keepInViewId, freeCam, looking, telescope, drifting, trip, nearestId, altitudeKm`. `speeds` lists the ids of the speeds worth offering here (`speedsFor` in `src/core/speeds.js`): show and step through only those. `trip` is null or `{ targetId, elapsedSeconds, totalSeconds, remainingSeconds, remainingKm, distanceKm, aroundIds, cruise, topSpeedKmS }`; `distanceKm` is the length of the whole path and `aroundIds` lists bodies it bends around. The trip's target can differ from `state.targetId`. `setThrottle` and `flipDirection` do nothing during autopilot. Commands: `selectSpeed(id), setThrottle(-1..1), flipDirection(), setTarget(id|null), unselect() (also lets go of Keep in view and ends a trip to the target), engageAutopilot({ seconds }?) (a Cruise of that length for this trip only), goHome() (the fall of The Last Journey from the stillness, else a Cruise), cancelAutopilot(), jumpTo(id), keepInView(id|null), setFreeCam(on) (each of these two turns the other off), setTelescope(on), flyTo(id) (sets the target and goes, as a Cruise if exact speed would take ages), setCameraMode('chase'|'cockpit')`. Autopilot holds the selected speed, or flies a timed Cruise (`src/core/cruise.js`) if the `cruiseSeconds` setting is not 0. `telescope` is null or `{ placeId, power, isOn, sunKm }` (`src/flight/telescope.js`): the place in the middle, how many times closer it looks, and how far the light on it has come from its star, for the exposure. While it is in use `scenes.js` gives a scene its `nearKm` and `radii` as seen through the lens. Only `cancelAutopilot`, `jumpTo`, arrival or a safety stop ends a trip. For the journey only: `ride(it or null)` lets `it.at()` place the ship (`mode` is `journey`), and `settleAt({ position, orientation, cut })` puts it down at rest.

**ship** — `src/ship/index.js` builds the ship picked by the `ship` setting (`tree` or `wren`). Each ship is `{ root, framing, update(signals) }`. `framing` is in meters: `chase { up, back, side }` (camera above, behind and to the right of the ship), `eye` (the pilot), `hull { radius, halfLength }` (kept clear of dust). `signals` each frame: `dt, time, speedKmS` (never negative), `effort` (0 to 1, log of speed), `power` (0 to 1, engine output for the chosen speed and throttle), `throttle` (-1 to 1), `reverse` (0 to 1, eased), `ftl, reducedMotion, inCockpit, light, calm` (0 to 1, how far The Last Journey has dimmed it), `breath` (0 to 1) and `awake` (the share of blossoms awake; `tree/waking.js` wakes them one by one). `src/ship/index.js` adds `orientation` and `eye`. Ship shaders in `src/ship/tree/` work in ship axes and meters. `watch.js` there asks the graphics card once a second whether the roots were drawn, and repairs them.

**worlds** — `accuracyOf(body)` returns `{ label: 'real'|'modeled'|'imagined', note }` for the current look. `whenReady()` settles when every map now wanted is loaded; step the loop once, wait for it, then step again before a screenshot. Draws the belt overlay when the `beltOverlay` setting is on. Each world is a scene child named by body id. Looks, labels and notes are data in `src/worlds/looks.js`. The Sun's streamers are kept in a picture (`streamers.js`).

**sky** — `ready` (settles when the stars and Milky Way are loaded; wait for it before a screenshot), `accuracy` `{ label, note }`. It also owns the final image step: bloom, Sun glare and tone mapping.

**audio** — `running`, `mood`, `start()` (only works inside a click or key press). Follows `flight` state, the `flight:*` events, `title` and the volume settings. Starts at the first click or key press, except on the title, where only Begin, M or the sound button start it. Moods are data in `src/audio/score.js`; `REGION_MOODS` there gives an Imagined region its own (`imagined` otherwise). `sparse` moods play single notes with silence between, and `src/audio/region.js` plays the Cathedral's. The Last Journey has a score of its own, `journey-score.js`: chords and levels for any moment of its clock, played by the title's instruments, and how much of the engine is heard. `edge` plays only in the stillness. Created before the game, so read `ctx.flight` only inside `update`. The title music has no schedule: `src/audio/title-score.js` gives the chord and levels for any moment of the timeline, so it follows holds and retiming by itself; once the camera settles (`title.resting` above 0), the cathedral's chords turn slowly.

**title** — the opening film. The intro plays its five scenes once (blossom, leaving, galaxy, web, cathedral) and stays in the last with the title and Begin; return visits open there. `src/title/timeline.js` holds every time (scenes, text, dive) and is the only place to change one. `ctx.title` has `phase ('off'|'playing'|'diving'), mode ('intro'|'cathedral'|'calm'), time, told (the story has been played), resting (seconds since the camera began to settle in the cathedral), scene, ambient, holding, begun, dive (0 to 1), diveSeconds, rewind, text {title, line, skip, begin, imagined, again}`, `start(mode, time)`, `begin()` and `playAgain()`. While `phase` is not 'off' it replaces the game's updates and `ctx.input.blocked` is true. Begin, Skip and a click anywhere ask Explore or Voyage first (`choose()` in `src/ui/title/index.js`): Explore then calls `begin()`, Voyage fades out and loads `?voyage`. The words are in `src/ui/title/` and `css/title.css`, drawn into `#title`; `#ui` has the class `is-title` and is hidden meanwhile. `film.js` is the picture: `path.js` (pure) says where everything is at each second, `home.js` places the real ship, Earth and Sun, `cathedral/` bakes the pillars into 3D textures and draws them, `far.js` is the galaxy, dawn and passing stars, `web.js` the web of galaxies whose strands stand up into the pillars. The film exists only while `phase` is not 'off'. Pages with `?at` or `?paused` skip the title.

**galaxy** — see “The galaxy” below. `accuracyOf(place)`, `extentOf(place)` (`{ position, wide, high }`: what can be seen of a nebula or region, measured from its drawn picture by `src/galaxy/extents.js`, which reads the scene's first mesh and its `uShown`), `whenReady()` (settles when the galaxy and the scenes now wanted can be drawn). For a picture away from home wait for `sky.allReady` too, which includes the star distances.

**work** — `ctx.work.add(name, pieces)`: anything heavy goes here, as a generator that yields each piece's rough cost (`src/engine/work.js`), and returns a promise. The loop runs a few pieces a frame. Load pictures with `loadPicture` from `src/engine/pictures.js`, never with `TextureLoader`.

**frame rate** — `src/engine/frame-limit.js` holds every reason to draw less often. `frame.dt` is always the real time since the last frame drawn.

**events** — `title:started {mode}`, `title:scene {scene, told}`, `title:waiting`, `title:begin {mode, scene, time, seconds}` (the dive starts now), `title:done`, `title:replay` (send this to play it again), `settings:changed {key, value}`, `view:resized`, `journey:visited {placeId, count}`, `journey:started {from}`, `journey:part {phase, part}`, `journey:still`, `journey:home`, `journey:done {home}` (did it end at home?), `flight:speed`, `flight:target`, `flight:departed`, `flight:arrived`, `flight:canceled`, `flight:blocked {bodyId, backward}`, `flight:jumped`, `flight:view {bodyId|null}`, `flight:free-cam {on}`, `flight:camera {cameraMode, keepingId}`.

**settings** — names and defaults are in `src/engine/settings.js`; what each quality level allows is in `src/engine/quality.js`. `src/engine/pace.js` lowers the resolution on Low and Medium when frames come slowly, so read `view.size.pixelRatio` each frame instead of keeping it.

**display** — `src/ui/outline.js` says where a place is seen on screen, for brackets and names; `visiting.js` which names may show. The display never fades by itself, except during The Last Journey (`journey.js`); photo mode is the clean view. `glareTint` in `src/sky/star-catalog.js` colors a star's glare.

**keys** — Flight: Space go/stop, W S throttle (S past zero is reverse), B flip direction, 1–9 0 − = the speeds on offer here, from left to right, `[ ]` slower/faster, Shift fine control, A D and arrows steer, Q E roll, F face target, R level, T next target (Shift+T previous), U unselect, G autopilot, N trip style, J jump, Home go home, X full stop, V keep in view, Z Free cam, C view, Y (hold) telescope. On the canvas: drag looks around, right-drag or Option-drag steers (the `drag` setting swaps them; in autopilot both look, and in Free cam a plain drag always looks), wheel zooms. Interface: H (help), L (labels), M (mute), O (destinations), P (photo), I (info), K (map), Esc. The interface sets `ctx.input.blocked = true` while a panel needs the keyboard, and flight then ignores input. `#ui` ignores the pointer; turn `pointer-events` on for real controls only.

**credits** — the in-app credits screen loads `./CREDITS.md`, so that file is the only list.

## The galaxy

**Frames.** A position is `{ x, y, z, frame }`. `solar` is km from the Sun (the default when `frame` is missing), `galaxy` is light-years from the galactic center. Every place beyond home has its own frame in km, named by its id, and open space uses `deep:x,y,z`. `universe` is megaparsecs from the center of our galaxy. So never subtract positions yourself: use `displacementKm`, `distanceKm`, `moveKm` and `toFrame` from `src/core/frames.js`. The ship changes frame by itself (`atlas.rehome`), which keeps a meter exact anywhere.

**Adding a place.** Put a plain record in your file in `src/galaxy/places/`:

- `id, name, group ('stars'|'planets'|'clusters'|'nebulae'|'imagined'|'galaxy')` and `kind ('star'|'planet'|'neutron-star'|'black-hole'|'cluster'|'nebula'|'region'|'galaxy')`. Clusters, nebulae and regions can be flown into; the rest are solid, unless `solid` says otherwise.
- `at`: `{ ra, dec, ly }` or `{ l, b, ly }` in degrees from the Sun, `{ x, y, z }` in the `galaxy` frame, or `{ near: id, offsetKm(days) }` for something beside an earlier record (`src/core/far-orbits.js` has orbits).
- `radiusKm` or `radiusLy`. Optional: `viewingKm` (where autopilot stops), `arriveFrom` (a direction from the center to the best viewpoint; autopilot arrives there), `viewingLy` (the same as `viewingKm`, for large places), `arriveUp` (which way is up on arrival), `seenLy` (how far a cluster visibly reaches, for its brackets), and for the info card `summary`, `seen`, `rows` and `also` (other names to search for). Cards for listed places are in `src/ui/place-facts.js` and `galaxy-facts.js`, which win.
- `label` and `note`: how true it is. `star: { magnitude, colorIndex, kelvin, luminosity }` for stars.
- `drawn: true` once there is something to see. Until then nobody can find, name or hit it.
- `scene: () => import('../nebulae/orion.js')`: the module that draws it. Optional `loadLy`: how near the ship must be to load it (60 radii by default).

**Scenes.** `src/galaxy/scenes.js` loads a scene module when the ship comes near or it is the target, and drops it when the ship leaves. The module exports `create(ctx, place)`, which returns `{ object, layer, ready, accuracy, heavy?(), update({ frame, km, radii, shownSeconds }), dispose() }`. `object` is placed at the center for you, in `layer`: `'galaxy'` (default, units are light-years, for anything large) or `'space'` (km, for solid things). `ready` is an optional promise; `accuracy` an optional `{ label, note }` that wins over the record's. A scene must fade itself in from nothing as it nears, must not stall a frame (use `view.compile`, bake in slices), and is rebuilt when the quality changes. `update` runs only while it is near. Suns, the star field and the Milky Way are always on instead, so they are not scenes.

**Clouds.** Nebulae and Imagined regions share one engine, `src/galaxy/nebulae/cloud.js`: a scene gives `createCloud` a recipe (its comment lists the fields), whose `field` GLSL says where dust and three gases are and whose `glow` GLSL colors them. `bake.js` keeps the result and the starlight as 3D textures. `heavy()` says a scene is as costly as the Milky Way, which then follows fewer rays. **No cloud may end at its block:** give it a `halo` (the faint wide cloud around it, `halo.js`; `wisps` there draws it in fine threads, at a cost) and its block a `fray` (how it comes apart toward the outside, `bake.js`), then look at it from every side with `tools/nebula.mjs`. Never read the noise along a block's own axes, or its repeats line up into a grid; turn the point first. Beside the ship `cloud.js` adds finer detail of its own; `near`, `web`, `soot` and `beads` in a recipe tune it, and in `glow` let a telescope picture go soft as `closeHere` nears 1. A telescope picture belongs on a thin, crumpled skin, because light spread over depth smears it from anywhere but Earth's side; `asideHere` tells `glow` when it would. `strands` in `bake.js` gathers gas into threads, and `threads`, `vivid` and `punch` in a recipe set fine threads, color and contrast. `TURN_A`, `TURN_B` and `TURN_C` are ready-made turns, and `knots.js` has comet-shaped knots. The black hole is `src/galaxy/black-hole/`; `lens.js` there is pure math.

**Sharp clouds.** `src/engine/refine.js` draws slow pictures over several frames; its top comment is the contract, and `refine-plan.js` is its math. A material writes color to output 0 and the distance its light came from to output 1, for one ray per large pixel. The refiner turns that into a full-size picture and stops when it is finished. So never blur, dither against or store a cloud's picture yourself, and keep brightness and fading in the overlay: a uniform that changes the marched picture is only seen after the next move (or pass `changed: true`). Use `uJitter` for any random offset, by moving the pattern sideways as the clouds do. At rest it draws the middle first, then the parts around it. `tuning` holds the share of rays: `haste` in motion where frames are slow, `patience` at rest (`main.js` sets both). `room` from `bake.js` lets rays leap over empty space, so a shape that reaches outside its baked cloud is cut off. `LEVELS` in each file sets `rays` a frame and `steps` a ray.

**Splitting the cloud code.** When two threads work on clouds at once, this split avoids conflicts:

| Up close and inside | From far away |
| --- | --- |
| `cloud.js`: `fragment()` (the walk through the cloud), `LOOK`, `LEVELS`; `cloud-stars.js` | `halo.js`; `cloud.js`: `layOver`, `findRect()`, `FADE`, and the `update()` that fades and dims |
| `bake.js`: resolution, light and noise detail | `bake.js`: only `rim` and `fray` (how a block's edge ends) |
| `crab.js`, `eagle.js`, `pulsar.js`, `imagined/` | `orion.js`, `carina.js`, `ring.js`, `helix.js`, `hollow.js`, `milky-way/`, `black-hole/` |

`src/engine/refine.js`, `refine-plan.js`, `work.js` and `pictures.js` belong to neither: agree on a change first.

**From sky to space.** The star field (`src/sky/stars.js`) is always 3D. Gaia's map fades into the model in `src/galaxy/milky-way/` between 120 and 2,500 light-years from home (`src/sky/handover.js`). `src/galaxy/milky-way/model.js` is the one description of the galaxy's shape; `paint.js` paints the disk from above, `volume.js` looks through it and `sparks.js` adds single clusters, gas clouds and giants. Looks of the named stars and their planets are data in `src/galaxy/stars/sun-looks.js` and `planet-looks.js`. The sky from Earth must not change.

**Noise.** `ctx.noise` is one repeating 64-cubed block of 3D noise for everyone: large lumps, fine lumps, cloud, wisps.

## The universe

Everything beyond our galaxy. `src/universe/index.js` puts it together; `ctx.universe` has `field`, `islands`, `accuracy` (the label for open space out there, null at home) and `whenReady()`. Distances are present-day ones and the expansion holds still; `src/core/cosmology.js` turns a distance into the time its light traveled.

**How it is drawn.** `field.js` draws every galaxy as a point, or as a card once it is large enough to have a shape (`look.js`). `census.js` finds those bright enough to see from the ship, so nothing pops in. `catalog.js` reads the files. `veil.js` is our own galaxy's dust, which hides them. `index.js` lets the eye adapt: other galaxies are faint near any bright one and rich in between. The files load 9 seconds after the start, or when a trip leads out.

**One galaxy in full.** A place of kind `galaxy` with a `scene` is drawn in full only while `islands.js` picks it: the largest in view, the goal of a trip, or one seen large through a strong lens. Otherwise the field draws it, and the two melt into each other by `share` (0 to 1), which the scene's `update` gets.

**Portraits.** `portraits.js` gives the famous galaxies their true shape from about Earth's direction: small pictures taken from their own scenes. After changing how one looks from Earth, run `node tools/galaxies/portraits.mjs <id>`.

**Real galaxies.** `src/universe/galaxies/`: maps from telescopes seen from above (`assets/galaxies/`, square roots of the light, X of the disk to the right), `knots.js` for single clusters and stars, `sprinkle.js` to scatter stars as densely as a map has light (without them a disk looks like fog from the side), `companion.js` for round glows beside or around a galaxy.

**Adding a galaxy.** A record as in “Adding a place”, in your file in `src/universe/places/`, with these differences. `places/galaxies.js` and `galaxies/andromeda.js` there are the worked example.

- `at`: `{ ra, dec, mly }` (millions of light-years from the Sun), or `{ x, y, z, frame: 'universe' }` in megaparsecs. `group` is `galaxies`, `imagined` or `edge`.
- `galaxy: { magnitude, redness, up, luck }`: how the field draws it from far away. Absolute magnitude (a large spiral has -22), color from 0 (blue) to 1 (gold), the axis of its disk, and 0 to 1 for its shape (`look.js`), or `shapeless: true` instead of `luck` for one that is no disk: it is a plain glow and is drawn in full sooner. Match your scene, or the change shows. Also `within: id` for a companion that its large neighbor's scene draws, and `inSkyMap: true` if Gaia's map of the sky already shows it from home (both Magellanic Clouds).
- `scene` returns what “Scenes” describes. For most, `createIsland(ctx, place, recipe)` in `src/universe/island.js` does all of it; the recipe is explained at its top. Look at it from the side and close up too, not only from Earth. `diskAxes` in `tilt.js` turns a measured tilt into axes. `createCloud` in `src/galaxy/nebulae/cloud.js` works for a galaxy too, and knows `share`.
- Autopilot arrives on Earth's side with north up, so a real galaxy is first seen as in photographs. `arriveFrom` and `arriveUp` change that.
- NGC 205, 221, 224, 292, 598, 3034, 4038, 4039, 4486, 4594 and the Cartwheel are left out of the catalogs, because they get records of their own (or, for 598, a line in `places/spots.js`). For any other, add it to `NAMED` in `tools/universe/build-galaxies.py`. A test fails if one is drawn twice. The space around a record is kept clear of Modeled galaxies.

**Imagined galaxies.** `src/universe/imagined/`: `tempest.js` (particles from a simulation, put into 3D textures by `splat.js`, with `jets.js`), `duel.js` (the black holes inside it, a scene of its own in light-years), `hearth.js` (exact shells through the recipe's `sheets`), `drifter.js` with `strands.js`. `views.js` has their places and axes. The Domes and Beneath the Bell are viewpoints without a scene. The Drifter and the Hearth show more as `radii` shrinks (`REVEAL`).

**Trips.** On the way out the ship looks back at our galaxy until it is small (`WATCH_HOME` in `src/flight/index.js`), and the Cruise gives that part extra time (`GALAXY_SHRINKS` in `src/core/cruise.js`).

**Who owns what in the universe.** When several threads work at once:

| Area | Files |
| --- | --- |
| Real galaxies | `src/universe/places/galaxies.js`, `src/universe/galaxies/`, `assets/galaxies/`, `tools/galaxies/`, `tests/universe/galaxies/` |
| Imagined galaxies | `src/universe/places/imagined.js`, `src/universe/imagined/`, `assets/imagined/`, `tools/imagined/`, `tests/universe/imagined/` |
| The Last Journey | see below |
| Flight, interface and sound | the rest of `src/flight/`, `src/ui/`, `src/audio/`, `src/core/`, `css/`, `tests/ui/`; the telescope in a new `src/flight/telescope.js` |
| Shared: small, additive changes only | the other files in `src/universe/`, `src/galaxy/scenes.js`, `tests/universe/universe.test.js` |

A record's `clearing` is how many radii around it stay free of Modeled galaxies.

**Cards.** Facts for real galaxies are in `src/ui/galaxy-facts.js`; the rest show their record's own `summary`, `seen` and `rows`. Never write a distance or the age of light in a card: both come from the record. `src/ui/history.js` has what happened on Earth for every age of light, and `tests/ui/universe.test.js` checks it against the records.

## The Last Journey

From any galaxy to the edge of what we can see, through the oldest light, around to face home, and back to a sunrise over Earth. No word is on screen meanwhile. The symbol that starts it appears after three galaxies are visited (`progress.js`; saved in the browser), and only outside the Milky Way.

**The timeline.** `src/journey/timeline.js` (pure) is the only place for times and strengths, so pictures, music, ship and display agree. The clock's `phase` goes `off`, `out` (0 to 95 s), `still` (no limit), `home` (0 to 74 s), `off`. `OUT_PARTS` and `HOME_PARTS` are what Esc skips between; `MOMENTS` names the turning points (`MOMENTS.out.opens`, `MOMENTS.home.sunrise`); `TRACKS` says how strong each thing is over time. To add something that changes over time, add a name to `OFF` with a comment, and a track. `PROGRAMS.reduced` picks the still views that reduced motion shows, with fades between.

**`ctx.journey`.** Read each frame: `phase, part, time` (story time in the phase), `seconds` (what the viewer has lived through, which goes on where the story stands still), `lights` (every track now: `display, today, past, wall, mist, beyond, bank, sunk, oldest, home, red, calm, awake`), `dark` (0 to 1, a fade between two moments), `riding` (nobody steers), `paused`, `away` (the viewer left the window), `breath` (0 to 1, one slow breath that the blossoms and the note for home follow), `offered` (may the symbol show?), `unlocked`, `progress`. Commands: `start(), goHome(), skip(), seek(phase, time)` (tools), `leave()`. Leaving the window pauses it. In the stillness the display that comes back is a quiet one (`#ui.is-still`): only I, P, M, H and Esc work, and no telescope. Any trip, jump or title replay ends it.

**The path.** `path.js` is the way out and `fall.js` the way home, both pure functions of story time: `at(seconds)` gives the position, the way the ship faces and its speed. The way out is one schedule of distance for every start. From more than a billion light-years out it first heads straight away from home and bends to the edge on the way, so farther always means older. `tests/journey/path.test.js` flies it from every galaxy.

**The pictures.** `visuals/` holds:

- `past.js`: the universe as its light reaches Earth: true places and ages, but few galaxies, drawn far too large. Three herds, each sparser and larger, keep the pace even as the ship speeds up. `youth.js` is how young galaxies and first stars look.
- `wall.js`: the oldest light from far off, a sphere around home. From close by `mist.js` takes over: one cloud that the ship flies through and then looks back at, drawn by the refiner. `crossing.js` (pure) says how deep in it the ship is and how wide the gap around home is. `embers.js` has their colors. `MIST_OVER` lets something drawn later hide behind the cloud.
- `home.js`: home as one point, and the waves of light that lead the eye to it.
- `beyond.js`: the place `edge`, with `neighbors.js`, `threads.js` and `portrait.js`; `painted` settles when all is there. Neighbors marked `passed` stand along the way in and are gone before the turn; the others stand in front of the wall's cloud.
- `curtain.js`: the dark.

The place `edge` is `secret: true`: no list, search, map, label or telescope may name it.

**Who owns what in the journey.** When two threads work at once:

| Area | Files |
| --- | --- |
| Pictures of every part | `src/journey/visuals/`, `src/universe/places/edge.js` (not its texts), `tests/journey/beyond.test.js`, `crossing.test.js` |
| Music, ship, controls, skipping, reduced motion, info panel | `src/audio/`, `src/ship/`, `src/flight/`, `src/ui/`, `css/`, `src/journey/index.js`, the texts in `edge.js`, `tests/journey/progress.test.js`, `tests/ui/`, `tools/last-journey-ui.mjs` |
| Shared: small changes, pull often | `timeline.js`, `path.js`, `fall.js`, `night-lights.js`, `steer.js` and their tests, `tools/last-journey.mjs` |

## Voyage

A separate story game. **Read `VOYAGE.md` first**: story, rules, and clues that must not be broken or explained (above all the song's missing note). True scale, labels and real speeds do not apply to it. At `?voyage` `src/main.js` loads `src/voyage/` and never starts Explore, so neither costs the other anything; moving between them is a page load. Voyage may use shared code (`src/sky/post.js`, `src/engine/`, the title's instruments), but changes to it must leave Explore as it is.

**Address.** `?voyage` asks which chapter to play; `&chapter=1`, `2` or `3` goes straight there, on from the last shelter. Chapter 2's places are `shore|nursery|twins|slow|stay|center`, Chapter 3's `crossing|first|silent|end|after|seed` (`end` is at the gleam, `after` just before the star lights, `seed` the new seed). `&stars=3` shows the sky of somebody who has finished three times, and `&memory=hollow` plays a scene of the chapter. `?voyage=husk|ring|storm|moon|star` starts at a place and never saves (so do 1 to 5 in the pause menu). `&autoplay` or `&autoplay=storm,ring,moon` plays by itself, `&paused` waits for `voyage.step(dt, draw)`, `&quality=low`, `&fps`. `?voyage&bench` is the speed check (`bench.js`; a new place needs a line in its `STOPS`), which plays Chapter 1 and then opens itself again for Chapters 2 and 3. `voyage` in the console has `state, game, view, sound, settings, step, pause`.

**Files.** `tuning.js` has every number that decides how it feels, and nothing else may hold one. `story.js` has the poem's lines, the names of the areas, the words that teach keys, the hum and the blossom colors. `rules/` is the game itself (pure, no Three.js or page): `map.js` where everything is, `game.js` the moments, `flight.js`, `weather.js`, `growth.js`, `echoes.js` (the scenes the lost ships remember: who is where, the camera and the sounds, with `says` from when its line in `VOICES` shows, and with `tells` a few plain words; `view/memories.js` draws them), `waking.js` (the look from outside as I wake) and `path.js` (what comes next: the gleam and `autoplay.js` both follow it) `race.js` (the storm's three runs through the canyon that `RUNS` in `map.js` describes), `glass.js` (the light that is turned from shard to shard on the moon; `ROUTE` is the solution) and `cue.js` (the one sign for the way: what comes next glows, and `edge.js` lights the edge of the picture while it is out of view). `view/` draws the state, `sound/score.js` has the music as plain numbers (harmony, levels, who plays what in every moment), `sound/conductor.js` turns the state into notes in time, and `sound/answers.js` has the sound of every event and scene cue (all three pure). `sound/index.js` plays them, with instruments made by `samples.js` and the ships' voice in `singer.js`. `index.js` puts them together.

**Adding a sound.** Name the event in `ANSWERS` or the scene's cue in `CUES`, both in `sound/answers.js`; a cue without an entry is silent. Notes there bend to the chord of the moment. Never write a D (see “The song” in `VOYAGE.md`); `tests/voyage/sound.test.js` listens to the whole chapter for one.

**The places.** `view/worlds.js` puts the five together, one file each in `view/places/` (`husk`, `ring`, `storm`, `moon`; the star is `view/star.js`), with `arches.js` for the shelters. `forms.js` makes shapes, and `grown.js`, `ice.js` and `glass.js` the materials: stone and bark, clear ice, black glass. Every place has its own light in `TONES` (`view/index.js`), so tune brightness there first. `air.js` has the dust, lightning and warnings, and `places/drift.js` the stones between the worlds.

- `glass.js` shows only the mirror image of lamps, so an unlit moon is black on purpose. Never add a fill light.
- `storm.js` marches its clouds into a small picture of its own (`paint`), and the rest of the scene is drawn over it. Solid things end the clouds through `SOLID_LAYER`, which `order.js` sets; a material that makes its shape on the graphics card tells the clouds where it stands with `userData.far` (`farMaterial` in `view/materials.js`).
- The storm's canyon is painted from `RUNS` into a small map that the clouds read, so a changed way changes the clouds by itself. `mirrors.js` has the moon's shards and beam.
- `husk.js` bakes its cracks into two cube maps once (`paint`). The holes are cut in the shader. `cradle` there weaves the basket of roots, and `view/grown/bells.js` has the bell flowers: the mark of the great dead ship, for it alone.
- Everything is made while a chapter loads, by drawing all of it once into one pixel (`warm` in `view/index.js`). So build nothing on the way: put it into the scene at the start, hidden. `tools/voyage-bench.mjs all` fails if anything is made later.
- Never take `pow` of what may be below zero, not even `pow(x, 2.0)`: wrap it in `abs()` or `max(0.0, …)`. Graphics cards differ there, and a test checks it.
- `view/order.js` decides what stands before the storm's clouds: a new world needs `size` (the radius of all it draws), and its solid and shining parts are then sorted by themselves.
- On a ribbon or thin sliver, edge smoothing passes values far outside the shape: clamp them, or lines flicker.
- Draw order: star -4 to -2 (5 to 7 while it is open in the last blaze), ring haze 1, storm clouds 4, beacons and bolts 5 to 6, scenes from the past 7 to 8, shafts of light in the shell 9, the black veil 100.

**Everything grown** is in `view/grown/`: `tree.js` makes a whole ship from a seed, and the same seed is the same plant, so a wreck and the living ship in its memory match. Growth happens on the graphics card: each part has the level at which it is born and compares it with `uLevel`. `ship.js` is mine, `lost.js` the wrecks and living ships, `tresses.js` the threads of light that trail behind the ships of Chapter 2, `gift.js` the braid of light that Give sends, `memories.js` and `garden.js` the scenes from the past, `blaze.js` the inside of the star in its last blaze. Chapter 2's ships ask for `fine` (thin seams of light in dark bark, petals of two colors with a shape of their own); without it everything looks as in Chapter 1, so never change the plain look for the sake of Chapter 2.

**Chapter 2** is in `two/`, loaded only when it is played, and builds on `rules/core.js`, which both chapters share. `map.js`, `game.js`, `sail.js` (light, pull and swing), `path.js` and `course.js` (what comes next, for the gleam and the automatic player) are pure. `twirl.js` (pure) is how The Two Together fly around each other, in the flight (`view/pair.js`) and in scenes (`twirls`; always ask `poseOf` where a ship is). `play.js` (pure too; drawn by `view/play.js`) is what there is to do in each place before its scene, which every place must have (rule in `VOYAGE.md`, “How it plays”): a scene waits for `isPrepared`, and `tallyOf` gives the dots on screen. `beams.js` (pure; drawn by `view/beams.js`) has the beams to ride at the shore; `song.js` (pure) the song to play back at the center. `tests/voyage/two-lazy.test.js` flies straight through every place with W and Shift (`lazy.js`) and must fail: give a new place the same test. **`tales.js` is the heart:** every scene as data, in the format of `rules/echoes.js` plus what its top comment lists: who is where, the camera, names and cues, `recall`, the earlier scene that melts into the present, `glimpses` of other scenes (`glow` lights them up; never at the Center), `tells` (a few plain words, only where a scene needs them) and `close`, where the camera stands back because I have grown. `music.js` scores the scenes by cue names; `band.js` (pure) has the figure each place plays and `TRACES`, the few notes every returning ship brings back; `around.js` (pure) says how strong the wind, beams and black hole sound. `view/tales.js` draws them, `view/cast.js` has every returning ship once (`LOOKS`: bark, petals, leaves, threads; `eye.js` is the great flower of one of them), `birth.js` a ship becoming a star, `shed.js` the leaves and petals that a giving ship loses (`sheds`, with `leaves` and a star's `swell` in a tale), `flock.js` the strangers, `strand.js` the light that ties the Two, `ages.js` the full sky of long ago (`past` in a tale), `kin.js` the seven flowers on my own ship in its last stage of growth, `circle.js` the pools and the thread of light at the center, `places.js`, `suns.js` and `heavens.js` the surroundings. The black hole (The Edge of Time, `slow` in the code) is `hole.js`; `thread.js` draws my way around it (`climb` in `play.js`), without which nobody gets out; `lens.js` bends all that is seen past it, so whatever is new behind it must go through `lensAt` (in a shader) or `seenAround`. The other places: `shore.js` (shells and the sea of dust), `pillars.js` with `clouds.js` (baked clouds, drawn at less than half size by `paint`; what shines among them goes through `within`, and what shines far behind them or behind the sea through `drawnBefore`), `aurora.js`, `raked.js` (the ground under the old ship; `murk` in `play.js` is the dust in the air) and `harp.js` (the strings and the golden sea of stars they rise from). Chapter 2 draws in this order: stars -9, crown -8, the glow of the center -7, the hole -3, clouds and sea -2, aurora and strings 1, crowns of suns 2, murk 3 and the ground seen through it 3.5, what shines and marks 4 to 6. `voyage.look('nursery-star', 12)` plays a scene from that second, without the game noticing; `voyage.lookBack()` is the look back at Chapter 1. The Center is written as if its dark lay toward +Z, and `turned` in `map.js` turns it around, because the dark lies ahead there. `cut: true` in a ship's moments puts it there at once; `tests/voyage/steady.test.js` flies every scene and fails if a root jumps or a ship whips around. After changing a scene, repeat the blind test (`DECISIONS.md`). `saves.js` keeps one save a chapter and the `journey` record (scenes seen, the ship Chapter 1 left). `chooser.js` is the choice of chapters and `memories-page.js` the Memories page (`MEMORIES` in `story.js` says who stands where).

**Chapter 3** is in `three/`, loaded only when it is played, and also builds on `rules/core.js`. Pure: `map.js`, `game.js`, `lanterns.js` (the Crossing: which lantern reaches which place around the dead shapes, and taking one back), `stones.js` (the First Husk), `cradle.js` (the Silent Galaxy: when a thread has gone around a group), `end.js` (the clock of the ending: `part` is `far, sinks, free, asks, gives`, and `held` counts the seconds of giving; all its times are `last` in `tuning.js`), `seed.js` (the new seed), `path.js`, `player.js` (the automatic player, which has its own hands), `tales.js` (the three scenes, in Chapter 2's format, plus `parts`: the stages a scene goes through, with a blink of darkness between) and `music.js`, which the conductor asks for this chapter's harmony. `view/` draws it: `old.js` is the ship that carried me, which must match `HUSK` of Chapter 1, and `ending.js` my star and all after it. Every gift goes through `looksOf` in `game.js`, so my ship shows what it still has. The phases `after` and `seed` come behind `fly`; from `after` on the save counts as finished and `kindle` in `index.js` adds a star to the `journey` record, never for a start by address. D may sound only when my star sings (`MISSING` in `sound/conductor.js`); `tests/voyage/three-sound.test.js` listens to the whole chapter for it, and for the silence before. `tests/voyage/three-players.js` has the lazy player, which must fail in every place, and the one that knows only what can be seen. `three.test.js` lets go of Space at every second of the ending.

**How it connects.** `createGame({ save, start })` gives `{ state, step(dt, input), events }`; its top comment has the input. View, sound and words only read `state` and the events of the frame. One unit is one meter, +Y is up, the star lies toward -Z and the dark toward +Z.

**Adding a step or a place.** Put it in `map.js`, its costs in `tuning.js` and its turn in `path.js`; then `tests/voyage/play.test.js` proves that the chapter can still be finished in every order, and `lazy.test.js` that flying straight is not enough in the storm and on the moon. The automatic player is told what comes next, so it can't show that a puzzle can be solved: `seeing.js` plays the moon by sight.

## Rendering rules

These are Explore's.

- One unit is 1 km. Axes are J2000 ecliptic: +Z is north, not +Y. The camera is always at the origin.
- Never put a raw position into an Object3D. Use `view.place`. Attach ship parts as children of one object placed at `flight.state.position`.
- Body axes: +X is longitude 0, +Y is north, -Z is 90° east. This matches `SphereGeometry` with a standard -180° to 180° map. Scale a unit sphere by `radiiKm[0], radiiKm[2], radiiKm[1]`.
- Layers are drawn in order: `universe` (light-years, no depth), `sky` (light-years, no depth), `galaxy` (light-years), `space` (km). Each has its own depth, so everything in `space` is in front of everything in `galaxy`.
- Depth is logarithmic. Custom shaders in `space` and `galaxy` must include Three's `logdepthbuf_pars_*` and `logdepthbuf_*` chunks.
- Output linear HDR. A sunlit white surface is 1.6, so bloom should start above about 2 and the Sun should be far above it. Tone mapping happens once, in the post step.
- The nearest bright star is the only light in `space` (`sunlight.source`), and the picture brightens as it gets dimmer. Don't add others: they would light every planet. Fill light for the ship belongs in its own materials.
- Three.js is 0.188.0 in `vendor/three/`. If you need an add-on, copy that file from the same npm version into `vendor/three/addons/`, keeping its folder.

## Conventions

American spelling. Kilometers and seconds inside; convert only for display with `src/core/units.js`, miles by default. True scale always. Record choices in `DECISIONS.md` and every outside source in `CREDITS.md`.
