# Universe Explorer

Fly a small ship through a true-to-scale solar system, in your browser. Every size and distance is real, and the planets are where they are today.

**Play: https://camdrew1220.github.io/universe-explorer/**

![The ship above Earth, with South America in daylight](docs/earth.jpg)

You can visit the Sun, all eight planets, Pluto, Ceres, our Moon and 21 other moons. There are no goals and no enemies.

## First trip

1. Press `O`, choose the Moon, and pick a speed. At light speed it takes just over a second.
2. Press `G` to let the autopilot fly, or `J` to jump there at once.
3. Press `I` to read about the place and see what is real.

## Controls

| Fly | |
| --- | --- |
| `Space` | Go or stop |
| `W` `S` | Throttle up or down |
| `1` to `9` | Pick a speed |
| `[` `]` | Slower or faster, including fine speeds |
| `Shift` | Hold for fine control |
| `X` | Full stop |

| Steer | |
| --- | --- |
| Drag, arrow keys, `A` `D` | Turn the ship |
| `Q` `E` | Roll |
| `F` | Face your target |
| `R` | Level the ship |

| Travel | |
| --- | --- |
| `O` | Choose a destination |
| `T`, `Shift`+`T` | Next or previous target |
| `G` | Autopilot on or off |
| `J` | Jump there instantly |

| Look | |
| --- | --- |
| `C` | Chase or cockpit view |
| Right-drag | Look around |
| Wheel | Zoom the chase view |
| `P` | Photo mode |
| `I` | About this place |
| `L` | Names on or off |
| `M` | Sound on or off |
| `H` | Help |
| `Esc` | Close |

## Speeds

| Key | Speed |
| --- | --- |
| `1` | Orbital speed, 8 km/s (5 mi/s) |
| `2` | Fastest spacecraft, 192 km/s (119 mi/s) |
| `3` `4` `5` `6` | 1%, 10%, 50% and 100% of light speed |
| `7` `8` `9` | 10, 100 and 1,000 times light speed. Impossible, but space is big. |

At light speed the ship covers exactly 299,792.458 km each second. Sunlight takes about 8 minutes to reach Earth, and so will you.

## How real is it?

A label is always on screen:

- **Real data:** measured positions, properties and pictures
- **Modeled:** based on science, with details filled in
- **Imagined:** made up, inspired by real telescope images

[CREDITS.md](CREDITS.md) lists every source and what is still a stand-in. [DECISIONS.md](DECISIONS.md) explains the choices behind the app.

![Water jets rising from Enceladus, lit from behind by the Sun](docs/enceladus.jpg)

## If it feels slow

The picture softens by itself when frames come slowly. If that is not enough, choose Low quality in Settings. The app needs a current version of Chrome or Safari with hardware acceleration on.

## For developers

Plain HTML, CSS and JavaScript modules with a bundled Three.js. There is no build step.

```
node tools/serve.mjs     # run it at http://127.0.0.1:8080/universe-explorer/
node --test tests/       # run the tests
```

[CLAUDE.md](CLAUDE.md) covers the layout, the browser checks and the conventions.
