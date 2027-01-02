# Voyage

A story game inside Universe Explorer. This file is the story, the rules and the clues, so that later chapters stay true to them. How it is built is at the end, and in `CLAUDE.md`.

Explore's rules of true scale, accuracy labels and real speed do not apply here. Voyage must never change or slow down Explore.

## The story

Never explain it outright.

- I am a living tree-ship. There is no pilot. I grow, I go dormant, I remember.
- The cycle: starlight wakes a sleeping seed. It becomes a ship, travels and grows. When it is ready, it gives everything it has and becomes a star. The star shines for billions of years, wakes new seeds, then fades.
- Some ships kept their light, so fewer stars were born and fewer seeds woke. The universe is going dark. I am the last one awake.
- At the end of the whole game, I choose to become one star. It doesn't save everything. It keeps the cycle going.
- Chapter 1 asks only: what happened to them? Only questions, never a culprit: nothing hunted the ships.
- Chapter 2 asks: why did they do it? Each ship had its own reason.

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

- A ship has a small name, shown beside it when I meet it and again when it returns (see “Names”). A name says who, and never what the story means.
- Every ship says one short line in its own voice, once, at the end of its scene, and nobody repeats it at the Center. The Last to Leave also says “Those flowers…” when it sees mine. It says why this ship did what it did, and never what the cycle is. The lines are `VOICES` in `src/voyage/story.js`; the Memories page keeps them. The Two Who Slept say nothing.
- **A few plain words help where a picture can't.** Cameron's rule since their second play of Chapter 2: at the Edge of Time (the others dare go no closer, moments and ages, the stars going out, and that someone new comes), in the scene of The Last to Leave (why it kept its light, and why it came too late), and since the final review once or twice in the two other scenes: why the seeds needed help, and that only one of the Two could have become a star. One short sentence at a time, low in the picture, about what happens in this scene and never about what the cycle is. Chapter 1's scenes have them too since Cameron asked for it (2026-12-28), at most two in each. They are `tells` in `src/voyage/two/tales.js` and `src/voyage/rules/echoes.js`. I wake, and the star goes out, without a word: those two are clues. Everywhere else the picture must do it alone.
- **A ship has one name for good,** in every age. Another name reads as another ship.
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
- **Every place gives me something real to do before its scene, in every chapter.** Cameron's rule. “Fly there, give light, watch” is not enough: the place must ask for flying, finding or timing, in a way that belongs to it and to no other. The Twins are the model. While I do it:
  - **Flying straight is never enough.** Whoever only holds W, presses Shift and steers at the goal must not get through any place. A lazy player in the tests does exactly that, in every place of Chapter 2, and fails (`tests/voyage/lazy.js`), as in Chapter 1's storm and on its Dark Moon. A new place gets the same test.
  - Nothing that looks like a way may be a dead end, and what comes next can be seen from where I am. A test player that knows only what can be seen tries it (`tests/voyage/seeing.js`), because the automatic player is told the answer.
  - Nothing I have done is taken back, and a miss is never a dead end: I can simply try again.
  - Nothing hurries me, and staying costs nothing but a little light. The one exception is the race through the Storm Giant, which Cameron chose. Even there, being caught costs only that run, and I fly on at once with the light I had.
  - No two places in a chapter ask for the same thing.
  - No new key and no enemy. A few words say what to do, once.
  - A row of small dots, bottom center, shows how many there are and brightens as I do them. They show only while there is something to count.
- **One sign shows the way, and nothing else.** What comes next glows and pulses softly. While it is out of view, a soft gold light lies on the edge of the picture, on the side to turn to, and fades as I face it. It keeps quiet in a scene, at rest, while I give light, and where a place has its own guide: a beam, the song at the Center, or the heartbeat in the dust. Nothing flies off my ship to show the way.
- No enemies or living danger. Only cold, storms, heat and the dark.
- Flying is quick to learn, responsive and graceful, with real weight, and uses very few keys. It is not Explore's flight model.
- Worlds are small and close, about 30 to 60 seconds apart. Beauty matters more than scale or realism.
- A chapter takes about 15 to 20 minutes. Progress saves automatically.

## Chapter 1

