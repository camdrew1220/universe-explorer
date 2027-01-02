# Decisions

Choices made along the way, and why. Each area writes under its own heading.

## Foundation

- **Stage 1 frame is centered on the Sun, in kilometers.** Double precision gives steps of about 1 mm at Pluto. Galaxy (light-years) and universe (megaparsecs) frames are defined and tested. The galaxy one is in use since Stage 2 (see Galaxy: foundation).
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

- **Real maps wherever a free one exists.** Twenty-one of the worlds use spacecraft photo maps. The rest are generated from what is known, labeled Modeled and listed as stand-ins.
- **The label describes the look at this moment.** It changes from Real data to Modeled when the ship is closer than the map can show, or when the belt overlay is on. The note says why.
- **Maps load by size on screen**, from 1,024 up to 4,096 pixels wide, so the first view is quick and only nearby worlds use much memory. Low stops at 1,024 and Medium at 2,048.
- **Air is true to scale**, which makes it a thin line. Earth's is about 1% of the radius. Its colors come from sunlight scattering along the real path, so sunsets redden on their own.
- **Venus and Titan are drawn at the top of their clouds and haze**, not at the ground, because that is what eyes would see. The ship's safety limit starts above them.
- **Bright and dark worlds are brought closer together.** The order of brightness is always right, but a true ratio would make Enceladus pure white or our Moon nearly black. Contrast is also toned down on maps that were stretched to show detail.
- **Boosted color is toned down.** Many published moon maps show infrared or ultraviolet as color. They are moved toward natural color.
- **The Sun is white and blinding from far away, and a dimmed gold disk up close.** The close view is how solar telescopes show it. Otherwise there would be nothing to see but white.
- **Three things are shown brighter than real, and their notes say so:** Earth's city lights, the jets of Enceladus, and the faint rings of Jupiter, Uranus and Neptune. Saturn's rings are not boosted.
- **Rings cast and receive real shadows.** Both are softened by the Sun's true width in that sky.
- **Ring edges and gaps are measured; the finest ringlets are filled in.** Rings are drawn flat, since the real ones are only tens of meters thick.
- **Eclipses are real.** A world in another's shadow goes dark, with soft edges of the right width. Deep inside the shadow a little light is added so there is something to see, and the note says so. Phobos is in Mars's shadow on December 22, 2026.
- **Distant worlds are points, never enlarged.** Under about a pixel, a world is a point with its real magnitude, on the same brightness curve as the stars.
- **The belts draw nothing by default**, because from any spot in them you would see almost nothing. The optional overlay shows about 54,000 example dots: the main belt with its Kirkwood gaps, Jupiter's Trojans and the Kuiper belt.
- **Phobos, Deimos and Proteus are lumpy.** Phobos uses its measured shape. The other two are modeled around their measured sizes.
- **`tools/worlds/bake-maps.py` rebuilds the maps** from the original downloads. The app does not need it.

## Flight

- **Autopilot bends around anything in the way.** A route is straight lines joined by arcs that stay about 15% of a radius above the surface. Progress is speed times elapsed time along that path, so arrival stays exact however it bends. If the speed changes on the way, the path stays the same and only the remaining time is worked out again.
- **Autopilot stops on the day side.** It takes the approach side, but swings around by as much as needed to keep the Sun within 65° behind the viewpoint. Arriving at an unlit disk would be accurate but dull. The path is slightly longer and the trip clock includes it.
- **Picking a speed changes it at once, with no ramp.** The sense of push comes from the camera easing back, a slightly wider view and brighter engines. Flipping direction and Cruise do ramp, and the display shows the true speed at every moment.
- **Fine control is Shift**, a tenth of the selected speed with gentler steering, on top of the three fine speeds.
- **Slow, shallow passes slide along the safety limit** (up to 192 km/s and 30° down) so low flight over a planet works. Anything faster or steeper stops there. While sliding, the display shows the real, slightly lower speed.
- **The ship can fly through rings.** Real ring particles are far apart compared with a small ship, and only planets, moons and the Sun are solid.
- **The first ship is Imagined**: an original 13 m scout called the Wren, built in code with no outside model or texture. Its engine glow turns violet above light speed purely for looks.
- **Ship lighting is in the ship's own materials:** a dim starlight reflection, light bounced from the nearest world, and darkness when a planet hides the Sun. The Sun stays the only light in the scene.
- **The cockpit console shows no readouts**, because the interface owns every number.

### Second round

- **Reverse is a negative throttle.** Holding S runs down through zero and into reverse without a pause. B flips direction, gliding through zero in about two thirds of a second. After a full stop (X), a jump, a trip or a safety stop the ship is set to fly forward again; a pause with Space remembers the direction.
- **Collision checks the direction of travel, not the nose.** Tests back the ship into every body at every speed.
- **Cruise is a timed trip.** The speed follows the distance to the worlds at both ends, so a planet shrinks and grows at an even pace instead of exploding into view in the last instant. Position comes from the clock through one formula, so arrival is exact. The top speed is several times the average, and the display always shows the real one.
- **Exact speed stays the default** for autopilot. The Cruise length is a saved setting, chosen beside the target, in the destination picker or with N.
- **Nothing but stopping ends a trip.** Speeds, trip styles, settings and marking another world all leave it running. A new trip style takes over smoothly from the current spot; one Cruise swapped for another counts the time already flown, but never squeezes the rest into less than 5 seconds. A speed picked during a Cruise is kept for later.
- **Marking another world during a trip no longer redirects or cancels it.** The button then reads "Go here instead".
- **Keep in view turns only the camera.** Jumping moves the lock to the new world, and arriving somewhere else lets go, because otherwise the new world would be behind you. In the cockpit, if the world goes behind the seat, the view steps outside.
- **A plain drag now looks around, and eases back half a second after you let go.** Steering with the mouse moved to right-drag or Option-drag. A setting swaps the two.
- **Drifting dust is a visual effect, and the info screen says so.** This replaces the first round's decision to show none. The specks follow the logarithm of speed, at most 330 meters a second, because true speed would be invisible.
- **Camera sway only slides the camera and never turns it**, so the ship moves a little on screen while planets hold perfectly still.
- **Reduced motion** turns off dust, sway, the pull-ahead and the wider view. It starts on if the computer asks for less motion.

### Free cam and arrow keys

- **Free cam holds the view still in space, not beside the ship.** The ship can turn, or autopilot can steer, and the picture stays where you left it, with the ship in the middle. In the cockpit it moves with the seat, because the cabin is all around you.
- **Ending Free cam glides back by the shortest way and undoes its zoom.** A jump keeps Free cam on but starts it from the usual view, or the new place could be behind you.
- **Free cam and Keep in view turn each other off**, because only one can aim the camera.
- **In Free cam a plain drag always looks around**, even if dragging is set to steer. A right-drag still steers.
- **The up arrow raises the nose.** It used to lower it, like a flight stick, which Cameron found unintuitive.
- **Flipping up and down is two settings**, one for the arrow keys and one for dragging. The old one only changed dragging. It keeps its saved value and now says so.

## Ship

- **The Samara is the default ship**: an original living tree-ship, about 15 m of hull and 27 m with its roots, grown in code from a fixed seed so it is the same every time. It is Imagined. The Wren stays as a choice in Settings.
- **The hull is a seed that never stopped growing.** Nine strands of wood wind around it and come apart at the tail into roots, so the engines look grown and not attached. A husk opens at the nose around a drop of clear resin, which is the window.
- **The roots are the engines.** They gather when the ship is still, spread and brighten with power, and trail behind a turn. In reverse they curl forward like fern fronds and glow ember orange. Above light speed the glow turns violet, purely for looks.
- **Root movement is worked out on the CPU, 35 points per root**, and sent to the GPU as a small table. It costs little, tests can check it, and roots never stretch.
- **The ship does its own lighting**, because the Sun is the only light in the scene. Shade from the hull and leaves is worked out from simple rounded shapes instead of shadow maps, which would not survive the huge depth range. Wood is kept under half as bright as white, so it never washes out in full sunlight.
- **The camera sits to the ship's right**, so the ship flies at the lower left, clear of the planet ahead (Saturn's rings nearly so) and the speed controls. The Wren uses the same placement.
- **The cabin window is wider than it is tall** and always clears a planet at arrival distance. There are no readouts on the wood, because the interface owns every number. Sunlight really comes in through the window and moves across the wood as you turn.
- **Reduced motion** slows the leaves, blossoms, sap and roots to about a third.
- **Reviewed over eleven rounds of screenshots** with `node tools/ship.mjs`, in sunlight, in shadow, moving, in reverse and from inside.

## Interface

- **One accuracy label, for the look of the world you are at.** It stays on screen at all times, photo mode included. The mark matches the meaning: a full disc for Real data, a half disc for Modeled, an empty dashed ring for Imagined. The info panel then splits size, place and look into separate labels.
- **"Where you are" goes by size, not only distance.** At Jupiter, Io's surface can be closer than Jupiter's. The display names the world being visited (within 10 radii), then the largest-looking one, then "Open space".
- **Arrival time and light-speed time cover the same path**, from the ship to where autopilot stops, so they are identical at 1x. The distance shown is to the target's center. The fact card's "Sunlight gets here in" is center to center, which is the 8:10 to 8:27 figure for Earth.
- **Arrival time uses the real speed while moving by hand**, and the selected speed when stopped, as a preview.
- **The speed selector is split into groups**, and everything above 1x sits on a dashed red line under the words "Impossible: faster than light."
- **Speeds under 1 mi/s are shown per hour** (112 mph, not 0.03 mi/s). Temperatures follow the units setting: Fahrenheit with miles, Celsius with kilometers.
- **Names mark points of light with a thin ring**, never a bigger dot, so nothing looks larger than it is. Moons are named only once they separate from their planet on screen. Names hidden behind a nearer world are not drawn.
- **Names touch their world's edge**, with the same small gap at any size, and keep off the faces of other worlds. Before, the gap grew with the planet.
- **Speeds above 1x are shown as multiples of light speed**, with "Impossible: faster than light." directly below. Miles or kilometers per second are in the line under it.
- **The speed list in the picker is our own.** The browser's drop-down is as wide as its longest line and ran off the right edge of the screen.
- **Arrival time reads "Moving away"** when the ship, flown by hand, is getting farther from its target.
- **The destination picker does nothing until you choose an action**, so looking around in it can't cancel a trip in progress.
- **Only the picker and the menu block flying.** The info panel stays open while you fly.
- **The guide moves on when you do what it asks.** It appears once, and Settings can show it again. `?paused` skips it, so automated screenshots stay clear.
- **Years, days and moon gravity are calculated** from the same catalog that places the worlds, and tests compare them with NASA's figures. Moon counts are JPL's as of December 2026 and will go out of date.
- **No blur behind panels.** Browsers redo it every frame over a 3D view, which costs a lot. Panels are nearly solid instead.
- **Fonts:** B612, designed for Airbus cockpit displays, for readings. Jost, in the style of the lettering on the Apollo plaques, for names. Both are in the repo.

## Sky and sound

- **The Milky Way is a real map, not a painting.** It is the added light of 1.8 billion Gaia stars. The brightest are left out, so the star catalog can be drawn on top without counting stars twice.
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

## Final review of Stage 1

- **Bright worlds are shown a little darker than before.** Icy moons, Pluto and Jupiter were so close to white that their surfaces washed out. The order of brightness is unchanged.
- **Pluto, Io, Dione and Rhea have calmer color.** Their published maps stretch color to show chemistry. Pluto had looked pink; it is really pale tan with dark red-brown patches.
- **Relief guessed from photos is softened on Mimas, Rhea and Charon**, where dark patches had been read as deep pits.
- **The moons of Uranus were generated again**, with smaller craters, rougher ground, wide flat-floored canyons and uneven grooves on Miranda. They are still stand-ins.
- **Enceladus's jets are 44 separate fans plus a faint haze**, spread along the four real cracks at the south pole. Where each jet stands is made up.
- **Clouds and city lights get finer detail up close**, where the satellite picture runs out. The label already changes to Modeled at that point.
- **The ship's engine nozzles have a hot center, rings and vanes**, instead of a flat blue disc.
- **The brightest part of the Milky Way was turned down**, because it outshone the planets in front of it.
- **If frames come slowly, the picture is drawn with fewer pixels** (80%, then 65% of the width and height), and full sharpness returns when it can. If fewer pixels do not help, as on a screen capped at 30 frames a second, the full picture stays. Saved photos are always at full sharpness. This is here because no real graphics card has been measured yet.
- **A map that fails to load is tried again after 2 seconds, then 4, up to a minute**, instead of on every frame.
- **Ceres's temperature range was corrected** to the published measurements.

## Polish round: worlds and sky

- **The Milky Way was made again from Gaia's own catalog** (`tools/sky/`). The earlier picture was half as wide, and its compression showed as grain. The new one is 8,192 pixels across, or 4,096 on Low. No single star counts for more than one of magnitude 14.5, so it looks like light and not dots.
- **Grain is smoothed only where stars are few.** Each spot is blurred just enough to gather about 2,600 stars, so the dust lanes stay sharp and the empty sky stays clean.
- **The Milky Way's colors run from blue-white through cream to amber**, following how blue or red the measured starlight is. There is no green in that range. Its brightness is held down so that planets stand out.
- **Earth's sea reflection is a small path of light on open water only.** It is much weaker than before, and clouds hide it.
- **Earth has a twilight.** The sky keeps lighting the ground for about 12 degrees after sunset. A trace of airglow keeps the night side from being a black hole.
- **City lights are over twice as bright** and come on through dusk. They glow slightly, like a long exposure from orbit. The note says they are brighter than real.
- **Earth and Venus have a faint wide glow around the edge.** Real air is so thin at true scale that it made a hard line about two pixels wide. The glow is an effect, like light spreading in a lens. Earth's note says it is wider than the real air.
- **Venus is shown as ultraviolet cameras see it**: the dark sideways Y, bright polar collars and streaks drawn out by the wind, which turns at different rates by latitude. It is labeled Modeled, and its note says the clouds look nearly blank to the human eye.
- **The brightest ice is held off plain white**, so Mars's ice caps, Pluto, Triton, Europa and Enceladus keep their texture. The order of brightness between worlds is unchanged. Mars's ground was left alone.
- **Blurry parts of Triton, Charon, Pluto and Mimas have made-up fine detail**, chosen by measuring how sharp the photo is at each spot. Sharp photo ground is untouched. Their notes say so.
- **Titan stays a blank orange ball**, because that is what eyes would see. Its day-night line and haze are softer.
- **`tools/worlds/gallery.mjs` makes contact sheets** of worlds and sky, with no ship or interface, for judging looks side by side.

## Polish round: final check

- **The camera now follows a turn as if it went on evenly through each frame.** Before, a frame that ran long while turning shook the view by 1 to 2 pixels. Now it is under a quarter of a pixel (`tools/motion.mjs`).
- **The tree-ship sits a little farther to the left**, so its shield no longer touches Saturn's rings.
- **In narrow windows the camera backs off**, so the ship is smaller and stays above the speed controls, which take two rows there.
- **Saturn's name keeps off its rings**, where it was hard to read.
- **Pluto's tint moved slightly from green to tan.**
- **`?fps` shows the frame rate, small and under the menus.** Safari shows at most 60 even on a faster screen. The cloud computers that test this app have no graphics card, so only a real computer can show whether it holds 60. It is off by default.
- **Frame rate was measured on a real MacBook Pro (M2 Pro, 1512 by 860 window) at Medium.** Every planet and moon holds 120 frames a second, the most its screen can show, and the Sun about 90 from the usual distance. Low over the Sun it was 43, so its shader was made cheaper again: simpler noise bends the pattern, layers stop at the detail that shows, and flames are worked out only where they stand. Its spots moved, but the look is the same.
- **Edges are smoothed once a frame instead of twice, and the check for a hidden Sun runs once a frame instead of in every pixel.** Planets look exactly the same.

## Title sequence: the picture

