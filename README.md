# MMG Charity Ride

A one-touch endless downhill snowboarding game for the MMG Christmas charity activity.
Players pick a colleague as their rider, pick the charity they ride for, and try to beat the shared record.
Plain HTML Canvas 2D, no libraries, no build dependencies.

## The ride

One control scheme (round 22: the main button works as in Version 23 again: hold to race, let go to jump; the round-21
brake stays).

Keyboard:

- **Space** (or **W** / **ArrowUp** / **ArrowRight** / **D**) = the main button: held on the snow = race (the racing tuck:
  board flat, body low, the race pose, a little more push and up to about +12 % over the speed cap), released = jump. A
  quick tap is a quick jump. The longer you race, the faster you go and the higher you jump (the jump grows with the speed,
  `jumpScale`). A release just after rolling off a lip still jumps (coyote time); a press-and-release within 0.25 s in the
  air is remembered for a moment and jumps right on landing (buffer);
- **ArrowLeft** (or **A**) held on the snow = brake: the rider carves across the slope (leaned back, snow spraying off the
  board's edge, a scraping sound) and slows to 60 % of the cruise speed (taken as at least 95 % of the soft cap) in about
  1 s, and stays there while held; let go and the speed comes back in about 1 s. Pressed while the main button is held, the
  brake ends the race and **cancels the jump**: releasing the main button afterwards does nothing (until it is pressed
  again). No braking in the air, on rails, cables, decks or structures' lines, or in the loop; the brake wins over race;
- in the air **ArrowLeft / ArrowRight** = backflip / front flip (scored alike), but only from a press made in the air: an
  arrow already held at take-off does not start a rotation; **ArrowDown** (or **S**) in the air = grab;
- **Tab** freezes the game for review (`reviewFreeze` in `config.js`), **Esc** or **P** pauses.

Touch: the whole screen is the main button (hold = race, let go = jump); one thumb button sits bottom left, **Brake**,
half-transparent and inside the safe-area insets (the hint bar moves up above it); in the air it backflips, a quick tap
on the screen grabs and a touch held in the air spins backwards (Version 23's one-handed flip). Mouse: the left button is
the main button, as touch.

Race and brake are extras, never needed to survive: a plain jump clears every obstacle and every fall-in gap at any
speed between full brake and full race, from anywhere in a window of at least 0.30 s (hitboxes are 80 % of the drawn
hazard; obstacle heights are capped; checked at the speed floor, the cap and the brake floor in `tests/mechanics.js`).
Every hole and launch lip has a marked speed strip over its last ~0.45 s that brings a braking rider back up to the speed
the hole was built for (faster riders are not touched; the holes keep their size), and a braked rider takes a rail or a
deck at no less than that speed. Braking costs: distance points follow distance, and the big-air and challenge chains
need their speed (a bot that brakes before every hazard scores about 10 % less than the safe bot; one that brakes all the
time about half).

Ramps (kickers, lips, crests, steps, rail kinks) never launch a rider who presses nothing: rolling over them is a
drop at most. They amplify a jump the player makes in the marked take-off zone. Heart arcs above them follow such a
jump; riding through with no input reaches at most the first (lead-in) heart. A full arc pays a bonus.

There is no ducking: speed comes from the slope, racing, speed strips and chutes, and clean landings; braking takes it away.

The ride passes through ten biomes drawn from the client's concept art, about 20–25 s each: a fixed opening sequence
(`biomeOrder` in `config.js`, default Zurich Lakeside only; the "Start in" picker, `chooseStartBiome`, lets the player open in any scene), then a shuffle bag of the others; after that,
all ten before any repeat, never the same twice in a row. Difficulty rises with distance,
not with the biome. Trick points get +0.25× per biome completed (up to ×4).

| Biome | Signature |
| --- | --- |
| Zurich Lakeside | benches and promenade rails to grind, bollards and rocks; **bench hop**, **rooftops** |
| High Alps | crevasses, cliff drops with big air; **chairlift**, **slalom gates** |
| Crystal Caverns | crystals and ice crevasses under the cave roof, the one giant ice loop (boost strip; no tap at its top since round 26); **crystal spring**, **ice arches** |
| Oslo Harbour | ice floes, jetties, the opera roof launch over the harbour; **boat hop**, **ski jump** |
| Aurora Tundra | thin ice that breaks under a slow rider, aurora ribbons to ride; **aurora gates**, **icebound ship** |
| Silver Birch Forest | stumps, streams, log bridges, a log deck; **log ramps**, **treetop walk** |
| Vienna Gardens | balustrade grinds, fountains, topiary, statues; **double flight**, **garden gates**, **glass house** |
| Red Rock Gorge | wide canyon gaps, a natural arch to ride; **rope bridge**, **sandstone spring**, **mine trestle** |
| Barcelona | wavy mosaic bench walls as rollers and grinds, planters; **mosaic snake**, **aqueduct** |
| Volcanic Coast | **geysers** erupting on a rhythm (they throw you sky-high), glowing cracks, a rock bridge; **basalt columns**, **steam pipeline** |

**Scene challenges (rounds 16–18).** Every scene has two or three challenges of its own, one of them a structure that takes the rider off the slope (round 18). Each is
optional (missing it costs only its bonus or the chain, never the run), needs nothing more than plain taps to survive, and
has its landing zones simulated like every other feature (the tapper bot meets no unreactable hazard). Each has a **hard
form** that comes in as the run gets longer (from ~40 % difficulty, more often later; `debug.hard` forces it on or off): it
is named "Pro …" in its callout and pays double. A visit's first set-piece slot is one of its scene's challenges (either,
a structure twice as likely as another, but never the one the scene showed on its last visit in this run), and if none has
come up by the visit's second pattern slot (round 18: in every scene), that slot becomes one, in place of a due big air too
while the last big air is under ~8 s old. Zurich's opening has one of its two challenges sixth. The first time a
browser meets one, a one-line hint explains it.

| Scene | Challenge | Rule and reward | Hard form |
| --- | --- | --- | --- |
| Zurich | Bench hop | 3–4 benches on a level terrace a hop apart: grind, jump at the end, land on the next. 15 × chain per bench, +40 for the row. | 5 shorter benches |
| High Alps | Slalom gates | A long gentle tuck lane with 4 gates (the piste-marker props); a gate passed fast enough (only a held tuck gets there) lights up, 15 × run of lit gates, all lit +50; the lane ends in a kicker. | 6 gates, higher speeds |
| Crystal Caverns | Crystal spring | A glowing crystal pad on the snow: a jump started on it is 1.5× stronger, the only way up to a high ice ledge on crystal pillars ("High line" +40); the low line rides underneath. | higher ledge and a second shelf a hop further on |
| Oslo | Boat hop | Sailboats frozen into the harbour ice, each deck (the hull rim) a short level landing: quick hops deck to deck, chain bonus. | 5 boats, shorter decks |
| Aurora Tundra | Aurora gates | As the slalom gates, the gate posts are the tundra's cairns, the rings light like the aurora. | 6 gates, higher speeds |
| Silver Birch | Log ramps | Logs lean on stumps (the delivered stump drawing holds up each top end): ride up a log, jump off its raised end onto the next. | 5 shorter, steeper logs |
| Vienna | Double flight | Two flights of garden steps with an iron handrail each and a landing between: grind, hop the landing, grind. | the second handrail is broken half way: one more hop |
| Vienna | Garden gates | Speed gates, the posts are the tall topiary. | 6 gates, higher speeds |
| Red Rock Gorge | Rope bridge | A plank bridge that sags under the rider; a jump off its rising far end is a ×1.3 spring launch ("Rope spring" +30). | two bridges back to back |
| Red Rock Gorge | Sandstone spring | A marked sandstone slab is a spring pad up to a high rock ledge on sandstone pillars. | as the crystal spring |
| Barcelona | Mosaic snake | Mosaic bench units (the delivered `wall`) alternately low and high on a terrace: hop up, hop down, chain bonus. | 6 shorter units |
| Volcanic Coast | Geysers | Each geyser bubbles and glows for 0.8 s, then erupts for ~1 s; riding over (or into the plume of) an erupting one throws the rider ~4 rider heights up; chains pay 25 × chain. | 5 geysers, 0.62 s eruptions |
| Volcanic Coast | Basalt columns | Basalt columns of different heights on a level lava plateau: hop from column top to column top. | 6 narrower columns |

**Structures that leave the slope (round 18).** One per scene, each a challenge (`src/56-structures.js`). The line starts
low (a tap hops onto it, like a rail) on a crest or at a station; then the slope drops away under it (a cliff or a retaining
wall) and the rider runs three or more rider heights over the ground for 1.5 s or more (`stats.offSlopeBy`), on a structure
whose supports stand on the terrain. It ends at a station, on the snow or at a marked take-off (an orange post) over a
landing hill. Ridden to its end it pays +60 ("Pro …" +120); the Pro form cuts the line into pieces that each end on a
support, every hop pays as a chain (15 × chain, ×2). A rider who misses the entry rides the slope underneath: one big
step-down and nothing else until he has landed again. While the rider is at a structure the camera frames it from its top to
the ground under it.

| Scene | Structure | Ride | Pro form |
| --- | --- | --- | --- |
| High Alps | Chairlift | A top station (the bullwheel in its steel frame; the code-drawn hut was removed in round 26) on a cliff-top platform, two towers (footing, tapered mast, crossarm, sheave train) down the valley, a lower station with an unloading platform. The haul cable runs bullwheel to bullwheel over every tower head and sags between them; chairs hang under it, evenly spaced. Jump onto the cable at the top station, grind it down the valley, drop off onto the unloading platform. | a sheave guard over every tower head: hop over each |
| Zurich | Rooftops | A row of old-town houses stepping down a steep lane: ride the snowy ridges (a small step down at each party wall), off the last gable. | two alleys between houses to hop |
| Crystal Caverns | Ice arches | A natural ice arcade on crystal pillars, from the crest across the drop and down to the cave floor. | an arch fallen in: hop between two pillars |
| Oslo | Ski jump | The in-run on a steel trestle from the crest (the code-drawn start hut was removed in round 26), the take-off table, the landing hill with a K-line (blue): land past it. | the red K-line, farther: only a jump at the table edge reaches it |
| Aurora Tundra | Icebound ship | An old ship frozen fast at the edge of the ice shelf, its bow out over the lower ice on pressure ridges: ride the deck, fly off the bow. | a second wreck on a pressure ridge, a hop from the first one's bow |
| Silver Birch | Treetop walk | Plank platforms round tall bare birch trunks, rope spans between them, a long stair-span down to the snow. | two spans missing: hop platform to platform |
| Vienna | Glass house | A palm house below the upper terrace: an iron footbridge from the terrace onto its long glass roof, over the dome, off its far end. | two glass houses with a garden between them |
| Red Rock Gorge | Mine trestle | A cart track on timber bents from the crest (the code-drawn mine mouth was removed in round 26) across a side canyon, off the buffer stop. | two bents burnt out: hop the gaps |
| Barcelona | Aqueduct | Stone arches on tall piers carried across the hillside, a mosaic band along the channel, off the end pier. | two arches fallen in |
| Volcanic Coast | Steam pipeline | A clad steam pipe on steel stilts from a blind flange on the crest (the code-drawn plant, its stack and steam were removed in round 26), over expansion loops, down the lava slope, off the end cap. | cut at two valve houses: hop pipe to pipe |

A census of generated worlds (round 18, `__mmgDebug.genWorld(...).chal`) counts a scene's challenges per visit: as the first
scene 1.0–1.4, on later visits 1.0 (Zurich, Barcelona) to 1.16 (Volcanic Coast); about two thirds of them in their hard
form. A structure is picked twice as often as another challenge (the others also come up inside lines), and no scene opened
two consecutive visits with the same challenge (0 of 174 in 12 very long worlds).

**Landing spacing (round 18).** A player may jump off the end of any rideable or at any launch lip. Every rail end, span,
terrace edge, structure end and the chairlift's lower platform now reserves the landing zone of a full jump at the fast
design speed (before, plain rails only reserved room for rolling off the end: a jump there could land on the next hazard,
found by a scan after a round-17 tapper run crashed on an ice block; that crash itself did not recur in 16 five-minute
runs). `tests/audit.js` scans roll-offs and full jumps from every lip and end in
200 worlds: none leaves less than 0.30 s before the next hazard's input point (the shortest is ~0.5 s).

**Big-air spacing (round 18).** Only features that are a big air in themselves reset the big-air timer (big kickers,
cliffs, step-downs, gorge launches, the ski jump): the geysers, the spring ledges and the other structures no longer do, so the
next big air comes due right after them; a geyser field opens with a big kicker when the last big air is over ~2.5 s old; a
challenge replaces a due big air only while the last one is under ~6.5 s old (was 8); and Zurich's scripted opening gives
way to a due big air after its own big kicker. `tests/density.js` names the patterns around the three longest big-air gaps.

**Power-ups (round 17).** Only Magnet and Shield remain (see Upgrades below).

**Sound (round 17).** The board's sound has continuous channels (round 21 adds a third, the brake's scrape): snow (while the board touches snow, the loop and the
snowy spans and the snowy tops of the round-18 structures) and grind (only on rails, benches, decks, the rope bridge, the lift
cable, the mine track and the steam pipe). Both follow their target with a 20 ms
time constant, so the snow sound is gone ~60 ms after take-off without a click and back as fast on landing; the air, a
crash, a pause and the Tab freeze are silent. `__mmgDebug.sound()` reports the commanded levels (tested in `tests/mechanics.js`).

**Layout rules (round 17).** Nothing is drawn in a hole but the hole itself (the stream stones and the drifting floe are
gone); decoration never stands in or over a hole, on a lip, behind a rideable, on a terrace, steps or a challenge piece;
hazards never stand at a hole, on a lip or under a rideable; rideables never cut the snow, each other or a hole they do not
bridge; hearts and items never sit in the snow, a hazard or furniture; landmarks never overlap; foreground silhouettes fade
out of the way of the rider and the next hazard. `tests/audit.js` checks all of it on 40 worlds per scene.

**Look.** The camera keeps the rider at about 7 % of the view height in landscape (4.5–5 % on phones,
scale follows the window height) and low in the frame, so the backdrop reads like the client's reference picture;
it pulls back slowly with speed and, for a big feature (big air, launches, structures, the loop), eases out on the approach, never at take-off.
Round 19: an ordinary jump never zooms; zoom-out is limited to ~10 % per second and zoom-in to ~6 % per second, both eased; the zoom is held
until 0.8 s after a landing and never let in while airborne. Round 26 (table `CAMZ` in `src/60-player.js`): the view stays at its base zoom and pulls back only for what it must
show. Speed: what the rider rides towards (a ground obstacle and its warning sign) is in view at least 0.9 s before he reaches it; on a phone 0.65 s,
after the rider has moved from 25 % to 14 % of the width for reach (a phone's view is ~550 px of slope at the base zoom: a close view and 0.9 s of
warning cannot both be had there). At 1280×720 that needs no pull-back up to about 1350 px/s. A big air pulls back only as far as its landing needs
to be in view half a second before touchdown (from the flight's fall height; nothing under ~600 px of fall), starting only as early as that takes;
a drop off a rail's or deck's end the same; a structure at most 10 % (14 % on a phone); only the loop and the big ski hill take what they need. An
ordinary jump never pulls back, and the way back to the base zoom goes on through ordinary jumps (rates: out ~14 % per second, in ~16 %); it waits
0.3 s after a set piece, goes only as far as the next big air will need if that one starts within 2.6 s (no zoom-in just before the next pull-back),
and in a tall flight outside any set piece only as far as that flight's own landing needs. The speed's zoom moves only when the rule's value leaves
a narrow window around it (5 % further out, 2 % closer: no breathing with every bump), except at the base zoom, which is always reached. Round 20 rebuilt the panning around the rider: on the snow the rider's middle sits at
62 % of the view height over the snow's height averaged over ±0.6 s of travel (known terrain, so the frame bends early and gently through a crest
or a chute's end); in the air after a take-off from the snow the frame keeps following that averaged snow (a hop happens inside a still frame),
otherwise a Hermite curve from the take-off to the predicted landing (rails and decks included) with no step in velocity at either end; before
a structure's or rail's end with a drop beyond it the frame eases down early. The rider's middle is kept inside 36–60 % softly and 30–68 % hard.
Both axes follow through critically damped springs with no rate switches; vertically the camera's speed relative to its reference is at most
0.45 view heights per second and its acceleration 1.2 per second squared (`tests/camera.js` checks it at 1280×720, 1612×822 and 390×844).
The snow is one clean band with a soft highlight. Every biome has its foreground layer again (silhouettes passing in
front, one shared slot grid so pieces never overlap; Zurich's SVG tree, rocks and posts are rasterised at the size
they are drawn and their traced outlines smoothed). Every fall-in gap is a gorge with
snow-capped rock walls (ice in the Alps and caverns, red rock in the gorge, basalt with a faint glow on the volcanic
coast); the tundra's thin ice is a snow bridge over a gorge that gives way under a slow rider.

**Flow (round 7).** The level is a chain of flowing lines (at least six per biome, never the same twice in a row):
optional features (kicker chains where each landing is the next take-off, long rails that run down, go flat and kink
up into a launch, rail-to-rail transfers, rails that end at a gorge lip, speed strips, crests, step-downs, heart
streams) between forced ones (hazards, two or three gorges in a row), boost strips and steep chutes as breathers, set
pieces in between, and a big-air feature every ~8–9 s (launch ramp, cliff launch, long step-down into a rail, gorge
jump from a raised lip, ramp-to-ramp transfer, rail into a launch ramp) with ~1.5–3 s of air onto a long clean landing
slope. Late runs add late-only gauntlets. Big air scores air time and height ("Big air 2.3 s ↑6×"). Jumps are
snappier (stronger gravity, same height) and speed is ~25–30 % above version 7 on screen; the soft cap keeps creeping
up with distance, and the board holds the snow over gentle bumps (lips, kickers and edges still launch).
The round-7 overhead hazards (branches, icicle blocks) are gone; round 19 brings overhead pieces back, each held by a post, a pole, a trunk or the cave roof (see below).

**Readability rules.** Hazards (every biome, all standing on the ground) are dark silhouettes ~0.9–1.0× rider height (they grow a little late in a run) with
a snow cap and a warm-red rim that pulses once they are within reaction distance; anything rideable (benches, rails,
balustrades, logs, arches, ribbons) carries a scarf-orange edge strip; decor stands behind the slope's snow edge
(round 26, the back plane: drawn before the terrain so the snow edge covers the foot, smaller, sunk and tinted towards the scene's haze, lamp posts too; pieces of obstacle size are set back most) and never on the riding line; only hearts and pick-ups glow gold. Upright man-made
objects stand only on level ground: terraces held by a retaining wall (Zurich stone, Vienna balustrade, Oslo quay,
Barcelona mosaic, a log deck in the forest; round 26: each ends in a clean upright end wall from its top edge down to the landing
snow, no piles under it and no ground outside it, `World.wallDrop`) or short level plazas; natural hazards lie with the slope, their base
under the snow lip. The first time a browser meets a hazard kind, a one-line hint says what to do.

**Difficulty.** Something to do from the first second, a real hazard within ~4 s (one of each basic kind in Zurich). Hazard density,
hazard chains and close pairs, hazard size, gap width and speed all ramp with distance (full by ~7 km, then a slower
overdrive); every forced input comes a reaction time after the landing zone of whatever came before (landing zones are
simulated: a fast rider's full jump), so the perfect bot never meets an unreactable hazard. Tuned against two human-like bots
(`debug.autopilot: 'newcomer' | 'skilled'`: reaction delay, timing jitter, occasional misjudgment, limited look-ahead).

**Run-ending hazards (round 19).** Every scene has new kinds from at least two families, drawn in its look and attached to something visible:
overhead pieces you ride under and must not jump into (caverns stalactite, tundra ice lintel,
birch low limb, Vienna pergola, gorge overhang; until round 26 also the Zurich girder, the Alps lift rope, the Oslo mooring line and the Barcelona balcony, which are grind pieces now, see below); rolling ones (round 26: already rolling when they first come into view on any screen, set off `ROLL.view` = 4200 px ahead of the
rider, no heap; ball and rider reach a planned meeting point together whatever the rider does), jumped
like a ground hazard (once passed they are harmless, keep rolling, fall behind and are removed out of view) (Alps snowball, caverns ice ball, Oslo barrel, birch log, gorge boulder, volcanic lava bomb); timed ones that warn for 0.8 s
and are live 0.9 s of every 2.4 s, passed while they rest or jumped (Vienna jet, volcanic lava spurt; Barcelona's swinging gate was removed in round 26, the scene keeps its balcony and its planters). None needs a tuck, a
flip or a power-up. The first minute is unchanged; overhead kinds unlock at 3.0 km, rolling at 3.9 km, timed at 4.8 km, pairs at 6.5 km
(≈ 2:10); a kind's first two meetings come alone, in the easy form, with calm around them and a hint the first time. With the Shield on, rolling kinds and
the brittle overhead ones (stalactite, ice lintel, low limb, pergola, overhang) shatter ("Smash"); a grind piece (girder, lift rope,
mooring line, balcony) lifts the rider onto its top, where he grinds on, and a live jet or spurt deflects him through ("Deflect"); the run goes on either way. Code: `src/57-hazards.js`.

**Grind pieces (round 26, family `grind`).** The Zurich girder, the Alps lift rope, the Oslo mooring line and the Barcelona balcony
stand low and block the slope: there is no way under. Riding into one ends the run; a jump that comes down on its top is a grind
along it with the ordinary rail mechanics (score "Girder grind" / "Rope grind" / "Balcony grind", hearts along the top, a hop off
the end). A piece is the delivered section repeated end to end (3 to 6-9 sections), as long as the jump that clears its front face
flies plus a margin: a jump over the face comes down on the top, not behind it. Each section follows the snow between its ends. The
table `GRIND` in `src/57-hazards.js` holds each kind's top over the snow (girder 40 px, rope posts 60 px with the rope sagging 24 px
between them: the delivered sag drawn at 0.6 of its height, balcony railing 56 px: none higher than a bench, 66 px, all within a
plain tap jump at the slowest speed, see the `grindTop` rows of `__mmgDebug.jumpTable()`), the section's length and where in the
delivered artwork the line runs. They are drawn before the terrain, so columns and posts go down behind the snow edge; the balcony is
the art's slab, railing and pots without its house. Bots and the fairness monitor see an ordinary 60 x 30 px obstacle at the front face. Unlock distance as
the overhead family (3.0 km); in a pair the grind piece comes first. Hint: "Low girder: jump onto it and grind." (and the like).

**Warning sign (round 26).** Every piece that ends the run carries a small red triangle with a white "!" in addition to its red rim
(`config.js` `obstacleWarning`, default true): over a ground obstacle, hanging under an overhead piece's uphill end, beside a grind
piece's front face, carried along by a roller, over a giant from its tell on. It pulses (scale 1 to 1.15 with a soft halo, twice a
second, all signs in phase; still under `prefers-reduced-motion`); a fountain jet or lava spurt at rest shows it still and dimmed.
It is shown from the moment the piece is in view until the rider is past, never on anything harmless, and moves up where a heart is
in its place. Two pre-made sprites drawn with `drawImage` (`drawWarnings` in `src/75-render-world.js`), fixed in size on screen
(the rider's head at the pulse's peak, 10 to 16 px; on a phone 10 to 11.5 px). Debug hooks: `__mmgDebug.warns()`, `warnCheck()`, `warnContrast()`.

**Barcelona backdrop (round 26).** Under the skyline the city carries on down towards the slope: two more rows of the delivered city
strip (`config.js`, biomes.barcelona.art.layers, marked M2-H), nearer, lower and paler, so a high or pulled-back view shows roofs in
morning haze where there was a blank band of mist. Both rows use the strip without the sail-shaped tower (it stays a single
landmark in the first row), every second copy mirrored; the layer flag `seamless` (`src/70-backdrop.js`) keeps mirrored copies
stretched to their slots, edge to edge. tests/backdrop.js checks the rows (present, hazed, no seams).

**Giant rollers (round 22).** Late in a run (from ~5.6 km) a ball two rider heights across, the scene's own roller kind
scaled up, comes in two forms (src/58-giants.js). *Crossing*: it rolls down a chute from the hillside behind the track and
crosses it in ~0.55 s; a rumble and falling snow at the chute's top 1.5 s before it reaches the track, a striped mark where it
crosses. Brake to let it pass, or jump it. *Chasing*: it breaks loose behind the rider at 1.45 x the soft cap (an arrow at the
left edge while it is off screen) and smashes on a rock buttress after 3.2 s; race to stay ahead, or jump as it reaches you
(it rolls under the jump). The first two of each are an easy show; the Shield does not stop them. `__mmgDebug.giantTrial`
plays scripted inputs against one (tests/mechanics.js, "scripted").

**Delivered obstacle art (round 22).** With art/<scene>/obstacles.svg present, the delivered group is the obstacle: the code
drawing adds only what the art does not bring (a hull, the cave roof, background trees, walls), bridge-like pieces get
the art's own support mirrored at their left end, a 3-px stripe runs exactly along an overhead underside, every art piece gets
a dark outline (~1.5 screen px), ropes a dark under-stroke, balls a non-rotating shade, a dark ring and a warm outer ring (the
heaps the balls left are gone since round 26). Art kinds must reach a contrast of 25 (others 20).

**Hazard look (round 21).** Every run-ending hazard speaks one danger language: a body darker and more saturated than the
scenery, a thin bright rim on the side the rider comes from, red-and-dark warning stripes on the edge that hurts and a
soft contact shadow; the old ground hazards get the shadow, a bright rim (a dark outline for light drawings) and their
red glow. Each new kind is built into something that belongs where it stands (a footbridge with both abutments, lift
pylons, a quay crane and a moored boat's mast, a real birch in the tree line, a run of pergola columns, a
rock wall, a whole house front, an ice arch on two feet, a lower piece of cave roof; a rolling thing
leaves a track in the snow (the heaps uphill of them went in round 26); a real fountain, a fissure field). `tests/contrast.js` (run by the audit) measures each kind against what is behind it in play.
Ordered artwork (`art/<scene>/obstacles.svg`, groups and positions in `art/obstacles-prompts.md`) is picked up by the
build when it arrives: the hazards then take the art's dimensions and draw it as their core (balls rotating), with the
surroundings and the danger language around it; without the file the code drawing stands in.

**Set pieces (round 19).** Optional, fair when missed, with an easy and a Pro form, a hint and a callout: the Alps mega ramp (a long steep in-run,
a tall curved kicker and a long flight over the valley; scored by air time), the Barcelona awnings (bounce from one to the next; the birch fir tops were removed in round 26),
the gorge wall ride (up a curved sandstone face to its top), the tundra ice bridge (falls away behind the rider) and the caverns ice tube (a
speed strip inside a translucent tube). Code: `src/56-structures.js`.

**Round 26, first milestone.** Removed: Barcelona's swinging gate, the tap at the top of the loop (a tap inside the loop
does nothing and queues no jump), the birch fir tops, the code-drawn buildings at the start of the set pieces (lift hut,
ski-jump hut and judges' tower, mine mouth, geothermal plant), the heaps of the rolling hazards, the mooring posts and
pebbles of the shore connector (thin snow ripples instead). The banner gate, flags, masts and distance boards of the big
jumps stand on the ground before the lip, each foot at its own ground height, drawn behind the snow edge
(`rampPosts`, `drawRampBack`; `tests/visual.js` checks every foot). Harmless standing pieces are on the back plane
(`decorPlane`); Vienna's tall topiary cones are no longer placed along the track (they share their shape with the
topiary obstacle) and the cone row of its near backdrop is smaller and hazed.

**Artwork loading (round 26).** Nothing is decoded on a frame: every size of a picture is made by `createImageBitmap`
with the resize options (bitmaps from the fetched file, vectors from the loaded image, both off the main thread) and
then only copied into its canvas; the alpha grid of the foreground pieces, the lit windows of the towns and the arch
openings of a landmark are read from small bitmaps at load, never from a scaled GPU canvas (that read was the 0.5 s
stall of round 25). The strips and foreground pieces of the next scene are scaled as soon as its files are in. A cached
world drawing is made again only when a picture it uses changes (`Art.ver`), not when any picture arrives.
A vector without a width and height of its own (most strips) makes an empty bitmap in Chromium, so it gets a copy with
its natural size written in and `preserveAspectRatio="none"`: without that the whole-pixel size letterboxes the
drawing and the strips of a plane no longer butt (seams). tests/backdrop.js compares both ways pixel by pixel.
`debug.artBitmap: false` takes the old way (as does a browser whose `createImageBitmap` fails the check at boot).

Biomes join through a connector that suits the pair: a ridge crest with a fog bank, a cave mouth, the forest
thickening, or a shoreline (each with a feature of its own).

Upgrades sit on risky lines (over a gap, above a ledge, on a big-air arc, at the end of a
rail); one is active at a time with a HUD timer. Since round 17 there are only two: Magnet (8 s, hearts fly to you) and
Shield (6 s, a translucent bubble around the rider: obstacles shatter on it and score “Smash”; it does not help over
holes, which still need a jump).

Tricks (big air, backflips, grabs, grinds, loop, geyser launches, hop chains, rope springs, cliff drops, close calls) add to a chain shown above the rider
with a callout ("Grab + Backflip", "+45" under it); a clean landing banks chain × biome multiplier, a crash or sloppy landing
loses it. (M3b) The callout stands centred in the upper middle of the screen (its name at a third of the height, 1.5 × the
old size, a long combo name on two lines and shrunk to fit a phone), with a quick pop the moment the trick is finished;
the points under it in the scarf colour with the scene multiplier when it is above ×1 ("+360 ×1.5"); held 1.4 s, then it
drifts up and fades. It keeps under the scene banner and under the level-up stamp while they show, and above the rider. Rival flags mark where the top 10 players' best runs ended.

**Hearts multiplier (round 27, Version 33).** A heart is worth 5 points × the hearts multiplier when it is taken, ×1 up to
×5 (the coral plaque in the HUD, with its gauge under it). The gauge fills with the trick points of every chain landed
clean, before the scene multiplier; a chain of different kinds of trick (flips, grabs, big air, grinds and rides, the loop,
hop chains, gates, springs, geysers, structures) fills more (+35 % per further kind, up to four). Clean, Gap, Close call,
Cliff drop, Thin ice, Smash / Deflect and Heart arc score as before but fill nothing, so a plain jump gives nothing. Full =
the next level (M3b: a big stamp in the middle of the screen, the coral plaque with "×3" and a snow ribbon "Hearts",
"×5" / "Max" at the top level; it pops in, holds and fades in 1.2 s, a newer level up replaces it; the HUD plaque pulses
and glows once, a few hearts burst from it and a short rising sound plays, a step higher for each level; under reduced
motion only a fade. It replaced the small "Hearts ×3" tag under the plaque, which covered the hearts count on a phone.
The hearts on the slope glow stronger); each level needs more (120, 200,
300, 420 points). On the snow with nothing going on the gauge drains, faster at higher levels (4, 18, 35, 55, 80 points a
second, after 0.6 s of grace); empty = one level down, restarting half full (never straight to ×1, a step down is quiet).
A lost chain costs a quarter of the gauge, not a level. The bots (tables in the round-27 notes): a newcomer stays near ×1,
a rider with a trick every few seconds holds ×2–×3, only sustained, varied tricking reaches ×5. The scene multiplier for
tricks is unchanged. The end sheet splits the score into distance, hearts (with the highest multiplier reached) and
tricks. Scores from before Version 33 are not comparable (hearts were 5 points flat): clear the board at launch.

**Menus (round 27).** The menus stand on the client's still illustrations (`art/ui/scene-*.webp`, originals in
`assets-src/ui2/`). Behind the title, the rider choice and the charity screen the start scene's demo world still runs,
unseen under the picture (10 draws a second, as before Version 33), so its strips, props and obstacles are made before the
ride: it opens on its scenery, without a stall at its first hazards. Nothing runs behind how to play and the leaderboard. Plaques, buttons, cards, the tray and the footer are the client's SVGs
in `art/ui/` (sliced with CSS `border-image`, so a plaque takes text of any length: only its middle stretches). Type:
Rubik from Google Fonts. `showRoleLine: false` in `config.js` hides the role line on the rider's nameplate.

**Scene art at the start (round 27).** The start scene's files are asked for first; nothing of another scene goes out
until each of them has loaded or failed (at most 10 s). A layer with delivered art never shows its procedural stand-in
while the art is on its way: the sky and the snow show, and the art fades in over 0.4 s once it is in (the same at a scene
change when the next scene is not in yet). The painters remain for art that fails to load.

## Project layout

| Path | What it is |
| --- | --- |
| `game.html` | The page as an HTML fragment (used as-is for the claude.ai Artifact preview). |
| `config.js` | Everything organisers edit: roster, charities, donation rule, UI text, leaderboard URL. |
| `src/` | The game source, split into plain scripts sharing one scope (core, leaderboard, rider art, input, biomes, art loader, world, patterns, player, backdrop, world rendering, UI). |
| `game.js` | **Generated** by `scripts/build.js` from `src/` (concatenated into one IIFE) and committed, so `game.html` works without a build. |
| `art/` | Biome art (see `art/README.md`); `art/zurich/` holds the client's Zurich strips and props, `art/reference/` the concept images. |
| `tests/` | Playwright and Node test suites (see `tests/README.md`). |
| `photos/` | Rider portraits (384×384 PNG cutouts), referenced from `config.js`. |
| `scripts/build.js` | Bundles `src/` into `game.js`, builds `public/` (full `index.html`, config, game, photos, art) and regenerates `lib/ids.json`. |
| `api/scores.js` | Vercel serverless function: `GET` / `POST /api/scores`. |
| `lib/scores-core.js` | Validation, best-run-per-player and ranking, shared by Vercel and the local server. |
| `lib/store-upstash.js` | Storage on Upstash Redis (REST API, plain `fetch`). |
| `lib/store-file.js` | Storage in a JSON file (local dev / simple self-hosting). |
| `lib/ids.json` | Rider and charity ids the server accepts. Generated by the build; a copy is kept in the repo. |
| `server/server.js` | Local server: serves `public/` and the same API backed by `server/data/scores.json`. |

## Run locally

Requires Node 18 or newer. There is nothing to install.

```sh
npm run dev            # = node scripts/build.js && node server/server.js
# or
node scripts/build.js
node server/server.js  # http://localhost:3000
PORT=8080 node server/server.js
```

Scores are kept in `server/data/scores.json` (override with `SCORES_FILE=/path/to/file.json`).
Re-run the build after editing `game.html`, `config.js`, anything in `src/`, `photos/` or `art/`.
Never edit `game.js` by hand: it is regenerated from `src/`.

## Deploy on Vercel

1. Push this folder to a Git repository and **import it as a new project** in Vercel.
   `vercel.json` already sets the build command (`node scripts/build.js`) and output directory (`public`).
   No framework preset is needed.
2. In the project, open **Storage** (or the **Vercel Marketplace**) and add the **Upstash Redis** integration,
   connected to this project. It sets `KV_REST_API_URL` and `KV_REST_API_TOKEN`
   (`UPSTASH_REDIS_REST_URL` / `UPSTASH_REDIS_REST_TOKEN` also work if you set them yourself).
3. Deploy (or redeploy, so the function picks up the new environment variables).

Without those variables `/api/scores` answers `503` and the game shows "Leaderboard offline",
saving scores on each device only.

## Leaderboard

The game picks a backend at runtime:

1. **REST** when `leaderboardUrl` in `config.js` is set (default `"/api"`). Each browser gets a random
   player id (kept in `localStorage`) plus the nickname the player types. A run is sent only when it
   beats that player's own best. The list refreshes when the leaderboard or game-over screen opens and
   every 20 s while it stays open. Requests time out after 8 s; on failure the game falls back to the
   local board with a visible "Leaderboard offline" note. If nothing answers at that URL at all (404),
   it falls through quietly.
2. **claude.ai Artifact `db`/`user`** when the page runs inside the Artifact viewer.
3. **This device only** (`localStorage`) otherwise.

REST contract:

- `GET /api/scores?limit=100` → `{ "scores": [{ "id", "nick", "rider", "charity", "best", "hearts", "heartPts", "dist", "at" }] }`, best first, one row per player (`heartPts` is `null` for entries from before Version 33).
  `id` is a public hash of the player id; the private player id is never returned.
- `POST /api/scores` with `{ "playerId", "nick", "rider", "charity", "score", "hearts", "heartPts", "dist" }` → `{ "ok": true, "id", "best", "rank" }`.
  `heartPts` (optional, Version 33: the run's heart points) must lie between 5 and 25 points per heart and not above the score.
  The server keeps the best run per player; `dist` (integer metres, 0–1,000,000) is stored with that best run and drives the rival flags. It checks that `rider` and `charity` exist in `lib/ids.json`, trims the
  nickname to 24 characters without control characters, accepts integer scores up to 5,000,000, caps request bodies at
  2 KB and rate-limits each IP (12 posts and 120 reads per minute).

To use a leaderboard on another host, set `leaderboardUrl` to its base URL (for example `"https://example.org/api"`).
Set it to `""` to use only the Artifact or local board.

Note: this is a friendly company game, not an anti-cheat system. A determined player can post any score that passes
validation. If needed, the organisers can edit or delete entries in the Upstash console (`mmgride:scores`, a sorted set,
and `mmgride:players`, a hash) or in `server/data/scores.json`.

## Editing the game

All edits go in `config.js`. Run `node scripts/build.js` afterwards (Vercel does this on every deploy),
which also regenerates `lib/ids.json` so the server accepts the new ids.

- **Roster**: entries in `roster`, shown in this order. Each has `id`, `name`, `role`, `photo`
  (`photos/<id>.png`; falls back to a drawn portrait if it fails to load) and a `look` for the drawn rider:
  `skin`, `hair`, `hairStyle` (`short`, `swept`, `slick`, `quiff`, `sidepart`, `buzz`, `bald`, `long`,
  `longwavy`, `wavy`, `ponytail`, `curlybun`, `mediumwavy`, `sideswept`), `glasses`
  (`round`, `rect`, `thinround`, `thinrect`, `rimless` or `null`), `beard` (`full`, `short`, `stubble`,
  `moustache` or `null`), `beardColor`, `jacket`, `pants`, `board`, `scarf`.
  All riders play identically; the look is cosmetic only.
  Removing a rider: delete the entry and the photo. Existing leaderboard rows for that rider stay, shown as "Unknown rider".
- **Charities**: `charities` entries with `id`, `name`, `blurb` (one line) and `color`.
  Keep ids stable once people have played.
- **Donation rule**: `donation.split` is the percentage for rank 1, 2, 3, … (default `[50, 30, 20]`).
  Each player counts once with their best run; if two podium players ride for the same charity, their shares add up.
  Set `donation.pot` to a number (for example `5000`) to show amounts in `donation.currency`; leave it `null` to show percentages only.
- **Text**: `strings` holds the titles, buttons and help line.
- **Biome order**: `biomeOrder` is the fixed opening sequence (default `['zurich']`); `chooseStartBiome: true` shows a "Start in" picker on the charity screen and the game-over card; the rest follow from a shuffle bag.
- **Biome art**: `biomes.<id>.art` lists each biome's layers, foreground and props (see `art/README.md`); Zurich and the High Alps use the client's SVG sets.
  `biomes.zurich.art.variant` is `'flat'` (the client's SVG layers, lit in code; default) or `'painted'` (the WebP strips).
- **Inspect mode** (for the organisers, not for players): `inspectMode: true` (default) lets you look through a generated
  level at your own pace. Open it with the address ending in `#inspect`, Shift+I on the title, or by holding the title's
  name for 2 s on a phone. Drag, wheel or the arrow keys move along the level (Shift: fast, Home: the start); pinch,
  Ctrl+wheel or + and − zoom ("Fit": about 600 m in view, "Play size": the zoom of a ride). The panel picks the scene the
  level starts in, the seed ("New level"), a distance to go to, "Everything unlocked" (every obstacle kind and set piece
  early), the time (play, pause, step: timed pieces and rollers move or stand), a rider standing at the centre for scale,
  and the overlays: names (name and family of every piece), danger zones (what ends a run in red, harmless decoration in
  teal), the intended line (hearts, where to jump, where it comes down) and a metre ruler. "Find" steps from one piece to
  the next or the previous, optionally only one family or kind. The level is generated ahead as you go and kept, so going
  back shows the same pieces. Nothing in this mode starts or ends a ride, submits a score or touches the leaderboard;
  Escape or ✕ goes back to the title. There is no "ride from here". Set `inspectMode: false` to switch it off (e.g. for the launch).
- **Debug** (testing only, keep the defaults for real play): `debug.autopilot` is `false`, `'safe'` (handles hazards)
  or `true` (also flips and grabs); `debug.startBiome` starts runs in a given biome (instead of the `biomeOrder`
  opening). Test-only keys: `timeScale`, `upgradeRate`, `upgradeKind` (`magnet` or `shield`), `hard` (force a challenge's hard form on or off), `patterns` (force a pattern
  id per slot: `H`, `J`, `S`, `B`, `L` for a line, `A` for a big-air feature), `iceNeed`, `seed` (fixed world), `freezeAt` (stop the simulation at a time, for matched screenshots), `skip` (draw passes to leave out, for profiling), `lowBackdrop` (backdrop at 2/3 resolution), `calm` (seconds before the first forced input), `startDist`
  (metres of difficulty to start with); `autopilot` also takes `'newcomer'` and `'skilled'` (human-like test bots). Runs with these settings still post scores, so don't publish with debug options switched on.

## Rider sprites

Riders are drawn from full-body sprites where they exist: `art/riders/<roster id>/neutral.webp`, `jump.webp`,
`race.webp` (512 × 512) and `thumb.webp` (160 × 160), with `art/riders/manifest.json` giving per rider and pose the opaque
bounding box and the board's underside (centre and angle). They are made from the traced sources in
`assets-src/riders/<name>/` (never shipped) by `node scripts/make-sprites.js` (Playwright; a local dev step, commit its
output). `config.js` → `riderSprites: { on, base, manifest }` switches the feature and names the paths.

- The manifest is fetched once at boot; a rider's three poses when the rider is picked (rider confirmation) and at the
  start of a ride. While they are loading nothing is drawn in the rider's place; the code-drawn body with the photo head is kept only
  for a sprite that fails to load. Every rider on the roster has sprites; the title-screen demo uses them too.
- Poses: `neutral` riding and grinding, `race` while tucking, `jump` in the air (flips and grabs rotate it) and in a
  crash tumble. Two optional poses are used when a rider has them (`04-crash.svg`, `05-grind.svg` in the sources →
  `crash.webp`, `grind.webp`): `crash` after a crash, anchored at the body centre instead of a board line, and `grind` on
  rails. `ONLY=<source folder> node scripts/make-sprites.js` remakes a single rider and keeps the rest of the manifest. Pose changes cross-fade over ~80 ms; the landing squash carries over.
- Anchoring: the board underside's centre sits on the rider's position, the sprite's own board angle (about −15° in the
  jump pose) is undone, so the board follows the physics angle. On the ground the drawn angle eases by at most 5° a
  frame, so a take-off or landing never shows a jump in the board angle (tests/mechanics.js: under 6° a frame, the
  board's ends within 2 px of a straight ride line, flat or steep).
- Size: the neutral figure is drawn 74 world px tall (`riderSprites.height` in `config.js`; 84–88 was tried in round 11 and
  breaks the hazard-to-rider ratio for the smallest hazards, so 74 stays), so its board is ~51 px long (today's drawn board is
  70 px: a factor of ~0.73) and the hazards keep their 0.85–1.32× rider-height relation. Physics, hitbox and camera are
  unchanged. Each pose is drawn from a canvas pre-scaled to the on-screen size (re-made when the zoom changes by ~10 %).
- The scarf, snow spray, trail and shadow are kept; the scarf starts at the same neck point (about 38 % down the
  figure).
- Menus: the rider confirmation shows the full-body neutral pose and the game-over card the thumb; the roster grid and
  the leaderboard keep the photos.
