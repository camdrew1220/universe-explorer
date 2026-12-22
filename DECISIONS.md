# Decisions

Choices made along the way, and why. Each area writes under its own heading.

## Foundation

- **Stage 1 frame is centered on the Sun, in kilometers.** Double precision gives steps of about 1 mm at Pluto. Galaxy (light-years) and universe (megaparsecs) frames are defined and tested, but nothing uses them yet.
- **All frames share J2000 ecliptic axes, with +Z north.** Planet orbits are flat in this view, and no rotation is needed between levels.
- **The camera is an anchor plus a small offset.** The ship is the anchor. Anything attached to it has no rounding error at all, which matters most in the cockpit.
- **Logarithmic depth instead of reversed depth.** Reversed depth needs a browser extension that we can't count on in Safari. Logarithmic depth works everywhere and covers 10 cm to 10^11 km in one pass.
- **Rendering is in layers, each with its own unit.** Later stages can add light-year layers behind the solar system without overflowing 32-bit shader math.
- **Exposure follows the ship's distance from the Sun**, like an eye adapting. Pluto looks as well lit up close as Earth does, although real sunlight there is about a thousand times weaker. Brightness between bodies in one view keeps its true ratio. The info screen should say this.
- **Trips are computed from elapsed time**, not added up frame by frame, so arrival is exact at any frame rate. Time is never clamped: if the tab is hidden, the trip carries on and catches up on return.
- **Collision checks the whole path of each step.** The ship stops at 2% of the radius above the surface (at least 1 km), about 128 km above Earth.
- **"8:10 to 8:27" for Earth to the Sun is center to center, rounded down like a clock.** At the farthest point the exact figure is about 507.3 seconds, or 8:27.3.
- **Time to arrival is measured to the stopping point**, which is 4.5 radii from the center, or 3 times the outer radius of Saturn's main rings.
- **Pluto uses JPL's older published elements.** JPL has dropped Pluto from the current table, but its earlier version of the same 1800–2050 table includes it. Checked against an independent ephemeris to within 0.01°.
- **Earth and Pluto are shifted off their balance points.** JPL's elements track the Earth–Moon and Pluto–Charon centers of mass, so each planet is placed opposite its moon.
- **Dates after 2049 still work** but go beyond the range JPL states for this table, so accuracy slowly drops.
- **Measured accuracy** against Astronomy Engine in 1990, 2026 and 2045: planets within 0.12°, our Moon within 0.2°, Jupiter's large moons within 1.4°.
- **Moons use mean orbits** with node drift and are labeled Modeled. Locked moons keep one face to their planet and do not turn, because positions are held fixed.
- **Moon list:** our Moon; Phobos, Deimos; Io, Europa, Ganymede, Callisto; Mimas, Enceladus, Tethys, Dione, Rhea, Titan, Iapetus; Miranda, Ariel, Umbriel, Titania, Oberon; Triton, Proteus. Charon is included too, because it is half as wide as Pluto and the two orbit each other.
- **Speeds:** 8 km/s for orbital and 192 km/s for the fastest spacecraft (Parker Solar Probe). Fine control adds 50 m/s, 500 m/s and 2 km/s.
- **`tests/index.js` loads every test file.** Node 22 needs it for `node --test tests/` to accept a folder.

## Worlds

_Nothing yet._

## Flight

- **Autopilot bends around anything in the way.** A route is straight lines joined by arcs that stay about 15% of a radius above the surface. Progress is speed times elapsed time along that path, so arrival stays exact however it bends. If the speed changes on the way, the path stays the same and only the remaining time is worked out again.
- **Autopilot stops on the day side.** It takes the approach side, but swings around by as much as needed to keep the Sun within 65° behind the viewpoint. Arriving at an unlit disk would be accurate but dull. The path is slightly longer and the trip clock includes it.
- **Speed changes at once, with no ramp.** A ramp would make the shown speed wrong for a moment. The sense of push comes from the camera easing back, a slightly wider view and brighter engines.
- **Fine control is Shift**, a tenth of the selected speed with gentler steering, on top of the three fine speeds.
- **Slow, shallow passes slide along the safety limit** (up to 192 km/s and 30° down) so low flight over a planet works. Anything faster or steeper stops there. While sliding, the display shows the real, slightly lower speed.
- **The ship can fly through rings.** Real ring particles are far apart compared with a small ship, and only planets, moons and the Sun are solid.
- **The ship is Imagined**: an original 13 m scout called the Wren, built in code with no outside model or texture. Its engine glow turns violet above light speed purely for looks.
- **Ship lighting is in the ship's own materials:** a dim starlight reflection, light bounced from the nearest world, and darkness when a planet hides the Sun. The Sun stays the only light in the scene.
- **No streaks or dust fly past.** Space is empty enough that nothing would, even at light speed.
- **The cockpit console shows no readouts**, because the interface owns every number.