- **The whole film is one long pull-back at a fixed angle.** Every scene is the same camera at a greater distance, so there is nothing to cut. Begin runs the same road backward, always in 4 seconds.
- **The ship, Earth and the Sun are the game's own, at true size.** That is why the dive can end exactly in the flight view. If Replay intro is used elsewhere, the dive ends wherever the ship was, and a trip under way waits.
- **The pillars are worked out once and kept as 3D textures**, light and shadow included, and only the fine wear on their edges is added while drawing. This gives real depth as the camera passes and still leaves time for 60 frames a second.
- **The pillars are drawn at part of the screen's sharpness and blended with earlier frames.** Dust is soft, so little is lost. Low, Medium and High change the sharpness, the number of steps through the dust and the detail of the textures.
- **Nearly matched, never mirrored.** Pillars stand in uneven pairs around one light at the far end. The symmetry carries the feeling, and nothing forms an arch or a window.
- **The dust is lit by one source, plus newborn stars.** Warm where starlight strikes, blue-green in the far gas, near black in shadow.
- **The story plays once and ends on the title.** The order is blossom, leaving home, galaxy, web, pillars. The first version had the pillars in the middle and repeated forever, so it had no clear end; the second played once but showed the pillars and the crescendo twice. Now they come once, at the end, and stay for as long as the viewer does. Return visits open there.
- **The web's strands become the pillars.** Each strand moves to the stretch of pillar nearest to it in the picture, so they part like a curtain instead of crossing, and stand as bare threads of light before the dust climbs them. The return to the first blossom is gone.
- **Begin still dives back through everything:** pillars, web, galaxy, home, in 4 seconds.
- **At rest the camera still drifts**, a little out and back every 64 seconds, so the pillars keep their depth.
- **The title waits rather than skipping.** Shaders and textures are prepared behind the first scenes. If one is late, the picture holds where it is and small movements go on.
- **It opens from black over about 1.4 seconds**, which also hides the first loading on return visits.
- **With reduced motion the camera stands still in the cathedral**, only the light breathes, and Begin fades through black into the game.
- **All of the title's textures and shapes are freed when the game starts.** Replay intro builds them again.
- **It is original.** The pillars, galaxy and web are generated in the browser from features seen by Webb and Hubble. No image was used.

## Title sequence: critique rounds

- **The pillars were laid out again as five clear pairs**, each lower than the last, with far less twisting. Height and a straight aisle do more for the feeling than extra shapes did. The nearest pairs stand almost in the dark, so the eye goes to the light.
- **A second cluster, out of sight above, sends light across the aisle.** Its shafts are worked out once and kept with the other 3D textures. A burst of rays around the far light was tried and dropped: it looked like a poster, and close to a religious symbol.
- **The thin spires are worn to points and leaning**, because two rounded ones beside the light looked like a gate.
- **Newborn stars sit in hollows they have blown for themselves**, so their glow has a shape instead of a red blur.
- **The cloud floor has a gap below the light and a torn underside.** Begin sits over the dark gap, and nothing looks cut flat from outside.
- **The web is now made of strands, not blurred dots.** Two places are joined only if no third is nearer to both, which gives a web and not a tangle. Each strand first ended on a limb of the ship; since the pillars became the finale, each ends on a pillar.
- **Galaxies stream past between our own and the web**, or that second would be empty.
- **Dawn glows along Earth's edge** for a few seconds, warm near the Sun and blue beyond. Only the film adds this light; the game's Earth is unchanged.
- **The pillars never use more than a set number of pixels** (0.62 million on Medium), so a large window stays smooth.

## Title sequence: words and music

- **The title is set in Marcellus**, whose letters follow Roman ones cut in stone. It keeps its shape over bright dust where thinner faces broke up. The words sit above the middle so the ship keeps the center to itself.
- **Leaving early is called Skip; Begin comes only with the title.** A dim Begin during the film did not say that there was more to see. Skip is small and faint, fades out as the title appears, and Begin takes its place and brightens over about ten seconds until the story has ended. Both do the same: they dive to the ship from wherever the film is.
- **Light reaches the middle of the title first and spreads to both ends**, and leaves the same way in reverse.
- **A soft pool of shade fades in with the title**, so it reads over any background without a visible box.
- **Play from the beginning appears once the story has ended**, in the corner above the sound button and dimmer than Begin. The picture fades out and the story starts again. With reduced motion it is not offered.
- **A click anywhere begins**, not only on the word Begin. Only the sound button and Play from the beginning are left out. The words, Skip and Begin included, follow the timeline.
- **On the title screen, sound starts only when asked for:** the sound button, M or Begin. Elsewhere any key or click still starts it. Turning sound off there is the same setting as Mute, so it stays off in the game.
- **The title music is never scheduled ahead.** Each frame it asks which chord and loudness belong to that moment of the picture. It can start halfway, wait while a scene holds, and stay on the last scene for any length of time. It thins out at the web, is fullest as the title appears, and then its four chords turn slowly.
- **It is in D major, the key of Earth's flight music.** The dive gathers on an unresolved chord and opens into D as the ship appears, and the flight music comes in underneath on the same chord.
- **The echo takes about ten seconds to fade.** It is eight delays that feed one another, which starts instantly and needs far less memory than a recorded echo that long.
- **The choir has no words and no samples.** Three slightly different voices per note pass through the resonances of a throat, opening from "oo" to "ah" as the cathedral rises.
- **With reduced motion, the cathedral's four chords turn slowly for as long as you stay**, and Begin is a gentler swell.
- **Replay intro always plays from black**, also for people who have seen it, unless reduced motion is on.

## Galaxy: foundation

- **Each star, nebula and region has its own frame in kilometers**, and open space uses frames centered on whole light-years. One frame for the whole galaxy would round positions to about 30 km near the center, which shakes when you stand beside a star. Now it is about a meter anywhere, and closer still beside a place. The ship changes frame by itself. The change moves nothing by more than about 35 km, where the nearest thing is light-years away, so it cannot be seen.
- **A trip between two frames is worked out from both ends**, each half in the frame of its own end. So a Cruise to a star 26,000 light-years away still stops at the exact viewing distance, and exact speeds stay exact.
- **There is no switch from a sky picture to 3D stars, because the stars are always 3D.** Each of the 118,216 stars sits at its measured distance and its brightness is worked out from there. From Earth that gives the same sky as before: compared picture by picture, the average difference is under 0.0004 of 255.
- **Distances come from Gaia for 108,942 stars and Hipparcos for 9,066**, whichever is more precise, corrected for Gaia's known offset. Dividing one by a parallax goes badly wrong when the error is large. So where the error is over a fifth of the parallax, the app uses the most likely distance given how stars are spread through the galaxy (Bailer-Jones 2015), and never one that would make a star brighter than any known. Those 4,096 stars, about 3%, are marked as estimates in the file and the info panel says so.
- **Gaia's map fades into a 3D model between 120 and 2,500 light-years from home.** The map is a picture that is right only from here. The model is set to about the same brightness from here, so neither end of the fade stands out.
- **Stars that no catalog lists are filled in around the ship, but only ones too faint to see from Earth.** That way the sky from home is all real, and the space between known stars is not empty when you leave.
- **The label in open space** is Real data near home and Modeled past 20 light-years, where filled-in stars begin to show.
- **The Sun turns from a disk into a star** between 300 and 600 times the Earth's distance. Other stars turn from a point into a true-size disk as they reach about a pixel. Nothing is enlarged.
- **The picture adapts to the brightest star nearby.** Beside a dim red dwarf the ship looks as well lit as it does near Earth. Between the stars the ship gets a faint glow from the direction of the galactic center, or it would be black.
- **New speeds: 1 million, 100 million and 10 billion times light speed**, on keys 0, − and =. At 1 million, the nearest star takes 2 minutes 14 seconds. At 10 billion, crossing to the center of the galaxy takes 84 seconds. All are marked impossible.
- **Engine glow, sound and dust give most of their range to speeds up to light speed**, then climb more gently to the top. With an even scale, everything we can really build would have looked almost still.
- **Places can be listed before they can be seen.** A record without `drawn` is hidden from the destination list, names and collisions, so unfinished places never show on the live site.
- **Pictures for a place load only when the ship comes near or heads there**, and are let go when it leaves. The galaxy model is prepared in small steps a few seconds after the page opens, so the first view is not slower.
- **Replay intro brings the ship home first.** The film starts and ends beside Earth.
- **The far side of the galaxy is where Imagined regions go**, because dust and distance hide the most from us there.

## Galaxy: stars and the Milky Way

- **The disk of the Milky Way is painted once as a map from above**, with old stars, young stars, glowing gas and dust kept apart. Each frame then looks through a thin cloud built from that map. This is what lets one model work from above, from the edge and from inside. The bar, arms, ring and dust lanes follow measurements. Where each cloud lies is made up, and the note says nobody has seen the galaxy from outside.
- **Bright single things are drawn as points on top:** young clusters, pink star-forming gas and red giants around the center. They keep the picture crisp where the cloud is soft. The map decides where they may show. Very near ones fade out, because a soft ball up close looks like a mistake.
- **The 160 globular clusters around it are real**, each at its measured place. Fewer are known on the far side, because dust hides them.
- **Inside the galaxy, dust reddens light less than it really does.** The true amount made the whole sky orange.
- **Other stars look the way telescopes would show them, not as the eye would.** All would look white. Color comes from the measured temperature and is made deeper, as with the Sun. How bright one star's face looks beside another keeps its order, not its ratio.
- **Each star behaves like its kind.** Red dwarfs have spots and flares. Betelgeuse has a few giant cells and an uneven outline. Vega is flat, with hotter poles, and points one of them at Earth. Hot stars have no spots, only a pearly, slowly moving face with bluer edges.
- **Sirius B and Proxima are tiny, and stay so.** Nothing is enlarged.
- **Planets of other stars always keep one face to their star**, as expected so close in. So each has a permanent day, night and ring of sunset. The rest is Imagined, but respects how much light each one gets: lava on TRAPPIST-1 b, seas on e, ice on h.
- **Proxima's planets may be on the wrong side of their orbits.** We found no published dates that fix where they are today, so the note says it is an estimate. Barnard's Star has planets too, which are not included yet.
- **The Pleiades are 1,131 real stars.** Even Gaia's distances are off by several light-years for the faint ones, which would stretch the cluster into a cigar pointing at Earth. So each star is put at its most likely distance, given Gaia's figure and the size of the cluster. The blue dust is real, but its depth is filled in.
- **Omega Centauri shows 17,557 real stars and up to 220,000 filled in**, out of about ten million. The rest are a glow that is added up exactly.
- **Autopilot arrives at Omega Centauri from outside the galaxy**, with the Milky Way spread out below it. Straight in front of the bright disk the cluster was hard to see. At the Pleiades it arrives with the bright side of the Milky Way behind them.
- **Low, Medium and High change** the sharpness and steps of the galaxy's clouds, the number of single points, and the number of filled-in stars.

## Galaxy: flight, interface and sound

- **A long Cruise spends its time where there is something to see.** A trip to another star is nearly all empty, so with one even rule the first planet and the last star flashed past in a second. Now the way out, the first stars moving, and the arrival each get a fair share, and the empty middle is hurried. The solar system is crossed more slowly than open space, all the way out to about Neptune. Trips inside the solar system fly exactly as before.
- **Autopilot chooses where to stop.** Planets are seen from their day side, stars with their companions and the Milky Way behind them, and nebulae from Earth's side, because that is the side we know. A place can name its own best spot. The ship curves in over the last stretch, looking at the place, and only if that way is clear.
- **The Milky Way itself is a destination**, from above, at an angle that shows the bar and arms. Far above the disk, a trip that leaves the galaxy looks back at it, or there would be nothing on screen but black.
- **Go home is always a Cruise**, with your own length or 30 seconds. At light speed it could take thousands of years, which is not what the words promise.
- **For a very long trip the destination list offers a 30-second Cruise**, for that trip only. It does not change your trip style, so exact speed stays exact.
- **Search looks through both tabs**, whichever is open.
- **Names of far places give way to each other.** From outside, every star near home falls on one spot, so only the nearest or the target keeps its name.
- **Light from home** appears past a fifth of a light-year. The year is no more exact than the distance deserves: past 100 light-years it says "about", and it is rounded more the farther you go. Events are only ones that historians and archaeologists agree on, each worded to be true for its whole span. It can be turned off.
- **The map is off until asked for** (`K`). It draws the same model the ship flies through, seen from the north, with four sizes from the whole galaxy to the nearest stars. Clicking a name sets it as the target, and nothing moves until you choose to go.
- **Entering an Imagined region says so in the middle of the screen** for a few seconds, and the label stays on screen for as long as you are there. It says it again on every visit.
- **Music has a mood for each kind of place, not one for each place:** open space, blue, sunlike and red stars, clusters, nebulae, dead stars, the galactic center, outside the galaxy, and Imagined regions. A new mood waits 2.5 seconds, so flying past something does not change the music, and then blends in.
- **The Cathedral plays the title's own four chords** on the same organ and choir, slower and quieter.

## Galaxy: nebulae, black hole and Imagined

- **Every nebula is a block of 3D dust and gas, not a picture.** It is worked out once when the ship comes near, a few slices per frame, together with how much starlight reaches each point through the dust. That makes shadows, shafts and glowing edges cheap to draw. The title's cathedral works the same way, and its lessons are reused, but the code is new because the title's is made for one fixed path.
- **Telescope pictures guide the clouds where good ones were within reach**: Hubble for Orion and Carina, Webb for the Pillars, the Crab and the Ring. The picture sets how bright each line of sight is, and a model spreads that light over depth. Lines of sight meet where the ship arrives from Earth's side, so the first view is sharp and looks like the real thing. From the side you see the Modeled depth. The label is Modeled, and each card says which part is measured.
- **Depth follows what is published where there is something to follow**: Orion is a bowl open toward us, the Ring a barrel seen along its length, the Helix two tilted rings, the Crab a thick shell of filaments around a fog, and the pillars lean toward the star cluster that carves them.
- **Colors are the usual telescope ones**, and they are brighter than eyes would see. Real nebulae are faint even from inside, so the app is honest about that in its notes and shows the telescope's view.
- **The picture dims as you enter a cloud**, as an eye would adapt, and dims further beside the Crab Pulsar.
- **The Pillars of Creation are a place of their own**, inside the Eagle Nebula, because they are only 5 light-years tall in a cloud 60 across, and most people will look for them by name.
- **The black hole bends the real scene.** The picture drawn so far is looked up along the true path of the light, for a hole that does not spin, from a table made for the ship's distance. Light from outside the screen comes from a small map of the whole sky. The hole is at true size: 15 million miles across.
- **The disk is much thinner and calmer than in films.** Gas there is so thin that you can see through it. One side is brighter because it is moving toward you. Its glow is translated from radio waves, and it moves at its true speed: about half an hour for one turn at the inner edge.
- **We arrive 15 degrees above the disk**, where its far side shows bent up over the shadow. From Earth we look at it from nearly above.
- **The Crab Pulsar is shown as if in a long exposure.** Thirty flashes a second would be a strobe on screen, which is unsafe and unpleasant, so the beams show as the two cones they sweep out.
- **Three Imagined regions, each with one idea.** The Cathedral is tall, warm and close: a grand version of the title's, with two rows of pillars, up to 58 light-years tall, along an aisle you can fly down. The Still Sea is flat, cold and endless: a floor of cloud in long waves under a low blue cluster. The Lantern is round, glowing and torn: shell within shell of dust and light around two stars. They are 43,500 to 52,000 light-years from us, behind the center of the galaxy.
- **Up is the solar system's up in the Imagined regions**, so the ship is level in them.
- **The work in each frame is capped by quality level**, so a large window costs little more than a small one. See “Sharpness and smoothness”.

## Galaxy: final review

- **Trips between stars swing wide around the Sun and other stars**, by 100 star radii if there is room and less if not. In December the center of the galaxy is behind the Sun, so the ship used to skim the Sun in a single frame, which looked like a flash. Trips inside the solar system fly exactly as before, so their times have not changed.
- **The view gets used to a bright star over 0.3 seconds**, instead of at once. A jump still adapts at once.
- **The ship arrives closer to Orion and Carina, and just inside the Cathedral's door.** From outside, the Cathedral is a dark shape in black space. From the door it is what it was made to be. The Still Sea is seen from low over its waves.
- **The three Imagined regions were lit again.** The Cathedral has warm light from the far end, cool shafts from above and a low side light, so its towers have shape on every side. The Still Sea got combed sheets of blue dust above it. The Lantern's middle shells became torn dust that light escapes through. Before, all three were softer and flatter.
- **Dust is bent and drawn out by a wider pattern**, because plain noise gave even lumps that looked like cauliflower.
- **The Milky Way from outside has clearer arms, bar, dust and pink gas** than an exact exposure would show. That is a telescope-style picture, like the nebulae. Near the center the view dims, or everything would be one flat beige glow.
- **Speed was an estimate, not a measurement** (it has been measured since: see “Sharpness and smoothness”). No real graphics card was at hand. On the build machine, which draws in software, each new scene was timed against the title's cathedral, which takes 9.5 to 12 ms a frame at Medium on a MacBook Pro (M2 Pro). By that measure the heaviest clouds need about 11 or 12 ms at Medium, inside the 16.7 ms that 60 frames a second allow. The Milky Way from outside and the Pleiades had no limit on pixels, so they got one. If frames still come slowly, the picture softens by itself.
- **Nothing in a nebula, region or black hole loads until the ship is near or heading there.** The first page load fetches only their names and places.

