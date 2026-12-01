# Biome art

Each of the ten biomes is drawn as a stack of parallax layers, back to front, described in `config.js`
under `biomes.<id>.art`. Every layer is either an **image strip** (`src`) or a built-in **procedural painter**
(`painter`). The painter is drawn while the image loads, and permanently if the image is missing or fails, so
art can be delivered one biome (or one layer) at a time. Every biome uses the client's art (`art/<biome>/`); Barcelona's
set was wired in in round 16.

`art/reference/` holds the client's concept images (one per biome). They are only a reference and are not
copied into the build.

## What the game draws itself

The sky gradient, sun/moon/glow, stars and aurora, the lake/sea bands, warm window reflections in the lake,
distance haze between layers, the fog bank at biome transitions, the slope, snow, weather and speed lines.
**Do not bake haze or sky into the strips**: haze is a palette tint the game adds per layer (`haze`) and
between depth bands, so the same strip works through a biome transition.

## Variants

`biomes.zurich.art.variant` switches Zurich between the client's two deliveries: `'flat'` (default: every layer,
foreground piece and prop is an SVG, lit in code) and `'painted'` (the WebP set). Each layer lists its SVG overrides
under `flat: { ... }`; the SVG props are under `flatProps`. The flat Alps (`far-a`/`far-b`, alternating) and hills are
seamless: they tile with `gap: [0, 0]`, each strip filling its slot exactly, snapped to whole device pixels with a
1 px overlap so no hairline shows.

## Layer fields

