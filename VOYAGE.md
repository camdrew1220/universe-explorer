# Voyage

A story game inside Universe Explorer. This file is the story, the rules and the clues, so that later chapters stay true to them. How it is built is at the end, and in `CLAUDE.md`.

Explore's rules of true scale, accuracy labels and real speed do not apply here. Voyage must never change or slow down Explore.

## The story

Never explain it outright.

- I am a living tree-ship. There is no pilot. I grow, I go dormant, I remember.
- The cycle: starlight wakes a sleeping seed. It becomes a ship, travels and grows. When it is ready, it gives everything it has and becomes a star. The star shines for billions of years, wakes new seeds, then fades.
- Some ships kept their light, so fewer stars were born and fewer seeds woke. The universe is going dark. I am the last one awake.
- At the end of the whole game, I choose to become one star. It doesn't save everything. It keeps the cycle going.
- Chapter 1 asks only: what happened to them? It should look as if something hunted the ships. Nothing did.

## The spirit

Tennyson's "Ulysses" (1842, public domain): a voyager who can't rest, drawn past every horizon, who would rather burn out in use than rust in safety.

- Build this into the world, not only the words. From every safe place, a faint gleam shows farther off, framed by an arch of dust, ice or stone, and it moves away as I approach: "all experience is an arch wherethro' / Gleams that untravell'd world".
- Safe places are warm and lovely, but staying too long should feel a little too quiet.
- The poem is nearly all the text in the game. Show each line once, small and slow, then let it go:

| When | Line |
| --- | --- |
| Waking | How dull it is to pause, to make an end, / To rust unburnish'd, not to shine in use! |
| After my first growth | I am a part of all that I have met. |
| First time I wake from going dormant | every hour is saved / From that eternal silence |
| The Dark Moon's garden lights up | The lights begin to twinkle from the rocks |
| Approaching the Sinking Star | To follow knowledge like a sinking star, / Beyond the utmost bound of human thought. |
| The end of the chapter | 'Tis not too late to seek a newer world. |

- The only other text teaches: a few words for a control when it is needed, and what each part of the ship does while I choose one or it grows (“Leaves: hold more light”). Never a number, and never a word about the story. The pause menu lists the keys I have so far. Each time I come into an area its name shows near the top for three seconds: The Shell, The Ringed World, The Storm Giant, The Dark Moon, The Dying Star. It waits while a scene is on.

## How it plays

- One resource: light. It is fuel, growth and gift. It drains slowly in the dark and refills near light.
- No numbers. My light shows on the ship: sap, leaves and blossoms dim as it runs low, and the music thins. The one meter, which Cameron asked for after playing, is a small gold bar in the bottom left corner. It is always there while I fly, and it grows longer as my leaves grow.
- Resting never takes the ship out of my hands: it stops where it is, turns as I like, and leaves at the first push. A small sign says that it is resting.
- The most important action is Give. I hold one key to pour out light and let go to stop. It wakes blossoms, shelters and echoes. The whole game ends with this same key, so it must feel wonderful: warm, weighty and a little costly.
- Everything that can be given light glows with the same slow, warm heartbeat until it wakes, and nothing given light may stay without an answer. If something isn't ready, the light itself shows what is missing.
- Growth is always visible on the ship. I start as a small, bare seedling. Roots give speed and a short burst. Leaves hold more light. The shield protects from heat and storms. Blossoms send out a soft wave (E): everything still asleep nearby glows for a few seconds, and hidden flowers show themselves. At shelters, I can spend extra light to strengthen the part I choose.
- Each of the three places has one hidden flower that only the wave can find. Waking it strengthens one part of my choice for nothing.
- When I run out, I go dormant and drift back to my last safe place. No "game over" and nothing important lost.
- No enemies or living danger. Only cold, storms, heat and the dark.
- Flying is quick to learn, responsive and graceful, with real weight, and uses very few keys. It is not Explore's flight model.
- Worlds are small and close, about 30 to 60 seconds apart. Beauty matters more than scale or realism.
- A chapter takes about 15 to 20 minutes. Progress saves automatically.

## Chapter 1

1. **The Husk.** A dead shell drifting in the dark. I wake inside it as a weak red light touches it, break free, learn to fly and gather my first light. The shell is part of a much larger ship.

Then three places, in any order:

2. **The Ringed World.** Pale ice and gold dust. I weave through the rings, waking frozen blossoms. I find a lost ship rooted in the ice, and my first echo: it arrives blazing with every flower open, and the rings light up gold. Far away a star fades and goes out. The ship could give it its light, and begins to, but it turns to face the dark and closes its flowers around what it has left. Ice creeps over it and its flowers go out one by one, until it is the frozen ship in front of me. Its last spark crosses to me and becomes my roots.
3. **The Storm Giant.** Violet clouds and lightning. I cross between shelters before my light runs out. The echo shows two ships fleeing the dark. Lightning hits the smaller one and it falls behind. The larger one turns back, holds up a shield between it and the dark, and gives it everything it has. The small one flies on, and the large one stays and goes out. Its last spark becomes my shield.
4. **The Dark Moon.** Black glass where no light reaches. I carry light in and choose where to spend it. I find a garden of empty husks like mine, and two seeds side by side that never opened. Lighting the garden shows it long ago: a star rises, the shells open one after another, and young ships fly out toward the stars. The last one waits beside the two that are still closed, then has to go. The star fades, and only these two are left, too late. When both have light, they glow, beat together and nearly open, and every open shell lights up with them. Then one goes out, and the other. It is sad, not a failure: their last sparks come to me and become my blossoms.

Then:

5. **The Sinking Star.** A huge fire that is going out: it sputters under dark, spreading patches and beats like the sleeping flowers. I give it all I can spare. Where my light touches it, it turns gold, and the gold spreads. Then it blazes, its fire thins, and for several seconds I see the tree-ship it was, opening inside it and humming the lost ships' song. Then it goes out for good: a dark, solid ball. Beside it a distant galaxy comes out, as stars do when eyes get used to the night: it was always there, and never moves. My ship turns to it and flies off, until it is a spark in front of it. The picture goes dark, “End of Chapter 1” shows, and the title comes back.

**Echoes** are what the lost ships remember, shown as they were, alive, in the place where it happened. Each tells a whole story in about half a minute, and ends as the wreck I found. The garden on the Dark Moon remembers in the same way. No words.

## Clues

Never point to them.

- **An unfinished song.** Every lost ship hums the same few notes, and the last note is always missing. Never play it (see below).
- **A star has the same color as the blossoms of the ship it came from.** Every lost ship's blossom color is in `src/voyage/story.js`. The young ships that leave the garden trail light in those colors.
- **Every lost ship faces the dark with its roots spread.** It looks like fear, but it was a choice. In Chapter 1 the dark is +Z, a part of the sky with no stars in it. The Husk lies cradled between the roots of the ship it belongs to. I wake facing the other way.
- **Every ship has the same small hollow space with a window, just big enough for a person.** It is a quiet detail, not a focus.

### The song

In D major, slow, about 60 beats a minute. For the final chapter only:

| Note | D4 | A4 | B4 | A4 | F♯4 | G4 | E4 | C♯5 | **D5** |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Beats | 1 | 1 | ½ | ½ | 1 | 1 | 1 | 3 | **held** |

- **The music is this song.** Every place harmonizes the same eight notes, eight times slower than the ships hum them, too slow to notice at first. They are the top voice of the choir and one quiet bell. The low strings rock on the first four, and the high bells play scraps. It stops where the ships stop, waits and begins again. At the end of the chapter my own ship hums it for the first time.
- What the lost ships hum stops on the C♯5, which leans on the note above it as hard as any note can.
- **The missing note is D5.** It is the note the song began on, one octave higher: the seed, come back as a star.
- Until the final chapter, nothing in Voyage may play D5 (MIDI 74) or any note named D while the song hums or in the few seconds after it, or the ear would hear the answer. This holds for the harmony, the bells and the sounds too: from the slow song's last note until it begins again, there is no D of any height. `src/voyage/story.js` holds only the first eight notes, and a test keeps it so.

## Phases of Chapter 1

1. **A rough but complete chapter:** simple shapes, basic light, placeholder sound. The effort goes into how flying, Give, growth and running low on light feel. Reachable at `?voyage`, not from the title. Then stop and wait for Cameron's notes.
2. **Three threads, only after Cameron says go:** (1) the five places, each stunning and completely different; (2) the ship's growth from seedling onward, Give, the echoes and the star's last blaze; (3) music, sound, text and the title screen, which offers Explore and Voyage after Begin with one quiet line each. The music grows as I grow, with the unfinished song hidden inside it.
3. **One thread, only after Cameron says go:** play the whole chapter repeatedly, critique pictures of every place for at least six rounds, fix the weakest, check that Explore is unchanged, and post an honest list of anything still weak.

## Technical rules

- Voyage lives in its own folders and loads only when chosen. Explore is paused and its memory freed while Voyage runs. Reuse the ship, clouds, music and drawing code where it helps, without changing how Explore looks or works.
- Safari first. Beautiful and sharp on High, but steady motion and quick controls come first in the challenging parts: 60 frames a second there. Calm places can be heavier.
- Support reduced motion, mute and pause.