## Sharpness and smoothness

- **Clouds are drawn over several frames, at the screen's full sharpness.** Following every line of sight through a cloud takes far too long for one frame. Before, High followed 0.9 million and stretched the result to fit. Now each frame follows about 1 million lines, aimed at different spots each time, and adds them to a picture kept at full size. While the ship moves, that picture moves along with it. While it holds still, every pixel collects lines of its own for one or two seconds. The nebulae, the Imagined regions, the Pleiades' dust, the black hole's disk and the 3D Milky Way all work this way.
- **Moving again changes nothing by itself.** The first frame of a move starts from the finished picture. Parts of it that no longer agree with what the new lines find are pulled toward them, so nothing smears or trails. Measured in Orion, the Crab, the Cathedral and the Milky Way, the first moving frame differs by about 0.1% from the one before.
- **A finished picture is not drawn again until something moves.** On a MacBook Pro (M2 Pro) at High, Orion then takes 10 ms a frame instead of 41. The black hole's gas turns, so its disk is still drawn in every third frame.
- **Empty space is skipped.** A small map made with each cloud says how far it is to the nearest dust or gas, and lines of sight leap over the gap. They also stop once dust hides the rest, and nothing is followed outside the part of the screen the cloud covers.
- **High never lowers its resolution.** Low and Medium still draw fewer pixels when frames come slowly.
- **Heavy places settle at an even 30 frames a second on High.** A frame that needs 25 ms is shown for one refresh of the screen, then two, then one, which shudders. When that happens the app draws an even 30, and tries for more again after a few seconds. Places that reach 45 or more are left alone.
- **Loading is cut into small pieces.** The one-second slowdowns came from doing something large at once: baking a cloud, handing a large planet picture to the graphics card, getting a long shader ready, or laying out 220,000 stars. Pictures are now unpacked away from the page and handed over in strips. All heavy work waits in one line, takes a small share of each frame, and pauses while the graphics card is busy.
- **A place gets ready when you pick it**, not when you leave or arrive. Its long shaders draw a single pixel first, because a graphics card finishes preparing a shader the first time it uses it.
- **What you leave is let go.** Clouds already were. Planet pictures now are too, once the solar system is out of sight, and they come back on the way home.
- **The page's picture is opaque and has no depth of its own**, so the browser does not blend it with anything. Clearing depth is skipped where no layer needs it. Both help most at Saturn, where these fixed costs are most of the frame.
- **The frame limit is 60 at first.** It draws every second refresh on a 120 Hz screen. Frames carry the real time since the last one, so trips take exactly as long at any rate.
- **Cooler and quieter draws 30 frames a second and follows fewer lines through clouds.** They take longer to become sharp, and end up just as sharp. It is off at first.
- **Behind the menu or the destinations the view runs at 30, and at 20 while another window is in use.** It does not stop, because it may still be in sight. Moving the mouse over it is enough to wake it.
- **`?bench` measures the real app** instead of a special scene: every major place, turning and at rest, and two trips. It lifts the frame limit while it runs. Safari shows at most 60, whatever we do.

## Stars and interface

- **A star's glare has the star's own color, worked out from its temperature, and is as bright as before.** The Sun's glare is unchanged. Hot stars look the same as they did. Cool stars are golden to orange, as their temperature says. For a while their color was made one and a half times as strong, but the wish was for real colors.
- **Betelgeuse's glare is a deep orange-red, deeper than its temperature alone would give.** Only its glare changed; its white-hot middle and its surface up close did not.
- **Very bright light is limited by its brightness, not separately in red, green and blue.** The old way turned the glow of every bright star toward white or yellow.
- **Saturn's shadow on its rings has a trace of light in it, about 3% of white.** The shadow falls exactly where it did. In reality it is lit only by the planet's dim night side and looks black, which read as a missing piece. The note for Saturn says so.
- **Brackets and names go around what can be seen, not around a circle from the catalog.** A few times a second each nearby nebula or region is drawn once more, very small, and the box around its light and dark dust is measured. So they still fit if a cloud's look changes. About 1% on each side is left out, so one faint wisp does not stretch them.
- **From inside a cloud, or if part of it is out of view, the last whole view is kept.** Brackets larger than the screen are not drawn.
- **The black hole's brackets fit its shadow**, which is 2.6 times wider than the hole because its gravity bends light. Saturn's and the Milky Way's fit the rings and the disk. The Pleiades and Omega Centauri have a second, smaller size for this (`seenLy`), because their outer stars are too few to see as part of them.
- **At a nebula, the black hole or an Imagined region, only names that belong there show, and your target.** At stars and star clusters the other names stay, because they help you find your way.
- **The target panel is hidden while the destinations are open.** They have the same trip buttons. On wide screens the list uses the space.
- **The display stays up while you hold still.** For a while it faded after 4 seconds without input, but Cameron wants the buttons and names there while the picture sharpens. Photo mode is the clean view, so the setting is gone too.
- **A target can be unselected**, with the ✕ beside its name or U. That also lets go of Keep in view, and stops autopilot if it was flying there. A trip to somewhere else carries on, because only stopping ends a trip.

## Clouds and the Milky Way from far away

- **Every nebula and region has a wide, faint cloud around it.** Before, each one ended where its 3D block ended, so from outside it looked cut out. The faint cloud starts at its edge and reaches about two and a half times as far, in long uneven wisps. It is lit by the light that really leaves the cloud, so shadows and shafts carry on into space. In the real nebulae it is Modeled, like the rest of their depth: such clouds do lie in larger, fainter ones.
- **It is drawn as a small picture, smoothed when it is laid over the screen**, because it is far too soft to need more. It is drawn again only when the camera moves. By the number of steps it adds about a tenth to the work of the cloud itself. That has not been measured on a real graphics card.
- **Clouds come apart toward their outside.** Dust breaks into thinner and thinner wisps, more on one side than another, and glowing gas lasts longer than dust. The views on arrival were compared before and after, so that no tower or light seen from there was lost.
- **Dark sides are no longer black.** Weak starlight from behind or below gives the back of Orion, Carina and the Eagle, and the undersides of the Cathedral and the Still Sea, some shape.
- **The Ring narrows toward its ends**, which are torn. From the side it used to be a tube, because the picture was carried straight through it.
- **Brackets ignore the faint cloud**, and fit the nebula itself.
- **The streaks in the Milky Way came from its map.** The galaxy is painted from above, and every spot of it stood up as a curtain of light. Clouds now wander sideways as they rise, so no curtain forms. Clouds within a few thousand light-years also have finer detail and more contrast.
- **Pink clouds come in families:** one great cloud with small bright knots strewn along the arm, or a small one alone. Some stretches of an arm blaze and others are nearly bare. Scattered evenly, they looked like beads on a string.
- **The fine pattern near Orion's center had three causes.** The noise was read along the cloud's own axes, so its repeats lined up. A ray that skipped empty space landed on the edge of a cell, which drew faint straight lines; it now lands on a step it would have taken anyway. And the grain of thin gas was a regular weave; in Orion it is now bent, as the grain of dust already was.

## Clouds up close and inside

- **A second, finer pattern takes over beside the ship.** A cloud is kept as a 3D block, and up close its smallest pieces were many times larger than a pixel, so everything turned into fog. Now four layers of detail follow, from folds a few light-years long to threads a hundredth of that. The finest come in last, as the ship gets near. They are worked out for each picture, so they need no memory.
- **Gas gathers into sheets and threads, with open space and a little dark smoke between.** Even fog adds up to a flat, pale color however fine its grain is. Only gaps give it shape.
- **Dust has a surface up close.** It is thicker there than from far away, creases are dark, and lines of sight slow down where they meet it. Pillars show folds instead of a blur. The ship keeps a small clearing around itself.
- **Telescope pictures only give the color up close.** They have nothing finer to show, and stretching them made streaks. The detail beside the ship is Modeled, as the labels say.
- **Layers of noise are turned in different directions.** They used to repeat along the same lines, which caused the straight rays in the Crab and the Ring and the fine grid in Orion.
- **The Crab's bright rings are gone from its blue center.** Chandra does see such rings around the pulsar in X-rays, but as even ellipses they looked like a mistake. The pulsar's wind is now a torn disk and two thin jets, and the blue fog has fibers.
- **The Helix and the Ring come apart into comet-shaped knots.** Hubble found thousands in each, with tails that point away from the star. Their number and size follow those pictures, and where each one is is Modeled.
- **The Lantern has a heart:** a thick torn ring of dust around its two stars, and two bells of thin gas that open from it. Its shells hold back more light, so their outer sides are dark and the tears glow.
- **Stars inside clouds differ more in size, brightness and color**, and one in nine is a cool orange giant. In Orion the brightness of each star is still Hubble's, and its color is Modeled.
- **This costs speed inside clouds.** On the build machine, which has no graphics card, a frame inside takes 1.4 times as long as before in Orion and about twice as long in the Crab, the Cathedral, the Helix and the Ring. It has not been measured on a real graphics card. To stay near 30 frames a second, a quarter fewer lines of sight are followed there. While the ship rests the picture becomes just as sharp, in about two seconds, and then costs nothing. If it is too slow, lower `near` in a recipe: the fine detail then starts closer to the ship.

## Beauty and sharpness: final review

- **Every nebula and region was compared on High with the version before this round**, from far away, on arrival, very close, inside, and from behind or below, and the weakest were worked on first.
- **The Ring and the Crab show what the telescopes saw.** The pictures were sharp, but their light was spread over so much depth that it blurred as soon as the ship was not exactly where the telescope would be. It now lies on thin crumpled skins: the near and far side of the Ring's barrel, and veils inside the Crab. Which side a part lies on is Modeled. From the side, where a picture would smear, it gives only the color and 3D threads give the detail.
- **The bright middles of Orion and the Crab are held back, and small contrasts in them are raised.** They were white or pale blue fog. Now you can see folds, loops and bays there, and the Trapezium stands out.
- **Gas hangs in threads and torn sheets, with dark gaps between.** Fog adds up to one flat color along a line of sight, however fine its grain is. This is worked out once with the cloud, so it costs nothing in each frame.
- **Color and contrast are finished in the last step** (`vivid` and `punch` in a recipe). Red and blue-green gas on one line of sight add up to gray, which telescope pictures correct in the same way. The faint cloud around each nebula is left out of this, so it still fades softly.
- **The Eagle has a blue-green hollow inside a red wall, and Carina a pale blue heart inside gold and red**, in the order oxygen and hydrogen really glow. Two of Carina's evenly spaced fingers are gone, because they looked like a comb.
- **Light in thick dust is added up exactly.** Before, a long step through a bright cloud counted too much light. That made sparkling dots on the Pillars, and a golden, molten look.
- **Dust beside the ship mixes round lumps with fibers.** Lumps alone looked molten, and fibers alone looked like fur.
- **Orion's back glows in a few places where stars are being born.** It was a plain dark cloud. Such stars are really there, but where these stand is Modeled.
- **The Still Sea has young stars hanging under it.** From below it was a flat dark sheet, and is now a ceiling of lit folds. Lines of sight across it take up to twice as many steps, because most of them skim along the waves, and with fewer its far towers broke up into grains.
- **The finer block inside Orion, Carina, the Eagle and the Lantern no longer shows its outline.** It did not come apart toward its outside as the large one does, which left a faint straight frame around Orion's middle. Now it does, and each line of sight changes over at a place of its own.
- **A quarter fewer lines of sight inside clouds stays, also on High**, because it cannot be seen. At the Cathedral and the Pillars, a turning picture differs from the settled one by 1.7 to 1.8% with either number.
- **This round costs almost nothing in speed, except at the Still Sea.** Counted on the build machine without a graphics card, a frame there takes about 40% longer on arrival and 12% longer up close, and the Crab takes the same as before. The other places were not timed.
- **The Helix is less even**, so it looks less like an eye: its rings bulge, thin out and brighten along their way.

## Fix round before Stage 3

- **The ship's roots no longer depend on a texture that changes in every frame.** In Safari they could vanish while the rest of the ship stayed. That texture was the one thing only the roots and their lights used. What went wrong with it is not proven, because it never happened in the browsers on the build machine, including one with Safari's engine. The roots now arrive as plain vertex data, as the leaves always did.
- **The ship looks after itself.** Once a second the graphics card is asked whether any pixel of the hull and of the roots was drawn. If only the roots are missing, twice in a row, their data is sent again, and after that their shader is rebuilt. `tools/roots.mjs` breaks them on purpose and checks that they return. `?bench` says if they were ever missing.
- **A still picture gets sharp from the middle outward.** The middle fifth of the screen is finished first, because people look there. The rest follows, part by part.
- **At rest, frames may take longer.** Each frame also has work that has nothing to do with clouds, so a few long frames finish sooner than many short ones. They stay under about 75 thousandths of a second, or the ship itself would stutter.
- **The camera's gentle drift ends sooner after a turn.** It went on for up to 5 seconds after stopping, too slowly to notice, and nothing can settle while it lasts.
- **`?bench` waits up to 10 seconds** and gives two times: when a cloud looks sharp, and when nothing more is added to it.
- **The Sun's slow turning was mostly the order of the test.** The graphics card slows its clock when there is little to do and takes a few seconds to speed up again. `?bench` measures turning first. Timed one after the other on a MacBook Pro (M2 Pro), turning and still cost the same. The frame was too heavy for a slow start, so it was made lighter: 12.2 to 7.8 ms at 3024 by 1720.
- **The Sun's long streamers are kept in a picture**, by angle around it and angle away, and renewed a few rows in each frame. Working them out for every pixel took 5 ms. No pixel differs by more than 1 step of 255.
- **At the Pillars, stepping back to where dust begins now happens within the same step.** On a graphics card one more turn of the loop costs far more than one more look. Thin dust that could not be seen no longer causes it, and behind other dust the steps grow sooner.
- **Where frames take longer than 36 ms, each one follows fewer lines of sight while the view moves**, down to 60%. The kept picture gathers them from many frames, so more and quicker frames look as sharp, and motion is more even. Together, a turning frame at the Pillars went from 55 to 37 ms. A still picture always gets all of them.
- **A faster version was dropped.** It also let steps grow in front of the dust. That was 10% quicker, but thin tips of the pillars dissolved, which only a comparison at full size showed.
- **The random start of each line of sight now moves sideways from frame to frame.** When it stayed in place it lined up with where the lines look inside each pixel, and bright edges kept a fine weave.
- **The Cathedral's haze is made of fine threads.** Around the other clouds the haze is a small, smoothed picture. Here what lies behind the pillars is drawn as sharp as the pillars, with threads bent by larger threads. It is about as bright as before. What lies in front of them was halved, because it only blurred them. This adds about 4 ms a frame there.
- **The Still Sea's underside is torn instead of hanging in points.** The points came from one regular pattern. Wide bays and small tears of different sizes now decide where it ends, and it thins out before it does.
- **No brackets around a target you are inside, or one that fills more than 85% of the screen.** Their corners would only hang at the edges. The name stays.

## Universe: foundation

