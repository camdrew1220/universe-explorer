# Universe Explorer

Fly a small ship through a true-to-scale solar system and out into the Milky Way, in your browser. Every size and distance is real, and the planets are where they are today.

**Play: https://camdrew1220.github.io/universe-explorer/**

![The living tree-ship beside Earth, with South America in daylight](docs/earth.jpg)

You can visit the Sun, all eight planets, Pluto, Ceres, our Moon and 21 other moons. Beyond them are real stars at their measured distances, the whole galaxy to rise above, and hundreds of thousands of other galaxies where surveys measured them. There are no goals and no enemies.

![The whole Milky Way seen from above, with its bar and arms](docs/milky-way.jpg)

After Begin you choose: **Explore**, which this page is about, or **Voyage**, a separate story about a small ship and its light. Voyage has two chapters. The second can be played from start to end, and its pictures and sound are still being worked on.

## First trip

1. Press `O` and choose a world. Pick a Cruise of 10 to 60 seconds, or an exact speed. At light speed the Moon takes just over a second.
2. Press `Enter` to fly there, or use Jump to appear there at once.
3. Press `I` to read about the place and see what is real.

## Out in the galaxy

The Galaxy tab of the destination list has:

- **Stars:** Proxima and Alpha Centauri, Barnard's Star, Sirius, Vega, Polaris, Betelgeuse, Rigel and TRAPPIST-1, with the known planets of Proxima and TRAPPIST-1
- **Clusters:** the Pleiades and Omega Centauri
- **Nebulae you can fly into:** Orion, the Eagle with the Pillars of Creation, Carina, the Crab, the Ring and the Helix
- **The center:** Sagittarius A*, the black hole, bending the light of the stars behind it
- **The Milky Way** from above
- **Three places we made up:** the Cathedral, the Still Sea and the Lantern

A Cruise of 30 seconds is a good way to reach any of them. `Home` brings you back to Earth.

![Inside the Cathedral, an Imagined place of dust pillars](docs/cathedral.jpg)

## Beyond the galaxy

The Universe tab leads out of the Milky Way. On the way, the ship looks back while our galaxy shrinks to one glow among thousands. The galaxies out there are real, at their measured places. Where no survey has looked, a Modeled cosmic web goes on. Places to visit:

- **Real galaxies:** Andromeda with its two companions, both Magellanic Clouds, the Cigar with its red wind, the Sombrero, M87 and its jet, the Antennae tearing at each other, and the Cartwheel. They are built from telescope maps, with their depth Modeled, so you can fly around them.
- **Imagined galaxies:** the Tempest, three galaxies in one collision; the Hearth, an old giant in shells of light; and the Pale Drifter, whose stars trail behind it like tentacles. Each has a second viewpoint inside.
- **The Last Journey.** Visit three galaxies, and something appears.

Hold `Y` for the telescope, which looks at any of them from where you are.

![The Cartwheel Galaxy, seen from above one side](docs/cartwheel.jpg)

## Controls

| Fly | |
| --- | --- |
| `Space` | Go or stop |
| `W` `S` | Throttle up or down. Keep holding `S` to back up |
| `B` | Flip between forward and reverse |
| `1` to `9`, `0`, `-`, `=` | Pick a speed, from left to right |
| `[` `]` | Slower or faster, including fine speeds |
| `Shift` | Hold for fine control |
| `X` | Full stop |

| Steer | |
| --- | --- |
| Up and down arrows | Raise or lower the nose (Settings can flip them) |
| `A` `D`, left and right arrows | Turn left or right |
| Right-drag or Option-drag | Turn the ship with the mouse |
| `Q` `E` | Roll |
| `F` | Face your target |
| `R` | Level the ship |

| Travel | |
| --- | --- |
| `O` | Choose a destination |
| `T`, `Shift`+`T` | Next or previous target |
| `U` | Unselect your target. If autopilot is flying there, it stops |
| `G` | Autopilot on or off |
| `N` | Trip style: exact speed, or a Cruise of 10, 20, 30 or 60 seconds |
| `J` | Jump there instantly |
| `Home` | Fly home to Earth, from anywhere |

| Look | |
| --- | --- |
| Drag | Look around, then the view eases back |
| `Z` | Free cam: the view stays where you leave it while the ship carries on |
| `V` | Keep a world in view while you fly any direction |
| `C` | Chase or cockpit view |
| Scroll | Move closer to the ship or farther away |
| `P` | Photo mode |
| `I` | About this place |
| `K` | Map of the galaxy, with a "You are here" marker |
| `L` | Names on or off |
| `M` | Sound on or off |
| `H` | Help |
| `Esc` | Close |

## Speeds

The speed bar shows the ones that make sense where you are, and the number keys follow it from left to right.

| Speed | Good for |
| --- | --- |
| Orbital speed, 8 km/s (5 mi/s), and the fastest spacecraft, 192 km/s (119 mi/s) | Near a world |
| 1%, 10%, 50% and 100% of light speed | Between worlds |
| 10, 100 and 1,000 times light speed | Between worlds. Impossible, but space is big. |
| 1 million, 100 million and 10 billion times light speed | Between stars. Just as impossible. |
| 1 trillion and 1 quadrillion times light speed | Between galaxies. Even more so. |

At light speed the ship covers exactly 299,792.458 km each second. Sunlight takes about 8 minutes to reach Earth, and so will you.

## How real is it?

A label is always on screen:

- **Real data:** measured positions, properties and pictures
- **Modeled:** based on science, with details filled in
- **Imagined:** made up, inspired by real telescope images

[CREDITS.md](CREDITS.md) lists every source and what is still a stand-in. [DECISIONS.md](DECISIONS.md) explains the choices behind the app.

![Water jets rising from Enceladus, lit from behind by the Sun](docs/enceladus.jpg)

## If it feels slow

High quality is always drawn at full sharpness. On Low and Medium the picture softens by itself when frames come slowly. Settings also has a frame rate limit and “Cooler and quieter”. Add `?fps` to the address to see the frame rate, or `?bench` for a speed test of every major place with results you can copy. The app needs a current version of Chrome or Safari with hardware acceleration on.

## For developers

Plain HTML, CSS and JavaScript modules with a bundled Three.js. There is no build step.

```
node tools/serve.mjs     # run it at http://127.0.0.1:8080/universe-explorer/
node --test tests/       # run the tests
```

[CLAUDE.md](CLAUDE.md) covers the layout, the browser checks and the conventions.