1. **The Husk.** A dead shell drifting in the dark. I wake inside it as a weak red light touches it. Once, as I wake, the picture shows it from outside: a small pod like those of the Dark Moon's garden, in a cradle that a huge dead ship wove from its own roots. Closed bell flowers, a pale ice blue, hang from it. The picture stays on it for about fifteen seconds. Then I break free, learn to fly and gather my first light. The shell is part of a much larger ship. **The cradle and the bells are its mark:** no other ship has them, and it must never look like the blue one of The Two Together. In the game it has no name and no explanation yet. It matters in the final chapter.

Then three places, in any order:

2. **The Ringed World.** Pale ice and gold dust. I weave through the rings, waking frozen blossoms. I find a lost ship rooted in the ice, and my first echo: it arrives blazing with every flower open, and the rings light up gold. Far away a star fades and goes out. The ship could give it its light, and begins to, but it turns to face the dark and closes its flowers around what it has left. Ice creeps over it and its flowers go out one by one, until it is the frozen ship in front of me. Its last spark crosses to me and becomes my roots.
3. **The Storm Giant.** Violet clouds and lightning. **To do:** outrun it. From the first shelter on, a canyon winds through the clouds, and the storm closes behind me. Lightning lights up the next turn. Close along the walls the air carries me faster; in the cloud I am slow. There are three runs, from arch to arch, each quicker and tighter. If the storm catches me, I start that run again at once and lose nothing, and it is a little slower. The echo shows two ships fleeing the dark. Lightning hits the smaller one and it falls behind. The larger one turns back, holds up a shield between it and the dark, and gives it everything it has. The small one flies on, and the large one stays and goes out. Its last spark becomes my shield.
4. **The Dark Moon.** Black glass where no light reaches. **To do:** bend the light. One thin beam of starlight reaches the first of the great shards of black glass. I give a shard a little light and turn, and its beam goes where I look: from glass to glass, around cliffs, until it falls into the garden. Every glass that catches the light leads on: there is no wrong way. Nothing hurries me. I find a garden of empty husks like mine, and two seeds side by side that never opened. Lighting the garden shows it long ago: a star rises, the shells open one after another, and young ships fly out toward the stars. The last one waits beside the two that are still closed, then has to go. The star fades, and only these two are left, too late. When both have light, they glow, beat together and nearly open, and every open shell lights up with them. Then one goes out, and the other. It is sad, not a failure: their last sparks come to me and become my blossoms.

Then:

5. **The Sinking Star.** A huge fire that is going out: it sputters under dark, spreading patches and beats like the sleeping flowers. I give it all I can spare. Where my light touches it, it turns gold, and the gold spreads. Then it blazes, its fire thins, and for several seconds I see the tree-ship it was, opening inside it and humming the lost ships' song. Then it goes out for good: a dark, solid ball. Beside it a distant galaxy comes out, as stars do when eyes get used to the night: it was always there, and never moves. My ship turns to it and flies off, until it is a spark in front of it. The picture goes dark, “End of Chapter 1” shows, and the title comes back.

**Echoes** are what the lost ships remember, shown as they were, alive, in the place where it happened. Each tells a whole story in about half a minute, and ends as the wreck I found. The garden on the Dark Moon remembers in the same way. One or two short sentences say what a picture can't: that a star was going out and the ship took its light back, that the other could have flown on, that the garden is a memory, and that the two seeds had waited too long.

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

## Chapter 2

It begins where Chapter 1 ends, in the far galaxy, with my ship as I grew it. It takes 30 to 40 minutes. The places are small and close together.

**The little stories are the heart of it.** They were Cameron's favorite part of Chapter 1, because they gave everything a purpose. The deeper meaning can stay quiet. Who a ship is, what it chose and what happened must be clear to somebody who plays for the first time.

### Making it clear

- **Remembering.** When I give light to a ship I have met before, 3 to 4 seconds of that earlier scene show, from the same angle, and then melt into the ship in front of me.
- **Names.** A small name shows beside a ship when I meet it, and the same name when it returns, under a short line of light in the ship's color. At the Center there are no names and no repeated lines: by then I know everyone by color, shape and flower.
- **Traces.** Each returning ship brings back a trace of the music from where I first met it: the same few notes on the same instrument, in its scene, at the Center and as I leave (see “The music of Chapter 2”).
- Every returning ship keeps its color, one unmistakable feature and its own way of humming.
- **The sky tells how long ago it was.** In a scene that lies far back the sky is still full of stars. In the old ship's scene they go out while it waits, until the sky is the empty one I know.
- Every scene has one clear choice, shows what the ship could have done instead, lasts about 30 to 40 seconds and ends on exactly what is in front of me.
- **Memories**, in the pause menu, has every ship I have met, linked by lines of light where their stories connect. Whoever I point at comes forward, says its line and lets its trace be heard. Any scene can be played again. Ships I have not met are only dim points, without a word.
- A **blind test** guards all this: somebody who sees only pictures from the game, in order, must be able to say who a ship is, whether they have seen it before, what it could have done, what it chose and why. The results are in `DECISIONS.md`.