- **The galaxies come from DESI's first data release** (CC BY 4.0), whose group catalog also holds the redshifts of earlier surveys, plus the NGC and IC catalogs for the bright ones over the whole sky. 347,614 and 9,950 are kept: all that would be brighter than magnitude 16.5 (11.7 where DESI did not look). More would only add points too faint to see.
- **Redshifts are turned into present-day distances** with Planck's 2018 numbers. Near galaxies have distances measured by other means, because their own motions hide the expansion. Galaxies in groups and clusters get the group's distance and a little depth, or each cluster would look like a finger that points at Earth.
- **Where surveys have not looked, a Modeled web goes on.** It comes from a small gravity simulation of a block 1.3 billion light-years wide, which repeats. Its galaxies have the counts and brightness that surveys find, and crowd together about as much as real ones (1.2 to 1.4 times too strongly, depending on the distance). The title's web was not reused: it is a picture made for one path, and this has to be right from everywhere.
- **No Modeled galaxy stands where a survey would have seen one.** Each part of the sky has its own limit, so the real and the Modeled parts meet without a seam.
- **The universe is a layer of its own behind the stars**, in light-years, without depth. The map of the Milky Way is now added on top of it instead of covering it.
- **Which galaxies to draw is worked out for a region around the ship, not for each frame.** The list holds for some millions of light-years, and the next one is ready before it ends. Both show the same galaxies where they overlap, so nothing pops.
- **The eye adapts.** Near a bright galaxy the others are faint points, and in between they come out by the thousands. This makes the space between galaxies feel dark and huge, and leaving ours feel like opening your eyes.
- **One galaxy is drawn in full at a time.** Each costs as much as the Milky Way. The rest are cards with a shape, tilt, color and dust, and one melts into the other in under a second.
- **Andromeda is the worked example.** It is in this chapter anyway, and only a real case shows whether the format works. Matching it to telescope pictures, and its companions, come next.
- **On the way out the ship turns to watch the Milky Way.** It turns back when a third of the time is left. Without this the best moment of the trip would happen behind you.
- **A Cruise spends more time where our galaxy shrinks.** On a 30-second trip to Andromeda that part takes about 8 seconds.
- **The drifting dust thins out to a trace between the galaxies.** Streaks everywhere made the emptiest place there is look busy. It also streams the right way now when the ship flies backward on a trip.
- **1 trillion and 1 quadrillion times light speed.** The second crosses to Andromeda in a thirteenth of a second and the Virgo cluster in under two. The steps between speeds are wide out there because no place needs the ones between: a Cruise fills them.
- **The speed bar shows what suits the place:** nine speeds near worlds, five between stars and five between galaxies, plus the one chosen and those that suit the target. The number keys count from the left, so `1` is always the slowest on offer.
- **The expansion holds still**, as planets do. The info screen says so. Light from home uses the real history of the expansion: light from 32 billion light-years away has traveled for 13 billion years.
- **The resolution now changes before a frame is worked out.** On Low and Medium it used to change halfway, so everything was drawn at the wrong size for one frame, which showed as a flicker.
- **Known limits:** galaxies of the Modeled web repeat every 1.3 billion light-years, which only shows on a map. Beyond about 2 billion light-years nearly all are Modeled. Andromeda's depth, and where its single clusters are, are filled in.

## Universe: flight, interface and sound

- **The telescope is held, on Y.** Holding zooms and letting go returns, so nobody gets stuck looking through a straw. A button in the top bar keeps it on for people who cannot hold a key.
- **It frames what is near the middle.** The place closest to the center is brought to the middle and enlarged until it fills about 60% of the view, up to 5,000 times. Without this the target would drift out of view, because a hand on a mouse is not steady at that power. In empty sky it stops at 12 times.
- **It moves nothing.** The scale stays true; only the lens changes. It gathers more light as it zooms, as a real one does, so faint galaxies and stars come out. Planets get the exposure that suits the sunlight there, or Neptune would be black.
- **Flying there from the telescope is a 30-second Cruise** when the exact speed would take more than half an hour.
- **It sees places as they are today**, like the rest of the app, and not as old light would show them. The planets of other stars are left to their star when both would land on the same spot.
- **Light from home goes back to the birth of Earth.** Each line holds for the whole time it covers, so it is true anywhere on the way and not only at the galaxies. At the distances in the records, light reaching Andromeda left 2.5 million years ago (early stone tools), the Antennae 69 million (the last few million years of the dinosaurs) and the Cartwheel 414 million (plants no taller than a finger, first small animals on land). A test compares these with the records.
- **Farther than Earth is old, it says so:** no light from Earth has come that far yet. That is true at all three Imagined galaxies, and is a better fact than any event.
- **The oldest stone tools are given as "early humans" from 2.8 million years ago.** Older finds exist, from 3.3 million, but nobody knows who made them, so they get their own words.
- **The Cartwheel's first land animals** use the younger of two published ages for the oldest air-breathing fossil. Older, less certain finds are allowed for: the line covers 428 to 408 million years.
- **The map now reaches from the nearest stars to all we can see.** The wide views show only measured galaxies, in a thin slice, or the threads would drown in what lies above and below. It opens on the closest view that shows both the ship and our galaxy.
- **Small galaxies and viewpoints are listed beside their large neighbor**, as moons are beside planets.
- **A viewpoint inside a nebula or galaxy counts as where you are** once the ship is close to it. Before, arriving at the Duel said "The Tempest", and at the Pillars "Eagle Nebula".
- **The notice for Imagined places comes once per galaxy**, not again for each viewpoint inside.
- **Music:** the Tempest has a low drone that beats, in a dark scale, and the Duel the same, lower and faster. The Hearth is an organ whose chords sink like embers. The Pale Drifter has high glass over a chord without a third, so it never settles. Real galaxies share the music of our own.
- **Between galaxies there are no chords**, only two or three single notes and then silence. At the edge there are one or two, quieter, with up to 20 seconds of nothing. They are picked by chance and none of the last three comes again, so no tune forms.
- **At the edge the display goes after six still seconds** and returns with the mouse, a key or a scroll. It stays while a panel is open.

## Universe: Imagined galaxies

- **Three, and none is a disk.** The Pale Drifter (5.2 billion light-years away), the Tempest (8.4) and the Hearth (11.2). Surveys have mapped nothing there in detail. Each was put where the Modeled web suits it: the Drifter in a rich cluster, because only a cluster's hot gas can strip a galaxy; the Tempest in a small group, where galaxies meet slowly enough to merge; the Hearth alone in a void, because it has swallowed its neighbors.
- **The Tempest was simulated, not painted.** Three disks of stars and gas clouds pull on each other for 435 million years (`tools/imagined/`, the method of Alar and Juri Toomre from 1972). The tails, the thin threads in them and the loops around the middle all come out of that. Painted noise looked like noise.
- **Red walls stand where the gas of two galaxies is equally strong,** since that is where they push against each other. In Stephan's Quintet such a wall is larger than the Milky Way.
- **The jets wind up because the black holes turn,** not for show: two of a billion Suns each, 15 light-years apart, circle once in 20,000 years, so gas at nearly the speed of light makes a turn about every 16,000 light-years. Close to the black holes the same jets look straight, which is right.
- **The Duel does not show the black holes themselves.** From the viewpoint each is far smaller than a single pixel, and enlarging them would break the rule of true scale. What shows is what they do: rings of dust lit from inside, the cones of light that escape, and the wide disk with a gap swept clear, as ALMA has seen around young double stars.
- **The Hearth's shells follow how real ones form.** Stars of a fallen galaxy pile up where they turn around, in turn on either side of the middle. So the shells are caps along one line, and one in five came from elsewhere. Each is worked out exactly where a line of sight meets it, so its edge is sharp from any distance.
- **The Drifter's bell is five nested veils of old stars.** Real jellyfish galaxies are disks with ragged tails. Its symmetry is the made-up, unsettling part, and its card says so. The tentacles fork the way the ship's roots do.
- **Arrivals reveal by distance, not by time.** The Drifter's tentacles and the Hearth's shells come out as the ship nears, as they would for an eye getting used to the dark. A clock would have forced the picture to be drawn anew the whole time and kept it from getting sharp. Through the telescope, from far away, they show only their brightest parts.
- **Known limits:** nothing moves, because none of it would in a lifetime. Dust inside the Tempest is soft right beside the ship.

## Universe: real galaxies

- **The maps come from telescopes, the depth from us.** Each galaxy is turned until we look straight down on it, using its measured tilt, and the picture is kept as a map of its dust, young stars and gas. The app then builds light and dust around that map in 3D. From Earth's side it matches the photograph, and from any other side it still has depth. Where one side can only be guessed, the note says so.
- **Different light for different things.** Infrared (WISE, Webb) shows where dust is, ultraviolet (GALEX) and blue where young stars are. A plain color photograph mixes these up, and tilting it would only have given a flat, tilted photograph.
- **The Magellanic Clouds are made of real stars.** 26,000 and 9,000 of their brightest, from Gaia, stand where they are on the sky. Only how far in front or behind each one is, is Modeled. The Small Cloud is long in depth, as its pulsing stars show.
- **The Cigar has two pictures in one.** From Earth's side its red wind is Hubble's. As you fly around it, it turns into a Modeled wind along the same two cones, because a picture seen from the side would become streaks.
- **The Sombrero and M87 are made from measured numbers.** They are so smooth that their profile says it all, and the ring of dust, the jet and thousands of star clusters are added.
- **The Antennae are two tilted disks that cut into each other,** with one tail curving toward us and the other away, as in simulations. The tails are traced from a deep survey. They reach much farther than Hubble's picture, which is why the galaxy looks small at first.
- **The Cartwheel's companions are drawn too,** in the plane of the wheel, because nobody knows how far in front or behind they are.
- **Distances** are the newest measured ones, not always the ones in old press releases: the Antennae 69 million light-years, the Sombrero 31.1, the Cartwheel 420. The records are the only place that holds them.
- **From home each galaxy has its own small portrait,** taken inside the app from Earth's direction (25 KB for all eight). Before, a general recipe drew a spiral with the right tilt, so the Cigar and the Antennae looked wrong. The full picture takes over through the telescope or on arrival, and the change can't be seen because both show the same thing.
- **Nothing is drawn twice.** Gaia's map of the sky already holds both Magellanic Clouds, so near home they are left to the map, also through the telescope. All others are left out of the catalogs.
- **Inside our galaxy no other galaxy is built in full,** except through the telescope or at the start of a trip there. So nothing that was built before gets slower.
- **Glows fade out before their block ends.** The Sombrero's halo and the Cartwheel's middle ended in straight lines at first. `fade` and `leap` in a recipe give a round glow all the room it needs, while the slow part of the drawing stays inside the disk.
- **Clouds of glowing gas are thin, torn sheets at different heights,** in the Magellanic Clouds above all. As thick layers they turned into streaks when seen from the side.
- **Known limits:** none of it was timed on a real graphics card. In software on Medium, the Magellanic Clouds and the Cigar take about as long as the Milky Way, and the others less.
- **They are shown brighter than the eye would see,** and the notes say so. Our own galaxy's dust still hides them where it really does.

## Universe: the ending and the way home

Replaced by The Last Journey, at the end of this file. The place, its galaxies, the painting and the shape of the fall live on in it.

- **The edge lies toward the Hubble Deep Field**, the small patch of sky in Ursa Major where Hubble found thousands of galaxies in 1995. It is as far as the oldest light we see has come from: about 45 billion light-years today. The way back also comes in high over the Milky Way's disk, so the whole of it is seen on the way home.
- **On arrival it is an ordinary place.** A loose group of about 365 galaxies, much like the one we live in, with 15 large ones set by hand so there is something to look at on every side. Nothing stands in front of the way home. It is labeled Modeled; being there is Imagined, and the card says so.
- **The threads of the web can be seen there, and only there and on the trips to and from it.** Each galaxy is joined to the nearest brighter one, which gives a river system: small streams run into larger ones, and the largest meet where clusters are. A first version drew the gas as fog, and it looked like a nebula. The real threads are far too thin and faint to see, so the card calls them Modeled.
- **What is too far to shift is painted once** onto the six sides of a cube around the resting place, and costs almost nothing after that. The ship can sit there for hours without the fan starting.
- **The oldest light is a dim red glow with ripples about a degree wide.** Real eyes would see nothing, because it is microwaves now, and the ripples differ by one part in 100,000. Both are made visible, just barely, and the card says so. It comes up slowly over the first 48 seconds, as eyes do in the dark.
- **Home cannot be pointed out.** Turning around shows more galaxies and the same glow. A mark would break the quiet, and not finding it is the point.
- **The ship drifts by itself when nobody steers,** at a pace that shifts the nearest galaxies over minutes, and turns once around in half an hour. The blossoms breathe about once in ten seconds. Its other light is turned down, so that the ship is not the brightest thing there is.
- **It turns the right way up long before it arrives**, so that nothing moves at the end but the galaxies.
- **"Go home" from there is a fall of 42 seconds along its own path** (`src/flight/fall.js`), and not a Cruise. The distance shrinks by the clock, so every second shows as much as the one before, whether it crosses a billion light-years or the orbit of the Moon. It is one curve from start to finish, with no cut and no change of scene.
- **It ends with an eclipse and then a sunrise.** The ship comes in on Earth's night side with the Sun straight ahead, so Earth covers it first. The Sun then comes up over the morning side, with city lights below. The side is moved if the Moon is in the way. The ship stops about 2,000 miles up, nearer than autopilot does, so that the horizon fills the view.
- **Skipping lands just before the sunrise**, because that is what the way home is for. Skipping again ends the trip.
- **Only from beyond about 27 billion light-years.** From anywhere nearer, "Go home" is the 30-second Cruise as before.
- **Known limits:** the threads around the ship on High take some seconds to paint; on a direct jump they fade in after the galaxies. Very near threads are left out, because up close they are only streaks.

## Universe: final review

Six rounds of looking at every galaxy on High from far away, on arrival, from three or more sides and up close.

- **Single stars everywhere.** Most galaxies looked right from Earth and like fog from the side or up close. Now up to 15,000 stars are scattered through each disk, as densely as its map has light there, so it is seen to be made of stars.
- **The Cigar's wind is made of threads** along its two cones, from any side. From Earth's side they step back, because Hubble's picture already shows the real ones.
- **The Antennae's tails are twisted ribbons of streams** that grow out of the disks, instead of smooth tubes that began at them.
- **The Cartwheel has dark space between its spokes again.** Webb's picture holds a thin haze there, and from the side it had added up to a solid white board. The haze is thinner now, the wheel is slightly rippled, which is Modeled, and the picture is dimmer from the side.
- **Repeating noise fades to its average when far away.** On Andromeda its repeats had shown as a weave.
- **The Tempest:** its hearts had looked pitted, because its dust was made of loose clouds. There are now two rings of dust that cross each other, as in Centaurus A. The jets had looked like coiled springs. They are still wound close to the black holes, but then the threads fall behind at different rates, the galaxies' gas bends them, and they fray and end in a faint cloud.
- **The Pale Drifter's tentacles have fine silk around them,** and the Hearth's streams can be seen.
- **The edge has one great galaxy close by,** so the eye has somewhere to rest and something to measure the depth against. Great threads stand out more and small ones less, which leaves darker space between them. The ship's own light is lower, and the simple ship now dims too and catches a little of the galaxies' light, so it is no longer a black shape.
- **The way home ends over city lights when there are any.** Of the paths on the morning side, it takes the one with the most of them in view. When dawn is over the middle of the Pacific, there are none to choose.
- **On arrival at the Cartwheel the display says so.** Its best viewpoint is so far out that it had said "Open space".
- **`?bench` visits every galaxy, viewpoint and the edge,** and flies home from there. It takes several minutes longer than before.
- **Checked:** every leg of Earth, Andromeda, the Pale Drifter, the Tempest, the Hearth, the edge and home was filmed frame by frame, and none has a visible cut.
- **Known limits:** nothing was timed on a real graphics card or seen in Safari. The Duel is probably the slowest place, because it draws two pictures at once. M87 is plain, as in real photographs. Up close the Cigar's disk is murky.

## The Last Journey: foundation

It replaces the ending. The edge is no destination any more: nothing names it, and one symbol leads to it.

- **What counts as a visit:** two seconds beside a galaxy, stopped or steering, not on a trip past it. Nine count: Andromeda, the Cigar, the Sombrero, M87, the Antennae, the Cartwheel, the Tempest, the Hearth and the Pale Drifter. The Magellanic Clouds, M32 and M110 are small companions, and the Domes, the Duel and Beneath the Bell are viewpoints, so they do not.
- **The setting "Unlock it now" is the same as having earned it.** The symbol still shows only outside the Milky Way.
- **The symbol is a thin ring with one warm light on it:** the horizon of what we can see, and home. It sits alone above the speeds. The first time it grows out of a point with rings that spread from it, and it keeps sending out a ring now and then until the mouse has been on it.
- **One schedule for every start.** After about 12 seconds the ship is equally far along wherever it began, so the music and the pictures fit every time. From the Tempest or the Hearth the straight line to the edge would lead back past home, and the galaxies would grow younger and then older again. So from more than a billion light-years out the ship first heads straight away from home, then bends.
- **It steps aside for a galaxy in its way,** and faces straight away from home while the wall grows, because that is where the wall is nearest.
- **From beyond 36 billion light-years it begins at the wall.** There is nothing left to travel through.
- **On the way out galaxies are few and far too large.** They stand at true distances and look the way galaxies did when their light left. But the ship crosses a billion light-years a second, and at true size every one of them would be gone in a hundredth of a second. So about one in 100 million is drawn, hundreds of times too large. The info panel must say so.
- **The wall is a sphere around home,** 160 million light-years short of where the ship comes to rest. From far off it is a faint glow straight ahead that widens. The real one is microwaves and looks the same on every side.
- **The ship slows down among the galaxies just as the mist opens,** so the large spiral stands ahead before the turn begins.
- **Home sinks into a glow that comes up around it.** The warm point stands alone first, then reddens and spreads, and the same light as the wall's closes over it.
- **"Go home" is the fall only in the stillness.** From Andromeda a way home through darkness and first stars would make no sense, so there it stays the 30-second Cruise.
- **Skipping goes through a short dark,** never through a jump that can be seen. Leaving the window slows the story to a stop, and coming back sets it going again.
- **With reduced motion** eight still views follow each other on the way out and eight on the way home, with slow fades.
- **The threads no longer show during the flight,** and at the place itself only the strongest are left, at about a quarter of their light.
- **The view the player had is kept.** Whoever starts in the cockpit stays in it.
- The pictures of this first version were replaced: see “The Last Journey: pictures”.

