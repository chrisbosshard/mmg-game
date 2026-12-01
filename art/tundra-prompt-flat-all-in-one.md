# Aurora Tundra — one prompt for all layers, SVG output

Attach the Aurora Tundra reference image (`05-aurora-tundra`) and paste the whole block below.

The game draws the night sky, the stars, the moon, the aurora, the flat frozen lake, the snow slope, the
crevasses, the rails, the hearts and the haze between layers itself, so no images are needed for those.

```
Use the attached image as the exact reference. I need 8 separate SVG files, each showing ONE isolated scenery layer of this arctic night scene for a side-scrolling game. Create them one after another as separate files, never combined into one picture. If you can only produce one file per reply, produce file 1 now and continue with the next one each time I write "next".

OUTPUT FORMAT (applies to every file; this is mandatory)
- The result must be a real vector SVG file (.svg), not a PNG, JPG or WebP, and not a screenshot of a vector drawing.
- Every file starts with exactly this root element: <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1672 600">
- Allowed elements: <g>, <path>, <polygon>, <rect>, <circle>, <ellipse>, each with a solid fill colour as a hex value.
- Not allowed: <image> or any embedded or linked bitmap, base64 data, gradients, patterns, filters, blur, glow effects, masks, opacity below 1, strokes of any kind, text, fonts, scripts, CSS style sheets, external references.
- No background shape: everything outside the drawn element stays empty and transparent.
- If you draw or generate a raster image first, trace it into vector paths yourself and deliver only the SVG. Never wrap a raster image inside an SVG file.
- Coordinates: x runs from 0 (left edge) to 1672 (right edge). y = 0 is the top edge, y = 600 is the bottom edge, which is the base line every element stands on. "Height 300" means the element reaches up to y = 300.

FIDELITY (applies to every file)
Copy the described part of the reference faithfully: same outlines, same proportions, same broad flat facets, same calm level of detail. Do not redesign, simplify, add or remove anything. Each mountain is built from several separate flat facet shapes (moonlit snow face, shadow face, ridge line), not from one outline with one fill. As a guide, files 1 and 2 need at least 50 separate shapes each, files 3 to 5 at least 25.

COLOUR (applies to every file)
- Flat colours only, at most 7 distinct hex colours per file, taken from the reference palette: deep indigo, slate violet, muted violet, lavender, pale lilac snow, near-white lilac.
- The moon is at the upper right. Faces that look towards the right are pale lilac, faces that look towards the left are darker slate violet.
- Elements that are further away are paler and closer to the sky colour; nearer elements are darker.
- No green: the aurora is not part of any file and does not tint anything.

CONTENT (applies to every file)
- Draw only the element described for that file. No sky, no stars, no moon, no aurora, no frozen lake surface, no haze, no snow slope, no snowboarder, no glowing lights trail, no frame.
- Flat side-on view with no perspective tilt.
- The element stands on the bottom edge (y = 600) and is cut off straight along it.
- Every single object is a complete, closed shape. No object has a straight vertical cut side, and nothing is sliced off by the left or right edge.

SEAMLESS STRIPS (applies to files 1 to 5)
These strips repeat side by side in the game, so each must tile without a visible seam. Think of the strip as a piece cut out of an endless landscape: the land simply continues across both edges.
- The element runs across the full width from x = 0 to x = 1672. No empty margin at the sides.
- Three points of the outline are fixed for every file, given below: its height at the two edges (x = 0 and x = 1672, always the same value), and its height a little way in (at x = 140 and at x = 1532). Between the edge and that inner point the outline rises gently, so each edge sits in a wide, shallow saddle between two slopes.
- The edges must NOT be a flat shelf, a deep notch or a steep drop: no level stretch longer than 60 units next to an edge, and no slope steeper than 30 degrees within 200 units of an edge.
- Every colour band that touches the left edge touches the right edge with the same colour between the same y values, so two copies placed next to each other join perfectly.
- No peak, hill crest or snow drift is cut by the left or right edge.

THE 8 FILES

File 1, "mountains-a.svg": the distant mountain range exactly as in the middle of the reference. One broad dominant mountain left of centre with a wide, nearly flat-topped summit and long shallow shoulders, lower peaks stepping away on both sides. Muted violet body, pale lilac moonlit snow facets on the right-facing sides and along the summit, slate violet shadow facets on the left. Highest point at y = 250. Seamless: the outline is at y = 470 at x = 0 and at x = 1672, and at about y = 430 at x = 140 and at x = 1532.

File 2, "mountains-b.svg": a different section of the same distant range, same style and the same tones as file 1: three or four lower peaks of similar height with long gentle saddles between them, the tallest right of centre. Highest point at y = 330. Seamless: the outline is at y = 470 at x = 0 and at x = 1672, and at about y = 430 at x = 140 and at x = 1532, exactly as in file 1, with the same colours at the edges, so that files 1 and 2 can be placed next to each other.

File 3, "hills-a.svg": the low dark hills along the far shore of the frozen lake, as below the mountains in the reference. Two or three long, very low, overlapping rounded hills in slate violet and muted violet, the nearer ones darker, with a thin pale lilac snow line along the foot. Highest point at y = 490. Seamless: the outline is at y = 545 at x = 0 and at x = 1672, and at about y = 530 at x = 140 and at x = 1532.

File 4, "hills-b.svg": a second, different stretch of the same low shore hills in the same style and tones as file 3: one long hill and a low headland that tapers out to the right. Highest point at y = 505. Seamless: the outline is at y = 545 at x = 0 and at x = 1672, and at about y = 530 at x = 140 and at x = 1532, exactly as in file 3, with the same colours at the edges.

File 5, "drifts.svg": a near band of wind-shaped snow drifts like the one on the right of the reference. Long, smooth, rolling snow drifts in pale lilac with a lavender shadow side, and one drift that rises into a curled, overhanging crest pointing to the left, as in the reference. Highest point (the curled crest) at y = 430. Seamless: the outline is at y = 545 at x = 0 and at x = 1672, and at about y = 525 at x = 140 and at x = 1532.

File 6, "floes.svg": three separate flat sheets of pale ice as they lie on the frozen lake in the reference, each in its own group, at least 150 units apart, not touching the left or right edge. Each is a very wide, very thin, irregular flat patch with slightly angular ends, in pale lilac with a thin lavender lower edge: <g id="floe-large">: about 620 wide and 34 high; <g id="floe-medium">: about 380 wide and 26 high; <g id="floe-small">: about 200 wide and 18 high. All three rest on y = 600.

File 7, "foreground.svg": three separate dark foreground rock silhouettes side by side, each in its own group, with at least 120 units of empty space between them, not touching the left or right edge, each a complete shape that tapers down to the base line on both sides: <g id="rock-large">: a large angular rock in deep indigo with a lavender snow cap on its top faces, like the one in the bottom-left corner of the reference, reaching up to y = 330; <g id="rock-medium">: a cluster of two angular rocks with snow caps, reaching up to y = 420; <g id="rock-small">: a single angular rock with a snow cap, like the one in the bottom-right corner of the reference, reaching up to y = 480. Two or three tones only.

File 8, "props.svg": five separate small objects in one row, each in its own group, at least 100 units apart, not touching the left or right edge, seen exactly from the side, each ending flat on y = 600 with no snow mound or ground under it: <g id="ice-block-low">: a low, wide, angular block of pressure ice with a pale snow cap, about 260 wide, reaching up to y = 450; <g id="ice-block-tall">: a taller, tilted slab of pressure ice with a snow cap, about 200 wide, reaching up to y = 380; <g id="fir-small">: a small, snow-laden arctic fir, mostly covered in snow, about 130 wide, reaching up to y = 400; <g id="fir-tall">: a taller, slim, snow-laden fir, about 130 wide, reaching up to y = 300; <g id="cairn">: a small trail cairn of five or six stacked flat stones with a snow cap, about 110 wide, reaching up to y = 430. Ice in lavender and pale lilac facets, trees in deep indigo with pale lilac snow, stones in slate violet.
```

## Before you send them back

- Open each file in a text editor: it must start with `<svg` and contain `<path` shapes. If you see `<image`
  or a long block of `base64`, it is a bitmap wrapped in an SVG; regenerate it.
- File names: `mountains-a.svg`, `mountains-b.svg`, `hills-a.svg`, `hills-b.svg`, `drifts.svg`, `floes.svg`,
  `foreground.svg`, `props.svg`.
- For files 1 to 5, put two copies side by side and look at the join. The landscape should carry on as if
  there were no edge. Two faults to look for: a flat gap between two hill groups (the Oslo hills came back
  like this) and a narrow dip at the join (the Alps strips).
- If a layer comes back with sky, stars, aurora, a lake surface or haze in it, regenerate it; those can't be
  removed cleanly.
- If a layer looks much plainer than the reference, ask the tool for "the same file with twice as many facet
  shapes, keeping the outline and the edge points".