### Names

| Name | Color | What it is known by | Where |
| --- | --- | --- | --- |
| The One Who Held On | gold | ice, and flowers closed around its light | the rings |
| The One Who Turned Back | violet | the scales of its shield | the storm |
| The Small One | pink | one root, burned black by the lightning | the storm, then the Nursery |
| The Last to Leave | teal | a forked crest of two branches, with a lamp at every tip | the Dark Moon, then the dust |
| The Two Who Slept | pale, nearly white | two closed shells side by side | the Dark Moon |
| The Two Together | blue and green | never seen apart, tied by a strand of light that tears once and is tied again | the Twins |
| The One Who Wanted to Know | silver | one great round flower on its nose, like an eye | the Edge of Time |

After the Dark Moon, two of my own flowers are always the color of the two sleeping seeds. The dead ships of the shore are strangers and have no names.

### The music of Chapter 2

It is still the lost ships' song, eight times slower, and the rule of the missing note holds everywhere: in the traces, the figures and the Memories page too.

| Ship | Its trace |
| --- | --- |
| The One Who Held On | splinters of glass over one long low note, from the rings |
| The One Who Turned Back | the rocking bass, drum and bowed strings of the storm |
| The Small One | the same rocking, two octaves up, on a harp |
| The Last to Leave | the garden's tune, which never got to its end until it gives its light |
| The Two Who Slept | two notes and a long silence; they never learned the song |
| The Two Together | two bells, always side by side |
| The One Who Wanted to Know | clocks that go around and run down |

Each place has a figure of its own that follows what I do: the shore's tide fills with my leaves, the Nursery's lullaby gains a voice with each seed, the Twins' bells meet when I fly in step, the clocks outside the black hole run faster the deeper I am, and every root of the old ship is one more low string. As I sail away at the end, each ship's trace joins my own song with the note that it hummed at the Center.

### New ways to play, without a new key

- **Something to do in every place before its scene** (see “How it plays”): riding beams of light from star to star, playing tag with seeds, flying in step, diving through moving openings and swinging out again, waking great roots in time with a heartbeat, playing back a song. Each is described with its place below.
- **Sail.** Near starlight my leaves open and catch it. Turning toward or away from the light changes how it carries me. It feels like flying downwind.
- **Pull.** Stars and the black hole tug at me, and I can swing around them for speed.
- **Growing.** I stay small through Chapter 1. In Chapter 2 I grow visibly with every place, and the camera stands farther back and I fly faster by as much, so flying feels the same. Only The Last to Leave stays enormous, because it is ancient.
- **The last stage of growth** comes with its gift. Seven slender boughs rise from my back, and each opens a flower in the color and shape of somebody I have met. The pale pair of the two who slept is there already. No word ever says so. At the Center each ship rises out of its own flower.
- An arch that has nothing to offer says so: every part is fully grown, or a part has grown here already.
- Give, light, shelters, growth, the wave and hidden flowers stay as they are. No enemies and no game over.

### The places

1. **The Dead Shore.** I arrive among countless dark, burned-out stars, and learn to sail in the light of the last one that burns, the port. If I give one of the dead stars light, it shows the ship it was for a heartbeat, gathers itself, and flares. Each is different. **To do:** the star that I light sends one wide beam through the dark, bent like a river, and it swings slowly. Inside it my leaves fill and it carries me to the next dead star, as long as I keep turning with it. If I fall out I keep my speed for a few seconds, the beam waits where it is, and turning back toward it is easy. Farther ahead than the light has brought me, the dark holds me: neither W nor Shift gets me anywhere. Only when I stay lost far out does the dark carry me gently back toward the last star, to try again. There are four stars and four rides, each harder: one bends, the next two also swing up and down and faster, and on the last a second star catches fire by itself and I change over where the two beams cross. Whoever stays in a beam always arrives, because it comes to rest on its goal.