## The Last Journey: music, ship and controls

- **The music has no schedule.** Like the title's, it says which notes sound at any moment of the story, so it stays right when the story waits, skips or stops at still pictures. It is played by the title's organ, choir and glass.
- **One high A stands for home.** It is the title's first note. It sounds as the last familiar galaxy slips behind, comes back when home hangs in view, sinks step by step as home does, and returns quietly in the stillness.
- **The wall opens on a chord that does not settle.** The answer, the title's own last chord, comes only at sunrise. After that everything falls away to the one note the title begins with.
- **The engine goes silent within 13 seconds** and is heard again only while the view over Earth is held. An engine would spoil the dark.
- **The third galaxy brings three soft notes** along with the symbol, so it is noticed without a message.
- **Blossoms fall asleep one by one on the way out,** half closed, and all breathe together, ten seconds a breath. Near home they wake one by one from the crown, each with a small flare, and the last at sunrise. The note for home swells with the same breath.
- **On the fall home the ship does not work hard.** Its roots stay soft and green instead of blazing violet, so the blossoms are what shines.
- **The simple ship has no blossoms,** so its lamps dim and breathe.
- **The display in the stillness is a quiet one:** where you are, Go home, Photo, Sound, Settings and Help. Speeds, targets and names of galaxies mean nothing there. I and P work without calling it back first. The mouse pointer fades after three seconds.
- **The telescope is off during the journey,** because it finds places and names them.
- **Leaving the window fades the music out** along with the story, and coming back brings both back.
- **Reduced motion fades from the eclipse to the sunrise,** instead of falling toward Earth in between.
- **The place is called "Beyond the Oldest Light",** because the point is that there is no edge. Its card has a line each for what is real, Modeled and Imagined.
- **Fixed on the way: the simple ship was black everywhere beyond the galaxy.** The light it gets from the nearest star had numbers too large for the graphics card. Past 100 light-years the light now stands nearer and is as much weaker.
- **Known limits:** nobody has listened to the music on real speakers yet; its loudness is measured by `tools/sound.mjs`.

## The Last Journey: pictures

- **The wall is one cloud with a front and a back.** The ship flies into it, through it and out of it, and after the turn looks back at the very same cloud. That is what says “home is behind the wall” without a word. Three separate pictures (wall, mist, glow) could not.
- **The cloud has a measure of its own.** The ship slows down ten-thousandfold while it crosses, and no cloud could keep its shape through that. So `crossing.js` says how deep in it the ship is, at a pace the eye can follow. The true distances still rule everything else.
- **Home hangs in a gap that closes.** The gap is dark, so one warm point is all there is to look at. Then the point reddens and the cloud closes over it. The cloud is dim while home shines, and brightens as it goes out.
- **The wall is seen coming for half a minute.** Its ripples are drawn at every size at once, so they keep growing toward the ship however far away it still is. It is brightest where it is nearest, straight away from home, which follows from its true shape.
- **A little mist drifts between the camera and the ship,** or the ship would look cut out and pasted on.
- **Three herds of galaxies on the way out.** The ship speeds up from millions to a billion light-years a second. Each herd is sparser and larger than the one before, so they pass at about the same pace. They are drawn 350 to 6,500 times too large, which the card says in words. This replaces the “hundreds of times” above.
- **What they look like follows their redshift.** Spirals and old round galaxies up to a redshift of about 1; then clumps, chains, tadpoles and pairs that tear at each other; small red dots from about 4; the first stars, each in a bubble it has burned into the gas, from about 10; nothing beyond about 20. No galaxy is seen among the first stars, and nothing at all for some seconds before the wall fills the view.
- **Young galaxies are blue, not red.** Their light reaches Earth reddened, and telescopes translate it back. The same is done here.
- **The place beyond is a rich group instead of a loose one,** with 21 large galaxies set by hand. About 130 more stand along the last of the way in, so that there are galaxies to see the moment the mist parts. They are left out once they lie behind the ship, because home has to hang there alone.
- **The threads are barely there:** far fewer, twice as wide, without fibers and without purple.
- **When home returns, waves of its light cross the sky,** one with every breath of the ship. From any view they come from home's side.
- **The way back leads through the gap,** which has become a tunnel with home at its end.
- **Known limits:** nothing was timed on a real graphics card or seen in Safari. While the gap closes the cloud is a little soft, because it changes in every frame; it sharpens as soon as it is still.

## The Last Journey: final review

Seven rounds of pictures, from Andromeda, the Tempest and the Cartwheel, out and home.

- **Large galaxies stand between the ship and the wall.** Around home the view was nothing but cloud, so it could not say where the ship was. Now four galaxies hang in front of it: the ship is among them, the wall is behind them, and home is behind the wall.
- **The wall fades toward the sides of the view** and is brightest around home, so the eye goes there first.
- **Home sinks more slowly.** It reddens while the gap closes, and its last light glows through the cloud. Before, the gap was empty for a moment and looked like a black hole.
- **Inside the wall there is near and far.** Farther clouds are deeper in color and the shadows are red-brown, instead of one plain cream.
- **The wall opens sooner and wider.** The cloud is gone by about 70 s, the large spiral stands a quarter nearer, and the turn begins 1.5 seconds later, so there is time to look. The turn passes a pair of galaxies.
- **In the stillness the wall pales within half a minute but never goes.** Someone who has looked around can still tell which way home lies. When home returns, it does so through a gap in that same cloud.
- **On the way back home stays in sight** as one warm point until the Milky Way takes its place. It used to go out ten seconds before.
- **The eye adapts sooner at the start,** once the last galaxy is out of view, so the first seconds are full of distant galaxies.
- **Reduced motion stops at better moments:** at the first stars themselves, and inside the wall where it has shape.
- **No mist drifts through the cockpit.**
- **?bench plays nine stretches of the journey** at their own pace. They have no time at rest.

## Voyage: Chapter 1, the playable rough version