| Field | Meaning |
| --- | --- |
| `src` | Image path (PNG, WebP or SVG with alpha), or a list of paths that alternate when tiling (the same strip is never next to itself). Empty = procedural. SVGs are rasterised once at the exact on-screen size × devicePixelRatio (again after a resize), so they stay sharp and cost nothing per frame. |
| `painter` | Built-in fallback painter (see `PAINTERS` in `src/70-backdrop.js`). |
| `depth` | Parallax factor: how fast the layer scrolls relative to the slope (0.01 far mountains … 0.4 near; foreground > 1 passes in front of the rider). |
| `bottom` | Where the strip's bottom edge sits, as a fraction of a 720-high reference frame where 0.6 is the horizon. Foreground: fraction of the screen height. |
| `height` | Strip height as a fraction of the reference frame (`heightOf: 'screen'` = of the screen height, e.g. a tree spanning the screen). |
| `mode` | `tile` repeats the strip; `once` places it a single time per biome visit (a hero landmark), `at` (0–1) of the way into the biome. |
| `gap` | `[min, max]` gap between strips in **source pixels**; negative values overlap (strips with cut ends overlap so one range sits in front of the next). |
| `mirror` | Alternate strips are mirrored for variety. |
| `butt` | Strips are placed flush against a `once` layer of the same depth (Zurich: the town meets the hero bridge so it lands on a bank). |
| `reflect` | Warm vertical reflections under lit windows are drawn in the water below the strip (lit windows are found automatically from warm pixels). |
| `glow` | Bloom: warm-yellow pixels (windows, lamps, the tram) are found once at load and get a soft additive glow. |
| `light` | For flat vector layers: drawn into a buffer, then lit in code from the current palette (a haze fade clipped to the layer's own shape towards its base, and a directional sun tint, warm towards the sun and cooler away from it), so the lighting follows biome transitions. |
| `pair` | The strip is drawn next to its mirror image (for crops with one straight cut edge, like `fg-rocks.svg`). |
| `flat` | Overrides used when the biome's `variant` is `'flat'` (e.g. SVG sources instead of WebP). |
| `haze` | 0–1 tint towards the biome's haze colour, applied once when the strip is pre-scaled. |
| `shade` | 0–1 tint towards the biome's dark colour (instead of `haze`), applied once (the birch trunks). |
| `fadeBase` | Fraction of the strip's height that fades out towards its base (mist at the foot of the birch trunks). |
| `quay` | Height of a code-drawn embankment under the strips (fraction of the reference frame); the strips stand on it (Zurich). |
| `hang`, `top` | A background strip that hangs from the top of the view (the cave roof); `top` moves its top edge, as a fraction of the reference frame (negative = above the view). |
| `fog` | 0–1 mist rising from the plane's foot, baked into its strips at load (costs nothing per frame); the far planes get more, so each is paler than the one in front. |
| `fogFloor`, `fogFloorH` | The plane's foot dissolves fully into the mist and the mist carries on below it (one opaque fill per frame); `fogFloorH` limits it to that many plane heights (a nearer plane covers the rest). |
| `sunGlow` | 0–1 the sun's warm glow drawn over the plane (one sprite), so the far planes catch the light as in the references. |
| `around` | (round 16, the gorge walls) the strips tile outward from the biome's `once` landmark of the same depth and pixel density, which fills exactly one slot: the landmark is one strip of the plane and never ends in a cut edge. |

`foreground` uses the same fields with `depth > 1`; foreground pieces share one slot grid per biome, so they never
overlap each other, and SVG pieces are rasterised at the size they are drawn at (scale × device pixel ratio). Keep foreground silhouettes dark and mostly at the
bottom edge so hazards stay readable; use tall ones (like Zurich's tree) sparingly with large gaps.

`props` maps slope object kinds to images: `bench`, `railing` (grindable), `rock`, `bollard` (hazards; hitboxes
follow the visible shape), `lamp` (decor only). The game sizes them (bench ≈ rider height, rail lower and long,
lamp ≈ 2.5× rider height, bollard below knee); their pixel size in the file does not matter.

A prop may also be a list of variants (each object picks one by its seed), and any source may name one group of an
SVG sheet as `sheet.svg#group-id`: the group is cut out and its viewBox cropped to its own outline. Extra kinds:
`fir` replaces the drawn pine decor, `marker` is occasional back-plane decor (never next to a hazard).

## High Alps (flat SVG set, `art/alps/`)

All files are 1672 wide with the base line at y = 600; their empty tops are trimmed via the viewBox. Back to front:
`far-a`/`far-b` (alternating, edges at y = 480) → `clouds-far` (edges at 490) → `ridge-a`/`ridge-b` (alternating,
edges at 530) → `clouds-near` (edges at 480) → `pines` (edges at 515), all tiled seamlessly (gap 0). The far range and
the ridges dip to their edge height in a narrow notch at each tile seam: the cloud bands are placed so `clouds-far`
always covers the far range above its y = 480 line and `clouds-near` covers the ridges above their y = 530 line, at
every scroll offset and zoom (checked in the round-7 screenshots at three offsets). No code lighting on these strips:
their sunlit and shadow facets are drawn in. `foreground.svg` gives three foreground rocks (`rock-large` and
`rock-medium` have straight cut sides and are drawn as mirrored pairs, cut against cut); `props.svg` gives the two
boulder hazards (`boulder-low`, `boulder-tall`), the firs and the piste marker. The procedural `alps.*` painters stay
as the fallback.

## Crystal Caverns (flat SVG set, `art/caverns/`)

All files are 1672 wide; empty tops are trimmed via the viewBox (back walls `0 100 1672 500`, arches `0 50 1672 550`,
far arches `0 290 1672 310`, ceiling `0 0 1672 340`). Back to front: `back-a`/`back-b` (alternating, edges at y = 340,
hazed) → `arches-far` (edges at 545) → `ceiling` → `arches-a`/`arches-b` (alternating, edges at 550), all tiled
seamlessly (gap 0) and cross-faded at biome boundaries. The cave's dark backdrop gradient and exit glow stay in code.

- `ceiling.svg` is a **top-hung** background strip (`hang: true`, `top` = offset of its top edge as a fraction of the
  reference frame): it hangs from the top of the view at depth 0.1, scales about the top edge (zooming out never
  opens a gap above it), is slightly hazed and has no hitbox. Its tips end about 11 % of the view height below the top
  edge, above the 12 % band the camera keeps the rider out of. While it is loaded, the drawn roof that followed the
  slope (and its drawn cave mouths) is left out; without it, that drawn roof is the fallback.
- `foreground.svg`: `rock-large`, `rock-medium`, `rock-small` on the shared foreground slot grid (complete shapes, no
  mirrored pairs).
- `props.svg`: `crystal-low`, `crystal-tall` and `ice-block` are the three drawings of the `crystal` hazard (chosen per
  hazard by its seed; width from the drawing, hitbox 85 % of it; seated directly on the snow, as they have no snow
  base); `spire-small` / `spire-tall` replace the drawn crystal decor and are left out within 300 px of a hazard.
- `bridge.svg` is **not used**: the caverns have no ice-bridge feature (the snow-bridge mechanic is the tundra's thin
  ice), and no new mechanic was added for it.

The procedural `caverns.*` painters stay as the fallback (checked in `tests/backdrop.js`).

## Oslo frozen harbour (flat SVG set, `art/oslo/`)

All files are 1672 wide; empty space is trimmed via the viewBox (far hills `0 320 1672 280`, shore `0 420 1672 180`,
city `0 390 1672 210`, landmark `256 292 1160 308`). Back to front: `hills-far-a`/`-b` → `shore` → the code-drawn water
→ islands → `city-a`/`-b` with the landmark → moored boats. The sky, sun, water, ice sheets and reflections stay in code.

- `hills-far-a`/`-b` and `shore` are self-contained mounds with a flat base band, so they are tiled with a **negative
  gap** (far hills -250 to -190 source units, shore -140 to -80) and every second strip mirrored (`mirror: true`): the
  neighbouring mounds overlap, their steep ends are hidden and the base bands (same colour in both files) join. That
  read best of the options tried (edge to edge left a flat ~200-unit gap at every seam).
- `islands.svg` (`island-large`, `island-small`) and `boats.svg` (`boat-large`, `boat-small`) are separate objects on
  their layers with generous seeded gaps (islands 700–2400, boats 900–2600 source units); the boats replace the drawn
  masts layer.
- `city-a`/`-b` tile seamlessly on their own quay wall, lit in code with window bloom and reflections like the Zurich
  town; `landmark.svg` is the `once` landmark (35 % into the biome) with the city strips butted against it.
- `foreground.svg`: `boat`, `rock-large`, `rock-small` on the shared foreground slot grid.
- `props.svg`: `bollard` is the mooring-bollard hazard; `bench` is the grindable bench of the harbour terrace (its seat
  top is the grind line; the units follow the drawing's width); `piling` stands at both edges of the harbour gaps
  (jetty, quay, harbour, deck), below the lip inside the gap, so it never reads as something to jump; `ice-floe` drifts
  low inside the floe gaps (the floe hazard is the gap itself, so the drawing is scenery there, not a hitbox); `post`
  replaces the drawn masts as the standing decor (tall like the Zurich lamps, kept clear of hazards and gaps).

The procedural `oslo.*` painters stay as the fallback (checked in `tests/backdrop.js`).

## Aurora Tundra (flat SVG set, `art/tundra/`)

Empty tops trimmed (mountains `0 240 1672 360`, hills `0 480 1672 120`, drifts `0 420 1672 180`). Back to front:
`mountains-a`/`-b` (alternating, seamless, edges at y = 470, a little haze) → `hills-a`/`-b` (seamless, edges at 545) →
the code-drawn frozen lake → `floes.svg` (`floe-large`, `-medium`, `-small` as separate sheets on the ice, seeded gaps
500–1800 units) → `drifts.svg` (a seamless band of drifts at depth 0.34, low on the screen, under the ride line; art
only, no painter). Sky, stars, moon, aurora and the lake stay in code. `foreground.svg`: three rocks on the slot grid.
`props.svg`: `ice-block-low` / `ice-block-tall` are the `iceblock` hazard (fitted hitbox, 80 % of the drawing),
`fir-small` / `fir-tall` replace the drawn snowy pines, `cairn` is sparse back-plane decor, never within 520 px of a hazard.

## Silver Birch Forest (flat SVG set, `art/birch/`)

Empty tops trimmed (far hills `0 370 1672 230`, hills `0 390 1672 210`, far trees `0 40 1672 560`). Back to front:
`hills-far-a`/`-b` (seamless) → `trees-far` (seamless strip of complete birches) → `hills-a`/`-b` (seamless) → the mid
trunks (`trees-mid.svg` `tree-a`…`tree-d`, seeded gaps 250–900 units) → the near trunks (`trees-near.svg`, gaps
900–2400). The mid and near trunks are cut flat at their top: they are 1.3 / 1.55 reference frames tall, so the cut stays
above the top of the view at every zoom on every viewport (screen-anchored layers shrink at most ~8 % / ~20 % at the
widest zoom). Both are tinted a touch darker than the pale mist once at load (`shade`), so they read, and fade into the mist over the lowest 15 % (`fadeBase`), so they stand on the forest floor instead of ending mid-air. The
foreground trunks (`trunk-slim`, `trunk-wide`) are 1.9 screen heights tall so they run off the top and the bottom at the
widest zoom too, on the shared slot grid with the low `branch`. `props.svg`: `stump-low` / `stump-tall` are the stump
hazard (fitted hitbox), `rock-large` / `rock-small` are stream stones at the banks of stream gaps (below the lip, like the
Oslo pilings), `sapling` replaces the drawn birch decor tree (with a `shrub` beside some). The trees connector into the
forest uses the same saplings (from the forest side; the side it comes from keeps its drawn birches).

Group crops (`sheet.svg#group`) are sized in source units, so groups of one sheet keep their relative sizes and layer
gaps are in source units (before round 9 every group was rasterised from a 150 px tall intrinsic size, which made the
Oslo islands and boats sparser than their gaps said).

## Vienna (flat SVG set, `art/vienna/`)

Empty space trimmed (hills `0 370 1672 230`, city `0 410 1672 190`, gardens `0 460 1672 140`, cathedral `566 50 540 550`,
palace `86 280 1500 320`). Back to front: `hills-a`/`-b` → `city-a`/`-b` (seamless, lit, window bloom) with the
`cathedral` as its `once` landmark (60 % into the biome, city butted against it) → `gardens` (seamless terraces) with the
`palace` (the hero, 30 % into the biome, about half the view width at 1280 × 720, lit) standing on them at the same
depth → `topiary.svg` cones as separate objects with seeded gaps. `foreground.svg`: the statue (sparse, `weight` 0.3),
two hedges. `props.svg`: `topiary-low`, `fountain`, `statue` are the three hazards (fitted hitboxes), `balustrade` is the
grindable terrace balustrade in whole units (its top rail is the grind line), `topiary-tall` replaces the drawn tall
topiary, `urn` is sparse decor kept 520 px from hazards.

Group crops now include rects, circles and ellipses, and read path coordinates properly (H, V and relative commands):
before round 10 a group built partly of rects or `H`/`V` paths (the Vienna fountain and statue, some boats, rocks and
crystals) was cropped wrongly, so its drawing and hitbox width were off.

## Red Rock Gorge (flat SVG set, `art/gorge/`)

Round 16 (the user: "make it look similar to the reference", 08): new far mesas, a full-width arch strip and a near plane;
every plane paler than the one in front. Trimmed viewBoxes: far mesas `0 320 1672 280` (both), plateaus `0 350 1672 250`,
walls `0 100 1672 500`, arch `0 125 1672 475`, near plane `600 470 1072 130` (its band only), buttress `118 35 470 565`. Back to front:

- `mesas-far-a`/`-b` (softer, hazier; seamless, edge height y = 520): haze 0.4, fog 0.6 and the sun's glow, so they almost
  dissolve into the sky;
- `plateaus-a`/`-b` (seamless): haze 0.45, fog 0.5 with a mist floor under them (seen through the arch);
- `walls-a`/`-b` (the stepped cliff planes with snow-capped ledges; seamless, edge height y = 470, every second one
  mirrored) and `arch.svg` on one plane (depth 0.13): the arch strip has the same edge height and, at heights 0.38 / 0.4
  (475 / 500 source units), the same pixel density, so it fills exactly one wall slot and the walls tile outward from it
  (`around`). It appears once per visit (42 % in), never ends in a hard edge (there is no edge: its band runs into the
  walls), and the far planes show through its transparent opening. The walls get haze 0.35, which brings their ground band
  (#ab5a50) to the arch band's paler tone (#c67665), so the joint does not show; both have fog 0.45 with a mist floor;
- the dark near plane (`foreground-plane.svg`, depth 0.3, no haze or fog): its ground band only (the delivery from x = 600
  on; every second strip mirrored so the edges meet like for like, y 534 / 530), along the bottom of the view behind the
  slope; and its tall buttress, sparse on the same plane (`foreground-plane-buttress.svg`: a verbatim copy of the delivered
  file with only the viewBox set on the buttress, gaps 5000–9000 units, about once per visit). Tiled with the band, the
  buttress came once per tile, and the tile is barely wider than the arch strip, so it stood in front of the arch most of the
  time the arch was in view.

The near copy of the walls that stood in front of the arch (round 10) is gone. `foreground.svg` (unchanged in the new
delivery): the cliff (sparse), two rocks and a bush. `props.svg`: `boulder-a`/`-b` are the boulder hazard (fitted hitbox, a
cone shape since round 11 so the pointed tip is fair), `spire-small`/`-tall` replace the drawn spires, `bush` and `stones`
are sparse decor kept 520 px from hazards. The canyon gaps, the rock arch bridge, the rope bridge and the wooden rails stay
code-drawn; the canyon walls take their red-rock tones from the biome palette. The old files are not kept in the repo
(round 16 replaced `mesas-far-a`/`-b` and `arch.svg`).

## Barcelona (flat SVG set, `art/barcelona/`)

Round 16. Trimmed viewBoxes: hills `0 290 1672 310` (both), city `0 300 1672 300` (both), basilica `525 49 622 551`,
pavilion `335 89 1002 511`; the palms, foreground and prop sheets are cut by group. Back to front:

- `hills-a`/`-b` (seamless, edge height y = 480, the tower on a): fog 0.5 and the sun's glow, pale over the sea;
- the code-drawn sea (top at 0.53);
- `basilica.svg`, the `once` landmark (62 % into the biome), drawn just behind the city strip (depth 0.068 against 0.07),
  so the roofs hide its foot and it rises out of the roofscape as in the reference;
- `city-a`/`-b` (seamless roofscape, edge roofs at y = 500, the sail tower on b): fog 0.4 with a mist floor below it;
- `pavilion.svg`, the second landmark, on the near plane (depth 0.2, 12 % into the biome): placed so it never overlaps the
  basilica on screen (`tests/visual.js` checks it at 1280×720, 1612×822 and 390×844);
- `palms.svg` (`palm-tall`, `palm-medium`, `shrub`, `palm-small`) as sparse mid objects (gaps 1800–4600 units);
- `foreground.svg`: the palm (tall, sparse, `weight` 0.35), `agave-large`, `agave-small` on the shared slot grid.

`props.svg`: `planter-a` (a pot under a rounded shrub) and `planter-b` (a pot with an agave) are the planter hazard, width
from the drawing and a dome-shaped hitbox fitted to the pot and the rounded top (80 % of the drawing, as every hazard);
`wall` is the grindable mosaic bench of the terraces and the roller lines, drawn in whole units with its level top on the
grind line (the bench no longer waves; the drawn mosaic band under it is left out); `palm` (decor along the slope),
`shrub` and `pot` (sparse decor, kept 520 px from hazards). The painters (`barcelona.*`, `fg.palm`, `fg.agave`) and the
drawn planter and mosaic bench stay as the fallback (checked in `tests/backdrop.js`).

## Volcanic Coast (flat SVG set, `art/volcanic/`)

Empty space trimmed (volcano `130 190 1412 410`, far coast `0 500 1672 100`). Back to front: the `volcano` landmark (50 %
into the biome) and `coast-far` (seamless, with its town lights) stand behind the code-drawn sea, whose top is the
horizon and hides their bases; the sea; `islands.svg` (`island-long`, `island-small`, sparse, standing in the water);
`headlands.svg` (three groups, every second one mirrored and with seeded gaps, their flat bases on the waterline);
`cliffs-near.svg` (`cliff-a`/`-b`, darker, sparse, rising from below the slope). The sky, stars, red glow, sea, steam,
haze, lava cracks and the rock bridge stay in code. `foreground.svg`: three shards. `props.svg`: `lava-rock-a`/`-b` are the
lava-rock hazard (fitted cone hitbox, as the gorge boulder), `vent-low`/`-tall` are drawn at the geysers (round 16: the
vents became geysers; the tell, the plume and the steam are code-drawn and rise from the cone's top), `rock-small` and
`stones` are sparse decor kept clear of hazards.

## Round 17: what the props are used for, and layout changes

| Scene | Gameplay | Decoration only | Not used |
| --- | --- | --- | --- |
| Zurich (`prop-*.svg`) | `bench` (terraces, bench hop), `rail` (promenade rail), `rock`, `bollard` (hazards) | `lamp` | – |
| High Alps | `boulder-low`/`-tall` (hazard), `marker` (slalom-gate posts) | `fir-small`/`-tall`, `marker` (occasional) | – |
| Crystal Caverns | `crystal-low`/`-tall`, `ice-block` (hazard) | `spire-small`/`-tall` | – (the crystal spring pad, ledge and pillars are code-drawn) |
| Oslo | `bollard` (mooring hazard), `bench` (quay terrace), `boats.svg` boats (boat hop decks) | `post` | `piling` (since round 13), `ice-floe` (round 17: it read as an object standing in the floe gaps) |
| Aurora Tundra | `ice-block-low`/`-tall` (hazard), `cairn` (aurora-gate posts) | `fir-small`/`-tall`, `cairn` (occasional) | – |
| Silver Birch | `stump-low`/`-tall` (hazard; the tall one also holds up the log ramps) | `sapling`, `shrub` | `rock-large`/`-small` (round 17: the stream stones stood inside the stream gaps) |
| Vienna | `topiary-low`, `fountain`, `statue` (hazards), `balustrade` (terrace grind), `topiary-tall` (garden-gate posts) | `topiary-tall`, `urn` | – |
| Red Rock Gorge | `boulder-a`/`-b` (hazard) | `spire-small`/`-tall`, `bush`, `stones` | – (the rope bridge, sandstone pad, ledge and pillars are code-drawn) |
| Barcelona | `planter-a`/`-b` (hazard), `wall` (mosaic bench, terraces, mosaic snake) | `palm`, `shrub`, `pot` | – |
| Volcanic Coast | `lava-rock-a`/`-b` (hazard), `vent-low`/`-tall` (geysers) | `rock-small`, `stones` | – (the basalt columns are code-drawn) |

Layout changes: nothing is drawn inside a hole any more (the Oslo floe and the birch stream stones were removed); Oslo's
foreground boat is gone (on a phone it stood inside the harbour holes) and the moored backdrop boats sit by the far quay
(depth 0.16, bottom 0.632, height 0.1), above the holes; foreground silhouettes fade to 20 % while they would cover the
rider, the next hazard within ~2 s or a hole (`fgFade` in `src/70-backdrop.js`, checked by `tests/audit.js`).

## Round 18: the structures that leave the slope (code-drawn)

The ten structures (`src/56-structures.js`, one per scene: chairlift, rooftops, ice arches, ski jump, icebound ship, treetop
walk, glass house, mine trestle, aqueduct, steam pipeline) are drawn in code from each scene's palette, in the same flat,
faceted manner as the delivered sets: flat fills, a lit and a shadowed facet, snow caps along every top. None of the delivered
props is structural (they are hazards, benches, rails, trees and small decoration), so none is used for them; the scene's
props keep their roles. Each structure is drawn behind the terrain, so its feet stand in the snow band.

## Round-16 challenge props

The scene challenges use the delivered props where they exist: Zurich's bench hop uses `prop-bench.svg` (its seat top is
the grind line), Oslo's boat hop uses `boats.svg#boat-large` / `#boat-small` as `props.boat` (the hull rim is the ride line;
the mast and stays stand behind the rider), the volcanic geysers use the vent cones. Code-drawn in the scene's palette:
the Alps cable and its lattice pylons, Vienna's snow-covered garden steps (stone nosings) and their iron handrails, the gorge's
rope bridge (planks, ropes, posts) and Oslo's harbour ice under the boats.

## Structure art (round 19)

Three of the round-18 structures that leave the slope are drawn from delivered art (props in `config.js`, loaded with the
scene's other art, never delaying the start). Until a file is ready, or if it fails, the structure is drawn in code exactly as
before (`tests/backdrop.js` checks both). `__mmgDebug.layoutAudit` checks that the art's ride edge lies within 3 px of the ride line.

- `zurich/houses.svg` (`houses`: `house-a` … `house-e`, each 280 units wide; ridge y = 40, snow cap from 28, eave 130, facade
  to 1000): one drawing per house of the rooftops run, scaled so 280 units = the house's width (houses are 250–330 px; a stretch
  narrower than 250 px, at a Pro break or the end, uses the 250 px scale and is cropped at the right, never stretched), y = 40 on the ride line (level per house); never the same drawing twice in a row.
- `tundra/ship.svg` (`shipStern` = `stern` 30–430, `shipMid` = `mid` 520–1020 tiled, `shipBow` = `bow` 1110–1520 plus the
  bowsprit to 1640; deck y = 300, keel 490): one uniform scale per hull part (hull depth 190 units = the code hull's depth, 60–150 px, so 0.3–0.79 px per unit), stern + whole mids
  + one cropped mid + bow, each section laid piecewise along the deck (the ship's deck line is now straight, so the sections
  join without a step). `tundra/ship-rig.svg` (`mastMain` = `mast-main` 30–450, base y = 600; `mastFore` = `mast-fore` 600–940;
  `iceRidge` = `ice-ridge` 1125–1445, flat top y = 300 from 1217 to 1337, foot at 600): the masts stand on the deck, the ridge
  replaces the code ridges with its flat top under the keel and its foot on the ice.
- `vienna/glasshouse.svg` (`glassBayA` = `bay-a` 20–420, `glassBayB` = `bay-b` 480–880, `glassDome` = `dome` 940–1480 with its
  arc 220 → 160 → 220, `glassEnd` = `end` 1540–1650; roof edge y = 220, plinth 560–600): mirrored end + bays + dome + bays + end at
  one scale from the 380-unit wall height, each section sheared to the slope; the ride line follows the dome arc.

## Obstacle artwork (round 21, ordered)

One file per scene, `art/<scene>/obstacles.svg` (viewBox 0 0 1672 600, 2 units per world px, y = 600 the snow line), with
the groups and positions given in `art/obstacles-prompts.md`. `scripts/build.js` lists the scenes whose file exists
(`OBST_FILES` in `game.js`); only those are requested, with the scene's other art. While a scene has its file, its hazards
take the art's spans and heights (overhead gap [g0, g1] at y = 400, rope posts, ball diameter, column and gate heights;
a ball is scaled from its measured circle, a column's or gate's hitbox height shrinks to the art's if lower) and draw the
art as their core, sheared to the slope; the code-drawn surroundings and the shared danger language are added around it.
Until a group has loaded, or without the file, the code drawing stands in (`tests/mechanics.js` checks both with a
generated placeholder file). No artwork has arrived yet.

## Zurich quay wall (code-drawn)

The town and the hero stand on a low stone embankment drawn in code (`quay` on both layers: its height as a fraction of
the reference frame, 0.021 ≈ a fifth of a house front). The strips are raised by that height, and the wall runs from the
houses' base to the waterline at the town's depth, so it scrolls exactly with them: one fill for the wall, thin lines for
the snow on its top, a darker course line and a faint light waterline, plus sparse seeded details (mooring rings, steps,
drain openings) placed along the layer, so nothing repeats or flickers. Under the hero it is only drawn below its solid
base (found from the bottom row of the hero image), so it meets the bridge's piers and abutment and never crosses under
an arch. It ends with the last whole strip at a biome boundary. Inside the lit (flat) layer it is part of the cached lit
band, so it is hazed like the town and costs nothing per frame; with the painted WebP set it is a handful of fills per
frame; with the painter fallback it runs under the drawn town. Window reflections start below the wall.

## Preparing strips

- Transparent PNG or WebP, trimmed to content, around 300–450 px high and 1500–2000 px wide.
- Content tapers to nothing at the left and right ends, or ends in a clean cut that the overlap hides.
  Strips never need matching edges: they are placed with the `gap` you set.
- Draw flat colours close to the reference palette; the game adds the haze.
- Hero landmarks (`once`) should be a single composition with transparent openings where the background
  should show through.

## Loading

Images for a biome are requested when that biome is generated and one biome ahead, decoded asynchronously,
and pre-scaled (and haze-tinted) into offscreen canvases in idle time. Nothing blocks a frame: until a strip
is ready the painter is drawn. `node scripts/build.js` copies `art/` (without `art/reference/`) into `public/`.