Then three places, in any order:

2. **The Nursery.** Colossal dark pillars, lit by one small pink star and by the light I bring. **To do:** five seeds sleep in the shadow of the pillars. I weave between the pillars, find one and wake it, and it wants to play: it leaps off and runs a figure of eight around two pillars. I chase it and catch it. It waits when I fall behind and it tires, so it can always be caught. From then on it follows me for good, nothing can take it away, and its glow helps to light the way to the next. When I bring them to the pink star they settle around it, and it can begin. Remembering: The Small One, saved in the storm. The scene: it is fully grown, with its burned root. Others gather around it and hum. The way out is open, and some fly on. It could too. But it has seen seeds asleep in the cold, small and dark as it once was. So it spreads its roots, opens the same flower-shaped shield that once saved it, and becomes the pink star, and the seeds open in its light. It must feel like a celebration, not a death. *Reason: to pass on what it was given.*
3. **The Twins.** Two living stars of different colors, circling. I swing between them through waves of heat, flying in step with a memory of light: two small ships, blue and green, that lead me. They twirl around each other like birds, and each flies in its own way: the strong one sweeps wide and steady, the small one falls behind, darts past and rolls over for joy. The scene: one ship is strong enough to become a star, the other is too small. The strong one begins alone, and its first blaze is that of a great star. It sees the other falling behind in the dark, and stops. It goes back and shares its light, and that costs it: it dims, sheds leaves and closes flowers. It stops, could keep the rest, and gives on. They become stars together, and its own is now much smaller than its first blaze. So today the blue star is the smaller of the two. *Reason: to stay together.*
4. **The Edge of Time.** (Called `slow` in the code and in the address.) A black hole. The closer I go, the slower time runs, and I can see it: the stars outside wheel faster. The One Who Wanted to Know came here on purpose, to see how everything turns out, and is still alive in its own slow moment. **To do:** three rings of torn light turn around the black hole, one inside the other, each with a single moving opening that I have to meet and dive through. Touching a ring only pushes me back, and pressing against it only sweeps me along with it. After the scene the black hole holds me: I can rise only as high as I have flown around it, and once all the way around it flings me out. Nothing else gets me out. There is no price for taking my time: the same stars go out, at set moments of the story. The scene: seven ships arrive together. At the edge six stop, because they dare go no closer, and fly back the way they came. It goes in alone and holds fast where time almost stands still. For it only moments pass, while outside whole ages go by, so it never withers. The stars go out one after another, which looks like the end of everything. Then it sees me, and its flowers open: someone is still flying. When I come out, some stars in the sky are gone for good. That must be impossible to miss, but quiet. It is saved. *Reason: to know.*

Then:

