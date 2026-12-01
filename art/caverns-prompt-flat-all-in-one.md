# Crystal Caverns — one prompt for all layers, SVG output

Attach the Crystal Caverns reference image (`03-crystal-caverns`) and paste the whole block below.

The game draws the dark cave background, the glow at the cave exit, the snow slope, the crevasses, the rails,
the hearts and the haze between layers itself, so no images are needed for those.

```
Use the attached image as the exact reference. I need 9 separate SVG files, each showing ONE isolated scenery layer of this ice cave scene for a side-scrolling game. Create them one after another as separate files, never combined into one picture. If you can only produce one file per reply, produce file 1 now and continue with the next one each time I write "next".

OUTPUT FORMAT (applies to every file; this is mandatory)
- The result must be a real vector SVG file (.svg), not a PNG, JPG or WebP, and not a screenshot of a vector drawing.
- Every file starts with exactly this root element: <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1672 600">
- Allowed elements: <g>, <path>, <polygon>, <rect>, <circle>, <ellipse>, each with a solid fill colour as a hex value.
- Not allowed: <image> or any embedded or linked bitmap, base64 data, gradients, patterns, filters, blur, glow effects, masks, opacity below 1, strokes used as shading, text, fonts, scripts, CSS style sheets, external references.
- No background shape: everything outside the drawn element stays empty and transparent. The openings under ice arches are empty and transparent too.
- If you draw or generate a raster image first, trace it into vector paths yourself and deliver only the SVG. Never wrap a raster image inside an SVG file.
- Coordinates: x runs from 0 (left edge) to 1672 (right edge). y = 0 is the top edge, y = 600 is the bottom edge. Unless a file says otherwise, y = 600 is the base line every element stands on, and "height 300" means the element reaches up to y = 300.

FIDELITY (applies to every file)
Copy the described part of the reference faithfully: same outlines, same proportions, same faceted low-poly ice structure, same level of detail. Do not redesign, simplify, add or remove anything. A vector version must not be plainer than the reference: every ice wall, arch and crystal is built from many separate flat facet shapes (lit facet, shadow facet, bright edge facet), not from one outline with one fill. As a guide, files 1 to 5 need at least 70 separate shapes each, file 6 at least 50.

COLOUR (applies to every file)
- Flat colours only, at most 8 distinct hex colours per file, taken from the reference palette: deep navy, dark blue, mid blue, ice blue, pale ice blue, bright cyan, near-white cyan.
- The light comes from the cave exit on the right. Facets that face right are lighter, facets that face left are darker.
- The glowing edges of the ice in the reference are drawn as narrow, hard-edged facets in bright cyan or near-white cyan along the edge. No soft glow, no blur, no gradient.

CONTENT (applies to every file)
- Draw only the element described for that file. No background fill, no cave exit light, no haze, no snow slope, no snowboarder, no glowing lights trail, no frame.
- Flat side-on view with no perspective tilt.
- Every object is a complete, closed shape. No object has a straight vertical cut side, and nothing is sliced off by the left or right edge.

SEAMLESS STRIPS (applies to files 1 to 6)
These strips repeat side by side in the game, so each must tile without a visible seam:
- The element runs across the full width from x = 0 to x = 1672. No empty margin at the sides.
- Its outline is at exactly the y value given for the file at x = 0 and at x = 1672, and it runs level at that height for the first 80 units and the last 80 units. It must not dip into a notch or a valley at the edges and must not rise into a bump there.
- Every colour band that touches the left edge touches the right edge with the same colour between the same y values, so two copies placed next to each other join perfectly.
- No arch, crystal, icicle or wall facet is cut by the left or right edge.

THE 9 FILES

File 1, "back-a.svg": the far cavern wall exactly as in the middle distance of the reference: massive, pale, hazy ice cliffs and blocky ice massifs with broad flat faceted faces, in three or four close tones of pale ice blue and ice blue, with only a few thin near-white cyan edge facets. One large blocky massif left of centre. Highest point at y = 110. Seamless: the outline is at y = 340 at x = 0 and at x = 1672.

File 2, "back-b.svg": a different section of the same far cavern wall, same style and the same tones as file 1: two lower, wider massifs with a stepped skyline and one shallow recess between them. Highest point at y = 170. Seamless: the outline is at y = 340 at x = 0 and at x = 1672, exactly as in file 1, with the same colours at the edges, so that files 1 and 2 can be placed next to each other.

File 3, "arches-far.svg": the distant ice arches from the right half of the reference. A low band of ice blue ground ridge with two complete faceted ice arches standing on it, one larger and one smaller, each with an empty transparent opening and a thin bright cyan facet along its inner edge. Paler and less saturated than the near arches. Highest point at y = 300. Seamless: the outline is at y = 545 at x = 0 and at x = 1672.

File 4, "arches-a.svg": the large near ice arch from the centre of the reference. One wide, heavy, faceted ice arch spanning about 900 units, standing on a low ice base, with a large empty transparent opening beneath it, and a second, smaller arch beside it. Mid blue and ice blue facets, darker on the left-facing sides, with bright cyan and near-white cyan facets along the inner and upper edges exactly as in the reference. Highest point at y = 90. Seamless: the outline is at y = 550 at x = 0 and at x = 1672.

File 5, "arches-b.svg": a second, different near ice formation in the same style and tones as file 4: one tall leaning ice buttress that curves over to the right like the big sweep in the top left of the reference, ending in mid-air without touching the ground again, and one low, wide arch. Highest point at y = 60. Seamless: the outline is at y = 550 at x = 0 and at x = 1672, exactly as in file 4, with the same colours at the edges.

File 6, "ceiling.svg": the cave roof with its icicles from the top of the reference. THIS FILE HANGS FROM THE TOP EDGE: the roof is attached along y = 0 and is cut off straight along it, and everything hangs downwards from there. A band of dark blue faceted roof ice with groups of long, slim, pointed icicles in bright cyan and ice blue hanging from it, in loose groups of two to four with clear spaces between the groups, lengths varying as in the reference. Longest icicle tip at y = 330. Seamless: the lower outline of the roof band is at y = 70 at x = 0 and at x = 1672, with no icicle between x = 0 and x = 100 or between x = 1572 and x = 1672.

File 7, "foreground.svg": three separate dark foreground rock silhouettes side by side, each in its own group, with at least 120 units of empty space between them, not touching the left or right edge, each a complete shape that tapers down to the base line on both sides: <g id="rock-large">: a large angular cave rock in deep navy with two or three narrow bright cyan facets along its right-facing edges, like the one in the bottom-left corner of the reference, reaching up to y = 330; <g id="rock-medium">: a cluster of two angular rocks in the same colours, reaching up to y = 420; <g id="rock-small">: a single angular rock in the same colours, reaching up to y = 480. Two or three tones only.

File 8, "props.svg": five separate small objects in one row, each in its own group, at least 100 units apart, not touching the left or right edge, seen exactly from the side, each ending flat on y = 600 with no snow mound or ground under it: <g id="crystal-low">: a low cluster of three or four short angular ice crystals pointing up and outwards, about 220 wide, reaching up to y = 440; <g id="crystal-tall">: a cluster of three sharp ice crystals with one tall central spike, about 180 wide, reaching up to y = 380; <g id="ice-block">: an angular block of ice with a pale snow cap, like the one lying on the slope in the reference, about 240 wide, reaching up to y = 450; <g id="spire-small">: a single slim ice spire, about 70 wide, reaching up to y = 400; <g id="spire-tall">: a group of two slim ice spires of different height, about 120 wide, reaching up to y = 300. All in ice blue and mid blue facets with bright cyan and near-white cyan edge facets on the right-facing sides.

File 9, "bridge.svg": the natural ice bridge from the bottom right of the reference, as one single object in the middle of the file, not touching the left or right edge. THIS FILE HANGS FROM A LINE: the flat top of the bridge runs along y = 200 from x = 436 to x = 1236, and the faceted ice body hangs below it, thick at both ends where it meets the banks and thin in the middle, with a jagged underside and two short icicles. Lowest point at y = 520. Ice blue and mid blue facets with bright cyan facets on the underside.
```

## Before you send them back

- Open each file in a text editor: it must start with `<svg` and contain `<path` shapes. If you see `<image`
  or a long block of `base64`, it is a bitmap wrapped in an SVG; regenerate it.
- File names: `back-a.svg`, `back-b.svg`, `arches-far.svg`, `arches-a.svg`, `arches-b.svg`, `ceiling.svg`,
  `foreground.svg`, `props.svg`, `bridge.svg`.
- For files 1 to 6, check the left and right edges: same height, same colours, level for a short stretch, no
  notch and nothing cut in half. The Alps strips came back with a small U-shaped dip at each edge; that is the
  fault to look for.
- The openings under the arches must be empty, not filled with a colour.
- If a layer comes back with a background, a glow, haze or ground in it, regenerate it; those can't be removed
  cleanly.
- If a layer looks much plainer than the reference, ask the tool for "the same file with twice as many facet
  shapes, keeping the outline and the edge points".