- **Its own page load.** `?voyage` starts Voyage instead of Explore, and leaving loads Explore again. The browser then frees all memory by itself, which no amount of careful clean-up would match, and Explore's code does not need to know about Voyage.
- **Rules without pictures.** The whole chapter runs in Node, so tests play it to the end in seconds: in all six orders, clumsily, after minutes of random keys, and from saves made at every great moment.
- **Its own simple ship.** The Samara is far more detailed than the story allows at the start (a seed with two leaves). Phase 2 can grow the real one from it.
- **Heavy, but never sluggish.** Steering takes hold in about a sixth of a second, while the path of the ship slides after the nose. The weight is in the slide and the lean, not in a delay.
- **Few keys.** The mouse or the arrows steer, W or the mouse button flies, S slows and rests, Space gives, and Shift and E come with the parts that need them. S is new to the brief: resting at a shelter needs a way to stop.
- **One key gives to everything.** What is near and ahead is chosen by itself. At a shelter the same key pours light into a bud, so growing feels like giving.
- **Each shelter can strengthen one part once.** That leaves a choice, and nobody can grow everything by waiting.
- **Mercy.** Each time the light runs out it drains 15% more slowly, up to 80%, until something new wakes. Nobody is told.
- **The star asks for what you have.** Giving all but a last spark is enough if the ship was at least about half full, so it always takes nearly everything and never asks for more than a ship can hold.
- **A finished storm calms** to a quarter, so crossing it again on the way elsewhere is easy.
- **The gleam leads to the next step** in this place, or else to the place the ship is facing, so any order works without a map.
- **Lightning strikes a little ahead** of the ship and glows for more than a second first, so it is always seen and can be avoided.
- **Placeholders:** all shapes, the clouds and light, the music (slow chords on the title's instruments) and every sound.
- **After Cameron's first play (2026-12-26):**
  - Nothing that looks like it wants light may ignore it. The ship in the ice still needs four frozen blossoms, because Cameron liked that step once it was clear. But each blossom now sends light to the ship and lights some of its flowers, and a ship that is given light too early passes it on, in sparks that fly to the blossoms still asleep. The ship in the storm no longer waits for the third shelter. The two seeds no longer wait for the garden, but the moon needs all three.
  - Everything that sleeps and can be woken has the same slow, warm heartbeat, seen from far away. The frozen blossoms looked like any other ice, so each also stands in a tall thin ray of light. When nothing has been woken for a while, a few sparks fly ahead toward the next one.
  - Beside a sleeping lost ship the words about Space come back until one has been woken.
  - While a lost ship remembers, my ship is held, the camera steps away to the side, the rest of the world goes dark and the song starts over. Before, all of it could happen behind the player's back. Giving again shows it again.
  - A shelter can be rested in from everywhere around it. Only 48 m counted before, so S inside the arch did nothing.
  - S stops the ship within a second and opens its roots and leaves, so the key always shows something. While resting, light streams in from the arch.
- **After Cameron's second play (2026-12-26):**
  - Resting felt like a trap: it pulled the ship to the middle of the shelter, turned it toward the way on and ignored steering, while the arch swung around to follow the ship. Now the ship stops where it is and turns freely, and W ends it.
  - A sign at the top says “Resting”, whether light is still flowing in, and that W flies on. It shows every time, because it describes what is happening and is not a lesson.
  - Steering used to pick the part to grow. Now a tap of Space picks the next one and holding it grows it. The press that woke a shelter must be let go first, so nothing grows by accident.
  - Light got a meter, which replaces the rule against meters; numbers are still out. It was a gold ring around the ship at first (see below).
- **After Cameron's third play (2026-12-26):**
  - The ring around the ship was too much. A small gold bar in the bottom left corner replaced it. It is always there, because something that comes and goes draws the eye.
  - Every arch stands in one fixed direction (`FACES` in `map.js`) and frames the way on from there. Before, a sleeping arch turned with the ship to frame the gleam, which looked as if it fled. Resting settles the ship a little in front of the arch.
  - Being full only chimes when the ship came to that shelter with less than 60% of its light, and only once a visit. Light still flows in near an arch, silently.
  - The two scenes from the past were an outline of light that faded into the wreck, and meant nothing. Now each is a story of about half a minute with its own camera: the ship alive, what it could have done, what it chose, and how it became the wreck. The world of that time replaces my ship and the present on screen. They are scripts in `echoes.js`, so tests can check that a scene ends exactly as the wreck and that nothing flies through ice. The first time, the last spark then crosses to my ship and grows the new part. A replay can be left with W.
  - The Sinking Star looked like one more planet. It is now a fire with a rough edge, flames, embers and dark plates that spread; it beats once it can take light, and the light I give burns gold where it lands and spreads from there. The words about Space also come back beside it.
  - The ship inside the star was a faint shape for a moment. Its fire now thins like a shell, so a dark ship as large as the star stands against a bright inside for about nine seconds. The arch next to the star burns away in the blaze, because it stood right in front of the view.
  - The galaxy was seen through the dead star, because the sky was drawn without depth. It now rises from behind the star's edge, and only then does the gleam move on to it.
  - In reduced motion a scene is a few still views instead of a moving camera.
- **After Cameron's fourth play (2026-12-26):**
  - The Dark Moon's story did not come across. The garden now remembers too: half a minute in which its star rises, the shells open, young ships leave and the star fades. It plays when the garden is lit, so the player knows what the two closed shells are before giving them light.
  - The seeds stand on the ground side by side, inside the ring of open shells, and wait for each other. Only when both have light do they nearly open and go out, one after the other. This is watched from the side, with my ship beyond them. Everything on the moon dims with them and their last sparks become my blossoms, so it reads as a loss and not as something the player did wrong.
  - The picture blinks to that view instead of flying there, because a camera crossing the garden would pass through its flowers.
  - A few words beside each part say what it does, while choosing and again as it grows. Without them the upgrades meant nothing. This allows more text than before, but only about what the ship can do.
  - The wave (E) makes everything still asleep within reach glow for 7 seconds, seen through whatever is in the way. The next step of the story always answers, from any distance. If nothing has woken for 75 seconds, the words about E come back.
  - A hidden flower strengthens one part of the player's choice for no light, right where it stands. It is not a shelter: a ship that runs out of light does not come back to it.

## Voyage: the ship, Give, the scenes from the past and the last blaze (Phase 2)

- **One plant for all ships.** My ship, the wrecks, the ships in the memories and the one inside the star are made by the same code from a seed. A memory can therefore end as exactly the wreck in front of me, and my ship is visibly one of them.
- **Not the Samara.** Explore's ship is finished and stays as it is. Mine must begin bare, so it is a closed bud of nine strands with two leaves, and everything else grows out of that. Only the bark texture is shared.
- **Growth is on the graphics card.** Each part knows when it is born, so growing costs nothing extra, runs smoothly between two levels, and everything new is full of light for a moment.
- **Each upgrade has its own shape and says how it is.** Roots carry light at their tips when they push. Leaves flutter with speed. Shield scales open in calm places and close in storms and heat, and a veil of petals made of light shows what they hold off. The number of open blossoms is how much light is left.
- **Give is a heartbeat.** Light leaves the heart of the ship in slow beats (`give.beats`) and runs along a braid to what takes it. A few of my petals tear loose and go along, because it costs something. Letting go does not cut it off: the last of it still arrives. Everything around grows a little darker meanwhile, and the star dims where I touch it, or my light could not be seen against its gold.
- **The storm's scene starts higher.** The two ships used to fly the first seconds inside the storm world, so the opening was a dark screen. They now come over its brow, and the dark pours over it behind them. A test keeps ships and camera above the ground.
- **The shield in that scene is a flower,** because that is what the ship gives up for it.
- **The light that ship in the rings nearly gave** reaches out twice as far as before and is drawn back, so that the choice can be seen.
- **The garden's shells are lined with silk,** and light from within shines through where they are thin. The two seeds glow like a hand held in front of a lamp and show the small ship in each.
- **The last blaze has its own camera.** My ship used to stand right in front of the ship inside the star. It is now small and low, and the star stands over it. The fire opens in holes with burning edges instead of turning transparent, and the light inside streams from the ship. Its petals drift past mine when it goes out. All times are as before.
- **Narrow windows** see the scenes with a wider lens instead of from farther away, because that put the storm world in front of the camera.

## Voyage: music, sound, words and the title choice

- **The music is the lost ships' song, too slow to notice.** Every place harmonizes the same eight notes eight times slower, so the tune is there from the first minute, and a player who later hears a ship hum it may feel they already knew it. A separate theme would have hidden nothing.
- **It never resolves.** The last two chords lean toward the missing note and leave it out. The rule against D now covers the harmony, the bells and every sound effect while the song waits. A test plays the chapter and checks every note.
- **Each part of the ship brings its own players:** roots the bass, leaves the harp, the shield bowed strings, blossoms the chimes. So growing can be heard, and no two orders sound the same. As light runs low they leave one by one.
- **Written as numbers, played by the browser.** Nothing is a recording: the instruments are computed at the start in about a quarter of a second (10 MB), so nothing has to load and nothing needs a license.
- **Sounds bend to the chord of the moment,** so giving light, waking a flower or striking ice always fits the music.
- **The scenes' music follows their named cues,** not seconds, so changing a scene keeps them together. The ship in the storm starts to sing when its shield opens, because that is its choice.
- **At the end my own ship hums the song,** once and slowly, after the star has gone dark. It is the only time, and it stops where the others stop.
- **Sound starts by itself when Voyage is opened from the title,** if the browser allows it, and otherwise at the first key or click.
- **The poem comes up word by word,** at about the pace of reading aloud. A whole line appearing at once read like a caption.
- **Voyage's words are now really set in Marcellus.** A rule of Explore's had won until now, so they appeared in its display typeface.
- **The pause menu has sliders for music and sounds and a list of keys,** only those that already do something. The words that teach a key come once, and someone who returns after a week needs them again.
- **The choice comes after Begin, and Explore is chosen already.** Enter twice, or Begin and one click, still leads to Explore. Skip and a click anywhere also lead to the choice, so nobody misses Voyage. Esc goes back.
- **The two lines:** “The real universe, at its true size.” and “A story about a small ship and its light.” They say what each is and leave the story alone.
- **Explore is otherwise unchanged.** Its audio only gained `fadeOut`, which the title uses on the way to Voyage. “Back to the title” in Voyage's menu loads the page without `?voyage`.

## Voyage: the five places

- **One light and one material for each place,** so a single glance says where you are: red light through dark wood, pale gold through clear ice, violet clouds lit from inside, black glass with only my own light in it, and a dying fire. Shapes alone had left them looking related.
- **The shell is cut, not modeled.** The cracks are holes made in the shader, so their edges are ragged at any distance and have real thickness. It is close and dark, and the brightest thing in it is what comes in from outside.
- **The rings have depth from three sizes of ice:** blocks to steer around, small pieces that slide past, and gold dust. Blocks are clear with pale faces, so they are seen against the dust and against the dark.
- **The storm is real clouds with volume,** not a painted ball. Lightning lights the towers around it, not the whole sky, so its place and distance can be read. The towers sink when seen from afar, so the star stays free in the view from the Husk.
- **Clouds are drawn at half size with fewer steps than Explore uses,** and not refined at rest. The storm is the hardest part to fly, so quick controls win there.
- **The moon has no light of its own.** Its ground mirrors only lamps, in thin bands of color like oil on water. Waking the garden is then the moment the moon is seen for the first time.
- **What can be given light stays plain:** sleeping things keep their glow and their free space, and nothing in the scenery uses the gold of my own light as a point.
- **The sky holds no stars toward the dark,** and the gas thins out that way too. Nothing points this out.
- **Reduced motion** keeps every place and calms the dust and the lightning.
- **Measured on Cameron's MacBook (M2 Pro, High, 3024 by 1720, Chromium, 2026-12-27):** half of all frames take less than 6.5 to 12 ms and 99 of 100 less than 15 ms, in every place. The storm is the slowest at 12, then the rings at 10. So 60 fps holds at full sharpness and nothing had to be cut.
- **Shaders are prepared for the picture they are drawn into.** They had been prepared for the screen, which needs other ones, so each was made again when first seen: a quarter of a second as the last arch appeared.
- **Pictures had been darker than the game.** The tools stepped the game without drawing it, so the eased light lagged behind. Skipped time is now handed to the next drawn frame, and all brightness was tuned again after that.

## Voyage: after Cameron's fifth play (2026-12-27)

- **The Storm Giant shone through whatever stood in front of it.** Its clouds are a picture laid over the scene, and that picture only knew the arches and lost ships. Now every world and my own ship tell it where they are, and things that only shine (halos, the ring's haze, sparks) are drawn after the clouds when they are nearer. The picture itself stands where the storm begins, so the edges of nearer worlds are as sharp as ever.
- **The far galaxy no longer rises.** It drifted out from behind the star, which nothing in a sky does. It now stands still a little beside the star. Only the star's light hid it, and it comes out over about 20 seconds, the bright middle first and its colors last.
- **My sparks fade after the star has gone out,** because in front of the dark ball they looked like stars shining through it.
- **Names of areas** show on every entry. An area counts as left only 12% outside its edge, so drifting along the edge doesn't repeat the name. Where the storm's and the star's areas overlap, the clearly nearer one wins.
- **The chapter has an ending.** It used to rest on the galaxy for 45 seconds and then open the pause menu, which looked like a game that had stopped. Now my ship flies off to the galaxy as the last note of its song sounds, the picture goes dark, “End of Chapter 1” shows for a few seconds, and the title returns. A key or a click on the last words goes on at once.

## Voyage: the final review of Chapter 1 (Phase 3, 2026-12-27)

The chapter was played again and again, in four orders, over six rounds with pictures of every place. What was weakest was fixed first.

- **Running out of light on the way to another world is no longer the normal case.** The automatic player, which follows the gleam and never wastes light, went dark in 10 of 12 runs, mostly in front of the next arch, and was thrown back a minute of flight. Now what a lost ship or the seeds give me also fills my light, so there is enough for the way. Light can still run out inside a place, where the next arch is near. A test plays all six orders for this.
- **The first arch of a place stands between the ways that lead to it.** From some worlds it was seen exactly from its side and looked like a pile of stones. The first arch in the rings also moved nearer to the flowers, where it frames the ringed world.
- **What a shelter offers is a small piece of the real thing:** a sprig, a knot of roots, petals of light, a flower. The leaf had still been a flat green diamond and the shield a plain dome, from Phase 1.
- **The star's dark plates broke up into many small ones,** because the large ones looked like continents on a globe. The gold it turns while I give has deep orange in it now. Before, it filled the view with one pale yellow.
- **The storm's way is kept in fine steps in a map of the whole globe.** The old one was coarse and squeezed near the horizon, which showed as stripes and folds in the clouds. Inside the clouds there are now hollows and banks.
- **The dark in the storm's memory is a wall.** Colored edges remain only on the arms that reach ahead: behind them they made a net of smoke.
- **Stones drift between the worlds,** or half a minute of flight had nothing to show how fast I go. They are not solid and move out of my way, and none stand between the Husk and the star, or in the last look back.
- **Flowers seen large have folds, veins and shade.** Those that wake in the rings had been flat paper stars. The garden's flower no longer turns my ship green.
- **The glow of an arch thins out as I fly into it.** From inside it turned the whole sky brown.
- **A bright or dark line flickered in the stream of light I give,** strongest at the star. Where a ribbon is seen as a thin sliver, the edge smoothing asks for values far outside the ribbon. Ribbons now ignore those.
- **Resting ends for a moment when I leave,** so that letting go of W on the way out doesn't bring the rest back.
- **Left as it is:** the sky toward the dark stays black (a clue), and the young ships in the garden's memory differ only by their light.
- **At the very end my ship waits 5 seconds before the galaxy, not 10.** Cameron found the wait too long. The galaxy also comes out over 15 seconds, not 18, because it looks finished some seconds before it is. My ship's song starts 2 seconds sooner and is three times slower than the lost ships', not four, so that it still flies off as the last note sounds.

## Voyage: Chapter 2, the playable rough version (Phase 1, 2026-12-27)

- **Chapter 2 is loaded only when it is played** (`src/voyage/two/`, a dynamic import). What both chapters share moved out of `rules/game.js` into `rules/core.js`. A record of whole Chapter 1 runs, number by number, is the same before and after.
- **Each chapter has its own save.** A third record holds what one chapter leaves to the next: the ship, and the scenes seen. “Begin again” clears a chapter and never that record, so Memories stay. It is filled from saves made before it existed.
- **The choice of chapters shows only at a plain `?voyage`,** with the chapter to go on with already chosen, so Enter is enough.
- **Whoever has not finished Chapter 1 sees three short pieces of its scenes first,** about 25 seconds, with the names, because those ships return. Any key ends it.
- **A scene hides every other place.** Stars and pillars of the next place behind a memory read as part of the story.
- **Sailing has no key.** Leaves open by themselves in starlight. Flying with the light is twice as fast as without it, across it half as fast again, and straight into it a third slower, with fluttering leaves. Leaves close when I give, rest or fly in the dark.
- **Nothing falls into the black hole.** Space flows around it. A strong pull is fun only when it can't end badly.
- **A line of the poem waits until the words about the new growth are gone.** Two texts at once were read by nobody.
- **The way out ends with a look back:** the camera swings around the ship to the galaxy, dimmer than it was. Otherwise nobody would see that it is.
- **The music is simple for now,** but already keeps the rule of the missing note. A test listens to two whole chapters for it.
- **Length.** The automatic player takes 9 minutes. A person who looks around may take 15 to 25, which is less than the 30 to 40 asked for. More room belongs in Phase 2, once it is known what is fun.

### The blind test

Each scene was shown to a fresh agent as still pictures in order, with the names on them, and for returning ships also the earlier scene. It was told only that ships are living beings, that my ship gives light, and what I had just done. It was asked who this is, whether it had seen it before, what it could have done, what it chose, and why. 13 agents in four rounds.

| Scene | First round | What changed | Last round |
| --- | --- | --- | --- |
| The Nursery | Knew The Small One, by name and by the scene, and that it passes on what it was given. Didn't know what the gold things were. Mood “bittersweet” | The others have leaves and blossoms in colors of their own. The scene ends with the seeds opening and young ships flying up into the light | “Passing on what was done for it.” “Mostly happy, with some loss” |
| The Twins | Saw that the large one goes back and shares its light. Took the beginning star for an explosion | It really becomes a star, and stops. The small one tries twice and fails first. The gift crosses open space, and the giver grows dim | “Stopped, and shared its own light so they could become stars together rather than one alone.” Unsure whether the blaze also harmed the small one |
| The Slow Place | Knew who and why. Took the others for pods, and didn't understand the light at the end | The others look like ships and clearly turn away. The far light is seen to be my ship before the flowers open | “Willing to stay behind and pay with time.” “My light reaching it: someone finally came” |
| The One Who Stayed | Knew The Last to Leave at once, and that it could not leave the two. Confused by a name that changed back, and unsure why it reacts to me | The name changes once. After my two flowers, the two seeds on the moon show in the same light | “It recognizes the two white flowers as the two it waited for,” and “gives me the last of its strength” |
| The Center | Everyone known, “clearly a choice”, an empty place for me | The empty place and the two seeds are easier to see | The same. The agent didn't connect The One Who Stayed with The Last to Leave, because it had not been shown the scene in which the name changes |

Still pictures are harder than the moving scene with its sound, so what they can't tell may still be clear in play. The opposite can be true too: only Cameron can say.

## Voyage: sailing made clear on the Dead Shore (2026-12-27)

After Cameron's first note on Chapter 2: the star behind the ship and the sailing weren't clear.

- **What was wrong.** The last star stood outside the picture and nearly beside the ship, not behind it. The leaves opened only in the rules, never in the picture. And the words about sailing counted as learned before they were ever shown.
- **The chapter opens on the star.** I drift past it, my leaves open in its light, and the camera swings around until it looks where I fly, with the far galaxy ahead. The line about the port and the sail plays over exactly that. With reduced motion the camera cuts instead.
- **The star now stands at my back** when I get control, so its light carries me before I press anything.
- **Leaves open wide, grow and shine through in starlight,** at every star in Chapter 2. Flying into the light they flutter.
- **The words name the star behind me** and stay for eight seconds of good sailing. Flying into the light brings other words, once.

## Voyage: the Twins and the Slow Place made clear (2026-12-27)

After Cameron's notes: nobody would know to find “those very faint lights” and follow them, and it should be clearer what goes on at the black hole.

- **The two lights are now two small ships of light,** blue and green, the same plants as in their scene. As dots they were lost in front of two stars of the same colors. They wait a little higher, in a small pocket of night, and rings of light call from them.
- **Beads of light run from my ship to the two,** while they wait and whenever I fall behind. A line leads out of the picture to the side I must turn to, which no glow can do. When I fall far behind they turn to look at me.
- **One thing at a time:** find them, follow them, and only after their scene the words about swinging around a star. Before, those came in the middle of the flight and told me to leave the two.
- **At the black hole three short texts say what happens to time:** on the way in, that ages fly by outside; then that a ship has stayed there all that time; and outside again, that the stars burned out meanwhile. This explains time and never the cycle. The story of the ship stays without words.
- **Words that belong to a place don't wait** for older ones such as “send out a wave”, which stay until the key is used and would hold up all that follow. The older ones come back afterward.

## Voyage: the ending rebuilt, a line for every ship, and real growth (2026-12-27)

After Cameron played to the end: “I am confused by the ending of this chapter, everyone is just there?”, “it is just difficult to pick all this up”, and questions about sizes, a name and arches.

- **The ships rise out of mine, one at a time.** They are what I carry of them, so nobody has to ask how the dead got here. Each brings its name, its hum, one line and two seconds of its own choice. Only then do they turn to the dark, one by one.
- **The empty place is a ring in my own color,** and my light begins to pour into it before I pull back. An empty gap was not seen at all.
- **One line in each ship's own voice, in both chapters.** Pictures alone asked too much. The line says why, in words a child could say, and never explains the cycle. The two sleeping seeds have none, because they never woke.
- **“The One Who Stayed” is now “The One Who Saved Its Light”.** Cameron asked for a name about saving. It says what the ship did, and the scene shows what it was for. Inside the code it is still `stayed`.
- **“It should look as if something hunted the ships” is gone** from the story. Cameron never felt it, and a false trail helps nobody.
- **Arches with nothing to pick say why.** The rules were right: a ship that is fully grown, or an arch already used, has nothing to offer. The third case is flying past without stopping, which has words now too.
- **I really grow in Chapter 2:** 1, 1.7, 2.7 and 4 times my first size after each of the three places, and 8.5 at the Center, where the others are 8 to 10. Speed grows more slowly than size, so that worlds built for a small ship stay flyable.
- **Waking shows the pod from outside.** Cameron asked why I hatched from a huge ship and not from a small pod like the others. I did hatch from a pod, but nobody could see that. My eyes close, and for eight seconds the picture stands outside and moves away: a pod with the garden's nine strands, my light beating in it, held by six roots of the dead ship. The picture changes only behind closed eyes, because a camera that flies through the wall looked like a mistake.
- **Blind test,** one fresh agent with stills of the waking and the ending. Waking: “a hand cradling something”, “another, much larger ship of my kind”, “a parent, or someone who protected me”. Ending: every ship known by name, “they come out of me, as light or memory I carried”, “it feels like a choice”, the ring “has my color, so I read it as my place”, and “it does not finish”. Weak: The One Who Held On is as gold as I am, and the name of a rising ship can lie across mine.

## Voyage: something to do in every place before its scene (2026-12-27)

After Cameron's note: “its just fly to a place, give light, and the cutscene. The twins are solid … Make sure there is something to do, to make this an actual game, at each location before the cutscene. This is something that should always be the case.” It is now a rule in `VOYAGE.md` for every place in every chapter. Cameron saw the ideas first, and their answers shaped them.

- **Dead Shore: sailing is needed.** Cameron asked, “can I just sail straight? … then this becomes pointless.” So the port's light ends early, and past it lies a calm where my own power is a crawl. A dead star that I light flares: one hard gust, then six seconds of strong light. The automatic player sails across in about 20 seconds; flying straight on my own power takes over a minute. It was possible on purpose, so that nobody could be stuck, and that made it no game at all: see the next heading.
- **Nursery: seeds that follow for good.** Gusts that knock them away were dropped, because Cameron expected them to be “annoying and tedious”. They circle around my nose and not behind me, where the camera would hide them.
- **Slow Place: no hurry.** A price for staying long was dropped, because it confused more than it gave. The stars go out at set moments of the story, as before. The play is the way in, past three moving openings, and the way out, a swing. A ring that I touch pushes me back gently: an early version could be used to bounce to great speed. Only the next opening is marked. The rings turn at about half the speed of the first version, where the automatic player chased one opening for half a minute, and sparks fly around the ring toward an opening that is out of sight.
- **The One Who Saved Its Light: heartbeat and roots.** The sparks that led to it are gone, or there would be nothing to follow. The great roots make its size something I fly along before I see it whole.
- **The Center: my own addition,** so that the rule holds there too. The rings of the eight others are dark until I light them. It takes well under a minute, stays calm, and shows before the ending whose places they are and that one is left.
- **Dots instead of numbers.** With things to gather, “how many more?” needs an answer. One small mark for each, bright once done.
- **Old saves** count everything they had finished as played.
- **Not checked:** how hard it feels in the hand, Safari, the new sounds by ear, and the frame rate on a real graphics card inside the three rings and the dust, which cover the whole picture several times. The dust's large shapes are worked out at the corners only for that reason.

## Voyage: flying straight is not enough, and one sign for the way (2026-12-27)

Cameron, after the version above: “I just restarted chapter 2 and literally went straight through holding W and using shift … nothing of any gameplay substance?” They were right.

- **What went wrong.** Every place had something to do, but nothing needed it: I had left a slow way straight through so that nobody could be stuck. A **lazy player** (`tests/voyage/lazy.js`: W, Shift, straight at the goal, Space once there) now shows it. It got through five of the six places: the shore in 21 seconds, the Nursery and the dust in 46, the Center in 27, the Slow Place in 169 by pressing against a ring until the opening came round. Only the Twins held, the one place Cameron liked. Now it gets through none, and that is a test.
- **Never stuck, without a way around.** What keeps anybody from being stuck is now that trying again costs nothing: the dark brings me back to the last star, a beam rests on its goal for whoever rides it, a seed waits and tires, a root forgets nothing, and light never runs out between two beams.
- **Dead Shore and Center: beams.** The coordinator's idea, told to Cameron. Beams that only swing could still be passed by holding W at the right moment, so they bend by about a third of their length, and they carry only a ship that points along them. Each was tried by the lazy player at 15 different moments, and by automatic players that steer badly, who fall out once or twice in the whole chapter and still finish.
- **Nursery: tag.** Waking a seed and flying on was no play. It must be chased around pillars, which cannot be done straight.
- **The One Who Saved Its Light: in time with its heart.** Cameron liked the heartbeat, so the roots now need it. A short press is enough, with a third of a second to either side, and a closing ring shows when.
- **The Twins** stay as they were.
- **One sign instead of sparks.** Cameron: “the light that shoots off of me … just looks random/distracting.” When nothing had woken for 14 seconds, a few sparks flew from the ship toward what came next. They looked like something that happened to me, and they pointed out of the picture, where there was nothing to see. They are gone in both chapters, and so are the sparks in the Nursery and at the black hole and the beads of light at the Twins. Now what comes next glows from any distance, and a light on the edge of the picture shows the side to turn to (`rules/cue.js`). The first time, a few words say what it is. The two lights at the Twins, which Cameron once missed, still call with rings and stand in their pocket of night, and the light on the edge finds them.
- **Not checked:** how hard the rides feel in the hand, Safari, the new sounds by ear, and the frame rate on a real graphics card inside a beam.

## Voyage: “Those flowers…”, a song for the Center, and softer beams (2026-12-27)

Cameron: “the cut scene in the dust with the one who stayed behind is not clear enough … especially with how it recognizes the two flowers i have, maybe a short phrase like ‘those flowers...’”, “The dead shore and final task with the rings are basically the same thing, make last one different”, and “if you exit one, it awkwardly drags you back, and for some reason it is hard to start moving again”.

- **The recognition is a chain of pictures now:** it has turned away, it sees my flowers and turns around, its two words, my flowers from the front, the two seeds in the same light with their name, my flowers again, and only then does it lean down. Before, its flowers opened at about the same time as everything else, and nothing said why. “Those flowers…” is its second line, an exception to one line a ship, because Cameron asked for it. The last line stays “I was always going back for them.”
- **Blind test,** one fresh agent with stills of this scene and of the Dark Moon's: it is The Last to Leave, it knows the two flowers as the two it left behind, and it gives its light because what is left of them is with me. Flowers, seeds, flowers were called the strongest pictures. Weak: the earlier part with the two suns is hard to read. The view of “Those flowers…” was too close and the words came late; both were changed afterward, and not tested again.
- **The Center is a song, not a ride.** The coordinator's idea, told to Cameron. The eight hum the song that the whole game is built on, and I play it back. It needs watching and remembering, which nothing else in the chapter does, and it leads to the ending: the ninth note is missing, and my own place lights up at that moment without a sound. The lights alone give the order, so it can be played without sound. The gold light at the edge of the picture leads to the song and never to the next note.
- **A slip repeats the phrase, no more.** Whoever flies around and presses at whatever is nearest makes about 100 slips in ten minutes and never gets past the first phrase. The automatic player needs under a minute.
- **A phrase waits until I can see all eight,** up to 14 seconds. Without that, the next one began behind my back after I had flown between the places. They can be reached from anywhere at the Center, so nobody has to fly to play.
- **Beams: the dark no longer pulls.** Two things felt bad: outside a beam the ship was dragged back at once, and its own power was a crawl in every direction, even back into the light. Now a rider who falls out glides on for a few seconds, the beam stands still and waits, and turning back works at nearly full power. The crawl is left only farther ahead than the light has brought me. An automatic player pushed out on purpose is back inside within 8 seconds, and holding W and Shift still fails at every beam from five different moments.
- **Older saves** in the middle of the Center's rings go back to the last finished phrase, at worst to the first.
- **Not checked:** how the beams and the song feel in the hand, Safari, the song by ear, and the frame rate on a real graphics card.

## Voyage: the six places of Chapter 2 (Phase 2, 2026-12-28)

### The Edge of Time

- **“The Slow Place” is now “The Edge of Time”.** Cameron found the old name odd. The new one says what is there: the edge of the black hole, and the edge of the time that goes by outside. In the code and in the address it is still `slow`.
- **One lens bends everything** (`two/view/lens.js`): the stars, the dust of the sky, the sparks, the rings of torn light, a broken world and the stars of other places behind it. Cameron loves how things bend and wind around the hole, so it is bent about as a real one would do it, and swept along a little more than that, into a whirl.
- **Each star is drawn twice,** because light can pass a black hole on both sides. The second picture is small and lies on the other side of the dark.
- **The whirl** is a flat stream of light and dust in three thin sheets, followed along bent rays, so that its far side stands up around the dark. It winds from white and gold through embers and rose to violet. It leans toward the way in, so that whoever arrives looks down on it.
- **The threads of the rings part before the opening and close behind it,** as a stream does around a stone. So the look itself leads the eye to where I must go. Only the next opening has a bright rim, as before.
- **A torn world** goes around in a long bow under my way, never in it: its pieces fade right before me, because they are not solid.


### All six

- **Each place is one picture that is found nowhere else in the game:** a dark sea under broken shells, a hall of cloud pillars, curtains of aurora, light wound around the dark, a raked garden of dust, a harp of light. And each has its own colors: ember and gold on black, rose against teal, blue and green with violet, white-gold to violet, silver with one teal light, gold with all the colors of the ships.
- **The surroundings point to what there is to do** and never compete with it: the golden road on the sea leads away from the last star, the raked rings lie around the old ship, and each sheaf of strings stands behind the place whose note it is.

### The Dead Shore

- **Burned-out stars are shells of ash,** many broken open in plates, with ribs and the last heat inside. Most are cold: when all had glowing cracks they looked like balls of lava.
- **A sea of dust** lies under them, so that the shore is one. It is dark by itself and shows only light that falls on it, so it brightens around every star that I wake.
- **Four giants** stand in it far to the sides. They give the shore its size and are never in the way. They are solid.
- **Toward the dark there is nothing but the last star,** on purpose.

### The Nursery

- **Real clouds instead of stone:** pillars made from two baked blocks, one for shape and one for the light in them, drawn at half size like the Storm Giant's. The pink star lights them rose and gold from inside, and against that the sky is teal. All in pink, as at first, it was flat.
- **My ship lights them too,** so that they do not feel painted.

### The Twins

- **Curtains of aurora wind out of the two stars** in their own colors and turn with them. They begin far outside of where I fly with the two, so nothing hangs in the way.
- **Threads of light run between the two,** back and forth, because they give to each other.
- **A wave of heat is torn lace,** bright at its rim. As a full shell it hid the stars.

### The dust

- **The heartbeat has combed the ground into rings** around the old ship, as in a raked garden, and each beat runs out along them as light. It still only shows where the heart is, as the pulse in the murk did, so the place is no easier by itself. Stones have rings of their own.
- **When the dust clears, the whole garden is seen at once,** and behind it the golden light of the Center: the next place, seen first from here.

### The Center

- **A harp of light:** one sheaf of threads for each of the eight places and one for mine. They were inspired by the long bright threads that radio telescopes see near the middle of our galaxy. When a note sounds its strings swing and shine, so the song can be read from far away. My own only shines and has no note.
- **A little darkness lies around each ring,** or the bright threads would hide them.
- **The heart of the galaxy** glows behind it all. On the other side is nothing.

## Voyage: Chapter 2's music, sounds, names, Memories and the choice of chapters (Phase 2, 2026-12-28)

- **A trace is a figure, not a theme.** Cameron asked that every returning ship bring back the music from where I first met it. A few notes on one instrument can be laid over any harmony, over each other at the Center and under a hum, and are known again after seconds. They bend to the chord of the moment, except the garden's tune and the two notes of the sleeping seeds, because exactly those are what is remembered.
- **The figures tell the scenes too.** The Small One plays the storm's rocking two octaves up, because it carried it out of that storm. At the Twins one of two bells falls behind and stops. The old ship's tune breaks off each time it turns back, and reaches its end only as it gives its light away.
- **Every place plays what I do,** so Chapter 2 can be heard to answer: light in my leaves, seeds caught, flying in step, depth, roots awake.
- **The places are quieter than the stories.** Recorded, the places came out louder than the scenes, so they step back by about a quarter. Now all kinds of moments lie between -23 and -26 dB, with peaks at -7 dB.
- **At the Center every arrival has the chord of the place where I met that ship.** While I play the song back nothing depends on hearing: the lights alone still give the order.
- **No D anywhere,** checked note by note over two whole playthroughs, all scenes, all traces and the Memories page. The figures are filtered once more at the end, so a new one can't break the rule by accident.
- **Sounds around the ship** (the wind in my leaves, a beam's glow, the black hole's rumble, music going dull behind rock) are made while playing and follow the same numbers as the picture.
- **Names were hard to read over a star.** They stand on a soft patch of dark now, with a short line of light in the ship's color above, so that name and color are learned together.
- **The Memories page is a night sky with the ships in it.** They are small pictures taken from the game's own ships (`tools/voyage-portraits.mjs`, about 0.7 MB in all), not drawn live: seven full ships at once would cost more than any scene. A first click calls a ship forward and plays its trace; a second one, or a button, plays the scene. Ships not met yet are dim points without a word, so the page gives nothing away.
- **The choice of chapters is two pictures,** one from each chapter, which brighten under the pointer: my ship before the Sinking Star, and at the Edge of Time.
- **At the Center the names stand above those who arrive,** because my own ship is right below them. A blind tester had noticed them lying on it.
- **The last touches of the scenes can be heard too:** the light the old ship sends ahead climbs and runs dry, what it saved goes around me, my seven boughs open one note after another, and the thread of light at the Center comes from both ends and stops before the free place.
- **Only for Chapter 2.** The hooks in `sound/conductor.js` do nothing in Chapter 1, whose recording is as loud as before (-22 to -32 dB, peak -3).
- **Not checked:** nobody has listened to it, because only levels and notes can be measured here. Also Safari.



## Voyage: Chapter 2, ships and stories (Phase 2, 2026-12-28)

What each scene says, its times and its sound cues stayed as they were, unless it is listed here.

- **Every returning ship has its own bark, petals, leaves and threads of light,** but the same seed, color and one feature as before. The old ones looked alike but for their light, with broad stripes on the hull. Now thin seams of light run through dark wood. The plain look is untouched, so Chapter 1 is drawn as before.
- **The One Who Wanted to Know has a real eye:** a passion flower with a small galaxy in its pupil.
- **A ship becomes a star by opening.** Before, a white ball grew over it, and some testers thought it had been burned up. Petals of light unfold, a breath of light runs out, and its own petals fly off as sparks.
- **A strand of light ties The Two Together.** It tears as the small one falls back and is tied again by the gift, so “not without you” can be seen before it is said.
- **A memory melts like mist,** from the middle outward, in the color of the ship it is about, and what is remembered has soft edges. A plain fade looked like any other cut.
- **In the Nursery the star stays in the picture** while the camera steps closer. It used to slip out of the frame just when The Small One had melted into it.
- **The sky of long ago is full of stars.** It fills what were black pictures, and it tells time: in the old ship's scene the stars go out while it waits.
- **It sets out, sends its light ahead, and does not reach them.** All three testers asked why the old ship never simply went back. Now it is seen from the side: the two far off at one edge of the picture, the ship flying toward them, all it has saved running out ahead of it and dying on the way, its flowers going out as it drifts to a stop. Its last sound cues now fall on this. No cue moved.
- **The moon in that scene is black glass with thin bands of color,** as where I found the two. As plain gray rock nobody knew it again.
- **Its crest bows to my two flowers.** That is the moment in which it is sure. And when its own light is out, the light it gave me shines back on its bark.
- **My two flowers are seen from the side.** From straight ahead my ship looked like a beetle with a face, which was funny at the worst moment.
- **A flower of everyone I met** is my last stage of growth. It says “I am a part of all that I have met” without the line, and it makes clear where the ships at the Center come from.
- **At the Center each has a pool of light shaped like a flower,** and a thread of light runs through all of them, from both ends, to the place that is free. Plain rings looked like a menu for choosing a ship.
- **The great roots of the old ship are hidden during its scene.** Cut off by the picture's edge, they looked like a gray pipe.

**The blind test, twice more.** Fresh testers saw only stills in order, with the names on them.

- *First round* (one saw all seven scenes, one only the garden and the old ship). Every returning ship was recognized, and what each could have done, chose and why came back right. “Those flowers…”, the two pods and the gift were understood by both, and moved them most. Unclear: why the old ship did not go back; whether The Small One had become the star; the ships at the Center were tiny and tangled in my flowers; circles like a menu; my ship's face from straight ahead; the gray pipe.
- *Second round* (one tester, after fixing those; the Nursery, the old ship and the Center). All understood: the flowers are the light the others gave me, the free place is “most likely mine”. The old ship's failed attempt was seen as light that “fell short”, but not that it had tried to fly there, so it now flies too. That last change was only checked by me.
- *Still weak:* some see blue seeds and not cold ones in the Nursery; the names at the Center lie over my own ship; the line-up there is still stiff from the front.

**Not checked:** Safari, and the frame rate on a real graphics card. Most in doubt is the Center, where eight whole ships are drawn at once.


## Voyage: Chapter 2's ships and stories after Cameron's second play (2026-12-28)

This replaces what earlier headings say about the same scenes.

- **Roots jittered because of one line.** Their sway was time multiplied by a speed that changed, so after an hour of play a small change of speed threw the roots far. Every ship now adds up its own clock. Trails on a ship's back had the same fault. `tests/voyage/steady.test.js` flies every scene of both chapters as if an hour had passed and fails if a root tip leaps.
- **The Two Together twirl.** Before, both followed one path side by side. Now each has its own way of flying (`two/twirl.js`), the same in the flight with me and in their scene, so that I know them again.
- **Edge of Time: seven arrive together.** The six who leave used to come out of the great ship. Now all fly to the edge, six stop and turn back, and one goes on.
- **Plain words in two scenes** (`tells`). Cameron asked for them at the black hole. The old ship's scene has them too, because its reason (only a star could wake the two) can't be drawn. Nowhere else, and never about the cycle.
- **The one who knows does not wither.** It used to turn autumn brown, which a blind tester rightly called a contradiction: for it, only moments pass. Now its flowers just close as the stars go out.
- **The Last to Leave keeps one name,** and its memory is Chapter 1's own scene, played by the same code, so moon, seeds and places can't differ. The story then runs forward without going back to the moon. The ships that become stars are strangers, old and far away.
- **“Thank you for carrying them.”** instead of “I was always going back for them.”: it knows whose flowers I carry, and is grateful.
- **No glimpses in the ending.** They were two seconds each and only broke it up. One camera flight passes everyone instead, which leaves more time to read each line.
- **The dark lies ahead at the Center.** The ships faced back to where I had come from. All of it is turned around in one place (`turned` in `two/map.js`), and the starless side of the sky goes with it. The golden heart of the galaxy no longer lies in the way: it is a sea of old stars below, from which the strings rise, and it makes sense from any side.
- **The ships stay in sight as I leave.** They grow small instead of fading out.

**The blind test.** Two fresh testers saw stills of the garden, the Edge of Time, The Last to Leave and the Center.

- *The Last to Leave:* both told it right, with the reason it never became a star, the same ship and the same place, and whom it thanks me for. One called it the clearest and most moving.
- *The Center:* no interruption noticed; a gathering with a place left for me; all face the free place or the dark behind it.
- *The Edge of Time:* the companions and the slow time were understood. Changed afterward: “Outside, ages did” made one stumble; the withering; and my own ship, seen from straight ahead, looked like an onion. It is seen from the side now.
- *Still weak:* a small orange flower beside the two pale ones on my ship makes “those flowers” less exact; the names at the Center are many; pouring light into the free place and pulling back is not explained, on purpose.

**Not checked:** Safari, the frame rate on a real graphics card, and nobody has listened to the moved sound cues.

## Voyage: places and flying after Cameron's play of Phase 2 (2026-12-28)

- **Nobody leaves the black hole without flying around it.** Cameron got out by flying straight. There were two leaks: it always let go of a ship at 5 meters a second, and a slanted flight of a fifth of a circle counted as a swing. Even the automatic player had used them. Now I can rise only as high as I have flown around it, and at once around it flings me out. *Reason: a height that grows with the way around never pulls me down, so nothing is taken away, and whoever presses against it at a slant slides around by themselves.* Either way around counts. Weaving to and fro does not, because flying back unwinds it.
- **The way around can be seen.** Four dots fill, one for each quarter, and I draw a thread of light behind me. The words now say “fly once all the way around it”. Leaving the game or running out of light down there is no way out either.
- **The stars go out where I can see them.** The camera stands behind and above, my ship is small and low at the side, and the moment waits until the black hole does not stand before those stars.
- **The Nursery is a nebula now, not a ring of rough columns.** Cameron called it sloppy. All of it floats in glowing gas, sea green around the rose light of the star, and the pillars are clouds with soft edges, waists, round heads and fingers. They differ in height and lean toward the light that carved them, as the Pillars of Creation do. It is an original place, no copy of the picture. *Reason for the colors: warm dust before cool gas gives depth at once, and the shade is never black.* Where the seeds and the paths of the chase are has not changed.
- **Clouds veil what is in or behind them.** The pink star and the suns behind the nebula used to be cut off along a jagged line. Now each is dimmed by as much cloud as lies before it.
- **Every place from every side.** From below, the sea of the Dead Shore vanished and left flat gray discs where stars stood in it. It is a rolling ceiling of dust now, and light falls through where it is thin. The ground of the Dust has an underside of the same kind, with the heartbeat in it. The aurora and the rings of torn light melt away at their ends instead of stopping in a hard line.
- **The heart of the galaxy is gold, not white.** From above, its sea of stars washed out into cream-colored patches with sharp corners. It is dimmer now, with fine structure in it, and the coarse noise is read smoothly. The threads of the harp fade when I am right beside them, or they turn into wide bands.

## Voyage: the final review of Chapter 2 (Phase 3, 2026-12-28)

Six rounds of pictures of every place and scene, automatic play in all six orders (steady and clumsy: every run finishes in 13.6 to 15.9 minutes, light never below 40), and a new blind test.

**What was weak and changed**

- **The Two Together spun.** Their heading came from their motion at one instant, so where two movements met they turned at up to 1,200 degrees a second. It now comes from the way they fly over a third of a second. `tests/voyage/steady.test.js` fails if any ship in any scene turns faster than 170.
- **“Those flowers…” means only the two pale ones.** My own orange blossoms close and dim while somebody looks at the pair.
- **The Center is a bowl, not a line-up.** The ships rise and come nearer toward both ends, so that from anywhere they stand around the free place. Their places are flowers of light instead of metal rings, upright while they sing and lying down after it.
- **The old ship's great roots** were bent pipes with a blunt start. They leave the tail inside its wood, sweep around, have knots, and finer roots leave them.
- **The Nursery** has finer folds and edges. From afar its bank of cloud and its outer pillars fray into veils, because they used to end like cut paper; near by the pillars stay dense, since my ship can't fly through them.
- **What lies behind is drawn behind:** the Twins and their aurora from beyond the black hole and from this side of the nebula. The aurora melts away where a fold turns, instead of ending in a straight line.
- **Names keep clear of ships.** The companions at the Edge of Time fly like geese. A ribbon of light right before the camera fades.

**The blind test.** Five fresh testers, one per scene, saw only stills with the words on screen, and for returning ships the earlier scene. All five told the story right (sure 7 to 8 of 10). Three details were unclear, and each got a few plain words. Three more fresh testers then named them all.

- *The Small One:* nobody saw what the seeds needed, or that it could have flown on. Now “The others flew on.” and “These seeds were too cold to wake.”
- *The Two Together:* the first blaze could be a vision or an accident. Now “One was strong enough to become a star. The other was not.”
- *The One Who Wanted to Know:* the golden light at the end was a riddle. Now “Then someone new came.”
- *The Last to Leave* and *the Center* needed nothing. What pouring light into the free place means stays open, on purpose.

**Speed.** Cameron's Mac was offline. In the cloud's software renderer the Nursery takes about 5% longer than before and the Center the same. The clouds are drawn at 42% of the width instead of 45, which their sharpening makes up for.

**Still weak:** passing right through one of the light rings at the black hole washes the view out for a moment; inside thick cloud the Nursery is plain; at the Center many names come one after another; that sharing its light costs the strong one of the Two anything hardly shows. **Not checked:** Safari, the frame rate on a real graphics card, sound by ear, how it feels in the hand.

## Voyage: captions, a race and a puzzle for Chapter 1 (2026-12-28)

Cameron liked Chapter 2's captions and wanted them in Chapter 1, found the storm thin and the Dark Moon without real gameplay, and chose a race through the storm and “Bend the light” from the suggestions.

**Captions**

- **At most two short sentences in a scene, only for what a picture can't say.** The waking and the star's last blaze have none: words there would explain the cycle.
- **Blind test.** One fresh agent saw only stills and retold all three stories right (sure 4 of 5, and 3 for the garden). “Then it held on” could also mean that the ship persevered, so it is now “Then it took it back.” “These two never did” gave away the end before I try to wake them, so it is now “These two slept on.” The agent would have cut “It gave the small one all its light.” It stays, because only “all” says what it costs. Still unclear to it: what hurt the small ship (lightning strikes between two stills), and who visits the seeds (stills can't show that it is my own ship).

**The race**

- **The older rule against time pressure gives way here,** because Cameron asked for a race. What stays: being caught takes nothing. I am back at the start of that run within about a second, with the light I had. Each catch makes the storm 7% slower, down to 70%, so nobody is stuck. The game does not mention it.
- **The storm keeps within 170 to 225 meters.** *Reason: a storm that a good start leaves far behind is no race.* It gains only on mistakes: cutting through the cloud, missing a turn, stopping.
- **The walls are the fast line.** They carry me up to 32% faster, and the cloud behind them slows me to 45%. *Reason: risk and reward from steering alone, with no new key.*
- **Light shows the turns.** Lightning glows in the wall just around the next corner, and motes of light lead around it. In the first version the sparks floated in the middle, and straight before a wall it was hard to see which way the canyon went.
- **An arch only opens for whoever flew the canyon,** so flying over or through the clouds does not help. The Storm Giant looks the same from afar, and its scene from the past keeps the old, open valley.

**Bend the light**

- **I turn the glass by looking.** Beside a lit shard I hold Give and turn, and its beam follows. *Reason: the key and the hand movement are already known, and it is the light itself that answers.* Another shard that it can reach, within 7.5 degrees, draws the beam to itself, and after three quarters of a second it stays.
- **Nothing turned is lost,** also when I leave the game. A glass stays as I leave it, and any shining one can be turned again. The ones after it go dark then, but remember where they pointed, so turning it back lights them all.
- **The garden wakes in the beam by itself,** so that the last turn of the glass is the moment it lights up. The two seeds are still woken by hand.

**Checked.** Automatic players, steady and wandering: the steady one passes nearly every run at the first try, the wandering one after one to three catches; a run takes 22 to 36 seconds, the puzzle 40 to 65. The whole chapter with real keys in a browser. The lazy player fails in both places. In the cloud's software renderer, single views of the canyon take from a tenth less to half longer than the old valley (it varies a lot from run to run), and the moon the same. To pay for more cloud, rays take longer steps deep inside it and stop a little earlier.

**Weak:** straight before a wall of cloud the turn can still be hard to read for a moment. **Not checked:** Safari, the frame rate on a real graphics card, sound by ear, how the race and the glass feel in the hand. The race is the likeliest to need tuning (`race` in `tuning.js`).

## Voyage: no dead ends on the Dark Moon (2026-12-29)

Cameron could not get the light to the last glass: “It's blocked, there is no way to it.”

- **What was wrong.** Two of the seven shards were decoys, right beside the garden but behind cliffs. From one of them even the next glass showed over the cliff, while the light missed by a meter. Whoever chose them had to go back and guess why. Dark shards also stood edge-on, so the right one was a thin line. A player that knows only what can be seen (`tests/voyage/seeing.js`) gets stuck for good there in the old version.
- **Why no test found it.** The automatic player, also the one with real keys, was told which shard comes next. It proved that a way exists, not that anybody can find it.
- **Both decoys are gone.** Whatever catches the light leads on to the garden. *Reason: this is a calm place, and a wall that is there on purpose looks just like a fault.* The puzzle is easier now: finding the next glass and turning the light to it.
- **The next glass shows itself.** Dark shards turn their faces to me. The one that the light has to reach glows, and after a few seconds without finding it, the gold light on the edge of the picture points there. What the light can't reach no longer draws it. No spires stand between me beside one glass and the next, and the canyon before the fifth is wider.
- **New tests:** no order of choices ends anywhere but in the garden; the seeing player gets there whatever it tries first; the next glass is in plain view from beside the last. `node tools/voyage-play.mjs sight` plays it by sight in a browser with real keys.

## Voyage: cleanup before the final chapter (2027-01-02)

Seven things from Cameron, and only those.

- **The Center: no names, no repeated lines.** Only “that which we are, we are;” is left. The places are uneven on purpose: some near each other and some apart, some near and high, some far and low. Where each stands was worked out against the scene's own cameras, so that nobody hides another, and a test keeps it so from ahead, from the side and from behind.
- **The Two Together: sharing costs.** The strong one's first blaze is now three times as large as its star in the end. It gives twice. Between the two it dims, drops leaves and looks away to where it was going, and then gives on: *a choice only shows if it could stop.* Leaves and petals drift off, and flowers close. Captions: “One began to be a great star. The other was too weak.” and “It could have kept the rest of its light.” Today's stars in the Twins changed places in size: blue 62, green 106 meters.
- **The Edge of Time.** A ring of light is drawn as a glow around a thin line. Right beside the eye that glow was wider than the picture. Now it gets narrower and dimmer as it comes near, so a thin bright line passes instead.
- **The Nursery inside thick cloud.** Around the eye the cloud opens into caves of uneven size. Their walls have shape and rims that glow where the star is behind them. *Reason: thinner fog would only have been brighter fog.* The pillars stay as solid as before.
- **My flowers.** Near the two pale ones no orange flower grows now; the few that did have moved back along the bough. Nothing about growth or saves changed.
- **The great dead ship.** Two sets of eight roots, woven over and under each other into a basket around my pod, with a braided rim. Closed bell flowers, pale ice blue, hang from hooked stems; those of The Two Together are deep blue, open and star-shaped. The view from outside lasts 15 seconds instead of 8 and begins at the cradle. No word about it. I fly out through the basket's mouth.
- **Safari.** Read through for what it is likely to do differently; it was not run in Safari.
  - Sixty places in the shaders took a power of a number that can be below zero. That is undefined, and can come out as black or flickering squares on another graphics system. All fixed without changing the picture, and a test watches for new ones.
  - Safari lets sound begin only shortly after a press. Holding the mouse button to fly and letting go later could stay silent, so sound now begins as the button goes down.
  - Going back in the browser shows a page as it was left, which could be the dark end of a chapter with an older save in mind. It now loads anew. It also loads anew, from the last save, if the browser takes the graphics card away.
  - Safari may forget what a site keeps if it isn't visited for a while. Voyage asks it to keep its saves, but Safari decides by itself.
- **The speed check** (`?voyage&bench`) is like Explore's, with one column more: how bright each picture was and how much of it was fully black. *Reason: a place that Safari draws wrong shows up in the copied text.* It plays at 26 moments of all eleven places, and never touches a save.

**Blind tests.** Two fresh agents for each scene, with nothing but stills. The Two Together: both told that the blue one gives up being a great star, loses light, leaves and flowers, could have stopped and keeps giving, and ends as the smaller star. Both stumbled over the two captions, which are plainer since. Unsure: whether the green one is hurt or only weak. The Center: both recognized every ship without a name, mostly by color, and found the group natural. One thought the view from straight ahead a little too even, and missed the gold ship in two stills, so the places were worked out once more afterward. That last version was checked in pictures, not with agents again. Nobody could say whose the free place is, which is right.

**Checked.** All tests, both chapters to the end in a real browser with real keys, the Dark Moon by sight, the menu, saving and the choice of chapters, Explore's smoke test, and pictures from before and after. **Not checked:** sound by ear. Safari and the frame rate: see Cameron's speed check below.

**Cameron's speed check (2027-01-01, Safari 26.6, High, 3024x1794).** 58 to 60 frames a second at 24 of 26 moments (60 is Safari's limit), nothing went wrong, and the scenes are as bright there as in Chromium at the same second, the Dark Moon included (two thirds of that picture are black, on purpose). Lowest: the storm's scene, 51.5. One frame in the storm took 288 ms.

- **Why.** The storm's clouds were only made ready when they first came into view, and every shape went to the graphics card when it was first drawn. Chapter 2's ships were even built on the way.
- **Now all of it happens while a chapter loads:** everything is drawn once into a single pixel (`warm` in `view/index.js`). The pictures are the same to the last pixel. Loading took about half a second longer in the cloud's slow renderer.
- **The speed check has a new column, “made”,** for whatever was not ready in time. It should be 0 everywhere, and `tools/voyage-bench.mjs` fails otherwise.
- The storm's scene stays as it is: 51 frames a second at full sharpness is even enough, and sharpness matters more.

## Voyage: Chapter 3, Phase 1 (2027-01-02)

The last chapter from the Crossing to the new seed, rough but playable. Cameron's message is the plan, and VOYAGE.md has it in full. These are the choices that it left open.

- **The Crossing.** Eight dead shapes stand in the way. A flower takes root wherever the light of another still falls. Its own light reaches 1,450 m, and stops at a dead shape. So the way bends, and flying straight never works. Beside a flower the same key takes it back. *Reason: no dead ends, and no list of right answers.*
- **The First Husk.** A ring of light stands on the way of each stone for seven seconds before it falls, so that I know where to wait. A missed one burns up, and another comes.
- **The Silent Galaxy.** Six groups of seeds, one root each. A thread closes when it has gone once around a group, from any side, and comes near its own beginning. With every joined group I fly a little slower, and from then on my light does not drain.
- **Leaves.** The last ones thin out as the gleam sinks into me, so that I am nearly as bare as when I first woke. The rest go while I give.
- **The ending waits.** Letting go stops everything softly within a second and a half, and nothing runs back, with one exception: letting go in the silence brings me back to just before the eighth note. *Reason: otherwise a slip of the finger there would be a choice.* With “tap Space”, a second tap in the silence is the choice.
- **The song afterward.** The star sings its note alone for seven seconds, then the harmony comes home beneath it. Half a minute later the young ships sing the whole song, and my star ends it. Nobody else ever has that note.
- **The new seed's way leads across the ring, past the star that woke it.** At first it flew outward with the star behind it, and the agents could not say whether it was me again.
- **Two more captions,** “It could let go, and travel lightly.” and “It could have stayed in the warm light.” *Reason: a choice only shows if the other way is shown.*
- **The stars that stay** are counted when my star lights, so leaving during the long view costs nothing. They stand in the empty part of the sky in all chapters, and as small orange lights beside Voyage on the title.
- **Found on the way:** a low bowl of the Silent Galaxy could sound by chance in the silence before the star. The test caught it when a scene became longer. Now no place stirs by itself while I give.

**Blind tests,** fresh agents who saw only stills with the words on screen; the project's notes may have been in their sight, and they said so.

| Scene | Agents | Told right |
| --- | --- | --- |
| The Crossing | 1 | Yes: it carries something precious, could drop it, holds on tighter and pays with its flowers. What it carries stayed unclear, as it should |
| The First One | 1, then 1 | First no: the sun was never in the picture, so nobody could say what it gave up or why the world froze. Told again: it leaves the warm light, a long time passes, the sun goes out, the world freezes, and the last light in the ship goes out. Why it left and came back is open, on purpose |
| The One Who Carried Me | 3 | Yes, all three, and all three knew the beginning of Chapter 1 in it |
| The ending | 4 | Yes: it became a star, here because this place lost its own and the seeds still wait, it could have flown on, the seeds and the blue world woke, and not everything was saved. The new seed was “me or a new one” for three of them; after its way was changed, the fourth saw another ship (7 of 10) |

**Checked.** All tests; the chapter to the end with real keys; letting go and tapping; the lazy player fails in every place; the seeing player succeeds; old saves; Memories; Chapters 1 and 2 against the live version: 22 pictures of all their places and three of their scenes, the same to the last pixel but for one scene, where 29 of half a million pixels differ; Explore's smoke test and title. The speed check now goes on through Chapter 3, and nothing is made on the way. **Not checked:** Safari, real frame rate, sound by ear, feel in the hand.

**Weak, for Phase 2:** the surroundings are simple, the shapes of the Crossing are lumps, the blue world looks like a marble in glass, the seeds are angular close up, the opened flowers look cut out, the long view back is a small heap of lights, and the new seed's pod is plain from inside. The picking up of the one seed is half hidden.