## Interface

- **One accuracy label, for the look of the world you are at.** It stays on screen at all times, photo mode included. The mark matches the meaning: a full disc for Real data, a half disc for Modeled, an empty dashed ring for Imagined. The info panel then splits size, place and look into separate labels.
- **"Where you are" goes by size, not only distance.** At Jupiter, Io's surface can be closer than Jupiter's. The display names the world being visited (within 10 radii), then the largest-looking one, then "Open space".
- **Arrival time and light-speed time cover the same path**, from the ship to where autopilot stops, so they are identical at 1x. The distance shown is to the target's center. The fact card's "Sunlight gets here in" is center to center, which is the 8:10 to 8:27 figure for Earth.
- **Arrival time uses the real speed while moving by hand**, and the selected speed when stopped, as a preview.
- **The speed selector is split into groups**, and everything above 1x sits on a dashed red line under the words "Impossible: faster than light."
- **Speeds under 1 mi/s are shown per hour** (112 mph, not 0.03 mi/s). Temperatures follow the units setting: Fahrenheit with miles, Celsius with kilometers.
- **Names mark points of light with a thin ring**, never a bigger dot, so nothing looks larger than it is. Moons are named only once they separate from their planet on screen. Names hidden behind a nearer world are not drawn.
- **The destination picker does nothing until you choose an action**, so looking around in it can't cancel a trip in progress.
- **Only the picker and the menu block flying.** The info panel stays open while you fly.
- **The guide moves on when you do what it asks.** It appears once, and Settings can show it again. `?paused` skips it, so automated screenshots stay clear.
- **Years, days and moon gravity are calculated** from the same catalog that places the worlds, and tests compare them with NASA's figures. Moon counts are JPL's as of December 2026 and will go out of date.
- **No blur behind panels.** Browsers redo it every frame over a 3D view, which costs a lot. Panels are nearly solid instead.
- **Fonts:** B612, designed for Airbus cockpit displays, for readings. Jost, in the style of the lettering on the Apollo plaques, for names. Both are in the repo.

## Sky and sound

- **The Milky Way is a real map, not a painting.** It is drawn from Gaia's measurements with the nearby stars removed, so the star catalog can be added on top without counting stars twice. NASA's and ESO's panoramas were blocked, and this one suits a star layer better.
- **All 118,216 Hipparcos stars are included**, down to about magnitude 8 with some fainter. Low quality draws the brightest 9,000 (every star you could see without a telescope), Medium 41,000 and High 118,000. The catalog thins out past magnitude 8, so faint stars are real but not complete.
- **Star brightness is squeezed.** Sirius is really over a million times brighter than the faintest star here, more than a screen can show. The order is always right; the ratio is not.
- **The sky is shown far brighter than your eyes would see it** beside a sunlit planet. A true exposure would leave it black. It does dim when the Sun or a large sunlit planet is in view, and it is at its best on a planet's night side.
- **Stars do not twinkle and do not shift.** Twinkling comes from Earth's air. From Pluto, the nearest star appears to move by only about a hundredth of a degree.
- **Star places are for the year 2000** (J2000 axes). Even the fastest star moves only about 0.1° in 30 years.
- **Sun glare is computed, not taken from the picture**, so it is steady even where the Sun is smaller than a pixel. It uses the exact covered share of the Sun's disk, so it fades smoothly as the Sun sets behind a planet. The streaks are a lens effect, not part of the Sun.
- **Glare is as strong at Pluto as at Earth** because exposure already follows distance. Only the Sun's size changes.
- **Bloom starts at 2**, above any sunlit surface (1.6), so planets stay crisp. It is off on Low.
- **Sound is what you hear inside the ship.** Space is silent, and the info screen should say so. Everything is generated in the browser, so there are no audio files.
- **Each planet has its own scale and key**, and open space has a darker one. The change comes with the next chord, up to 24 seconds later.
- **Engine pitch follows the logarithm of speed**, because speeds here span ten powers of ten.
- **Sound starts at the first click or key press**, as browsers require, and pauses while the tab is hidden.