5. **The Last to Leave.** An enormous, withered ship, alone in the dust, full of light it never used. It is barely alive, and the only other living ship I can touch. **To do:** the dust is so thick that I can't see it. A slow heartbeat, heard and seen as a faint pulse, leads me there. It is too weak to feel me, so I wake its five great roots first, one by one: I stay still beside a tip and press Space with each heartbeat, three times. A ring closes in on the tip and touches it when the heart beats. Holding the key does nothing. Quiet, and not hard, and a wrong moment costs nothing. Then I give it light and it slowly wakes. Remembering: Chapter 1's own scene, unchanged, on the same moon and with the same two seeds: the others fly on, it waits, promises to come back, and goes. The scene goes straight on from there, in the order in which things happened. It flies on alone. Only a star could wake the two, so it saves its light for them. Ages later and far away, others who have grown old become stars. It could too, and keeps its light, because it has promised to come back. When it turns around at last, it is too old and too far away, and its light runs out on the way. Nobody else from that garden is in the scene, and no star is born near that moon. Then, today, it has turned away, toward the Dark Moon. It sees the two flowers that I carry, its crest flares, it turns around to me, and “Those flowers…” stands beside it. My two flowers fill the picture, then the two sleeping seeds in the same light and with their name, then my flowers again. It leans down to them, its own flowers open, and it hums with me. It gives me all the light it was saving, and goes out at peace: “Thank you for carrying them.” *Reason: to go back for someone.* This is the emotional peak. Give it time and quiet.
6. **The Center.** The light it gave me makes me fully grown, as large as the others. **To do:** eight faint flowers of light, the places of the others, stand before me in the dark and hum the lost ships' song. Each has one note and lights up in its ship's color as it sounds. Then it is my turn: I point at them in the same order and press Space at each. First three notes, then five, then all eight. A wrong one only plays the phrase again, and what I have finished stays lit. After the eighth note the song waits, and my own empty place shines for a moment without a sound. It works without sound too. When all shine, the rings gather in an arc and one empty ring is left, in my own color, and I give it light. Then every ship I have met rises out of mine, one at a time, with its name, its line and its hum. The camera flies along all their places without a cut, and **no other scene is shown in between**: flashes of two seconds only pull the player out of it. They stand around the ring and look at me. One after another they turn to face the dark, in the same pose as the wrecks of Chapter 1. Now it is clearly a choice. They hum together, and the last note is still missing. They look at me. I drift to the empty place and my light begins to pour out. Then I pull back: I could fill it, but I am not ready. I sail on past them, into the dark that they face, and they grow small behind me but never go out before they are too far to see. The galaxy is dimmer than when I came.

   **How they stand.** Like friends, not in a line: in small groups, near and far, high and low, and nobody hides another from any side from which they are seen. They come, turn and hum in quiet. The line of the poem is the only text.

   **Where the dark is.** At the Center the dark lies ahead, on the far side from where I came in: the ships face it, and the way out leads into it. Everyone sails on, never back. Below them lies the galaxy's old golden light, a sea of stars from which the strings of the harp rise. (In the code the whole Center is written as if the dark lay toward +Z, and `turned` in `two/map.js` turns it around.)

### The lines

Each is shown once, as in Chapter 1.

| When | Line |
| --- | --- |
| The Dead Shore, as my leaves first catch the light | There lies the port; the vessel puffs her sail: / There gloom the dark, broad seas. |
| The Nursery | Souls that have toil'd, and wrought, and thought with me |
| The Twins | both with those / That loved me, and alone |
| The Edge of Time | whose margin fades / For ever and for ever when I move. |
| The Last to Leave | Made weak by time and fate, but strong in will |
| The Center | that which we are, we are; |
| Leaving | for my purpose holds / To sail beyond the sunset, and the baths / Of all the western stars, until I die. |

### Rules of Chapter 2

- The missing note stays missing everywhere, above all when everyone hums together at the Center.
- Never explain the cycle in words.
- The hollow space stays a quiet detail. Add nothing new about humans.
- There is a choice of chapters. Whoever has not finished Chapter 1 starts Chapter 2 with a well-grown ship, after a short look back at Chapter 1, with the names and the few words of its scenes.
- Beautiful and sharp on High in Safari. 60 frames a second where flying is hard; calm places may be heavier.
- What Chapter 2 changed in Chapter 1: the names, the burned root, the crest of The Last to Leave, the pale light of the two seeds and my two flowers, around which my other flowers leave room. The cleanup before the final chapter added the cradle and the bells. Nothing else, and old saves keep working.

### Phases of Chapter 2

1. **One thread: the whole chapter, rough but playable.** Simple surroundings, but real effort on the stories: poses, cameras, timing, remembering and names. The feel of sailing, pull and slow time. The Chapter 1 changes. A way to start at any place. Automated play in every order, and the blind test on every scene. Then stop and wait for Cameron's notes.
2. **Three threads, only after Cameron says go:** (1) the six places, each stunning and unlike anything in Chapter 1 or Explore; (2) the ships, the scenes, remembering, the last stage of growth and the gathering; (3) music, sound, names, the Memories page and the choice of chapters. Each returning ship brings back a trace of the music from where I first met it.
3. **One thread, only after Cameron says go:** play it repeatedly in different orders, critique pictures of every place and scene for at least six rounds, repeat the blind test, fix the weakest, check Chapter 1 and Explore, and post an honest list of anything still weak.

## Technical rules

- Voyage lives in its own folders and loads only when chosen. Explore is paused and its memory freed while Voyage runs. Reuse the ship, clouds, music and drawing code where it helps, without changing how Explore looks or works.
- Safari first. Beautiful and sharp on High, but steady motion and quick controls come first in the challenging parts: 60 frames a second there. Calm places can be heavier.
- Support reduced motion, mute and pause.
