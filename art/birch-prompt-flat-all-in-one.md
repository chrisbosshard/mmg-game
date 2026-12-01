# Silver Birch Forest — one prompt for all layers, SVG output

Attach the Silver Birch Forest reference image (`06-silver-birch-forest`) and paste the whole block below.

The game draws the sky, the sun and its glow, the mist between the layers, the snow slope, the stream and its
water, the log bridge, the log rails and the hearts itself, so no images are needed for those.

```
Use the attached image as the exact reference. I need 9 separate SVG files, each showing ONE isolated scenery layer of this misty winter birch forest for a side-scrolling game. Create them one after another as separate files, never combined into one picture. If you can only produce one file per reply, produce file 1 now and continue with the next one each time I write "next".

OUTPUT FORMAT (applies to every file; this is mandatory)
- The result must be a real vector SVG file (.svg), not a PNG, JPG or WebP, and not a screenshot of a vector drawing.
- Every file starts with exactly this root element: <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1672 600">
- Allowed elements: <g>, <path>, <polygon>, <rect>, <circle>, <ellipse>, each with a solid fill colour as a hex value.
- Not allowed: <image> or any embedded or linked bitmap, base64 data, gradients, patterns, filters, blur, glow effects, masks, opacity below 1, strokes of any kind, text, fonts, scripts, CSS style sheets, external references.
- Thin things such as branches and twigs are drawn as narrow filled shapes that taper to a point, not as strokes.
- No background shape: everything outside the drawn element stays empty and transparent. The space between tree trunks and between branches is empty and transparent too.
- If you draw or generate a raster image first, trace it into vector paths yourself and deliver only the SVG. Never wrap a raster image inside an SVG file.
- Coordinates: x runs from 0 (left edge) to 1672 (right edge). y = 0 is the top edge, y = 600 is the bottom edge, which is the base line every element stands on. "Reaching up to y = 300" means the element's highest point is at y = 300.

FIDELITY (applies to every file)
Copy the described part of the reference faithfully: same outlines, same proportions, same calm flat style, same level of detail. Do not redesign, simplify, add or remove anything. Keep the straight, slender, bare trunks, the sparse upward-angled branches and the dark wedge-shaped bark marks exactly as in the reference. No leaves anywhere.

COLOUR (applies to every file)
- Flat colours only, at most 7 distinct hex colours per file, taken from the reference palette: warm off-white snow, pale cream-grey, pale sage green, mid sage green, grey-green, pale birch grey, charcoal grey.
- The scene is misty and muted. Elements that are further away are paler and closer to the pale cream-grey of the sky; nearer elements are darker and more defined.
- The sun is at the upper right. The right side of a trunk is the lighter side, the left side carries a narrow, slightly darker shadow band.

CONTENT (applies to every file)
- Draw only the element described for that file. No sky, no sun, no mist, no haze, no snow ground, no stream, no water, no bridge, no snowboarder, no glowing lights trail, no frame.
- Flat side-on view with no perspective tilt.
- The element stands on the bottom edge (y = 600) and is cut off straight along it.
- Unless a file says that a trunk continues past the top edge, every single object is a complete, closed shape. No object has a straight vertical cut side, and nothing is sliced off by the left or right edge.

SEAMLESS HILL STRIPS (applies to files 1 to 4)
These strips repeat side by side in the game, so each must tile without a visible seam. Think of the strip as a piece cut out of an endless landscape: the land simply continues across both edges.
- The element runs across the full width from x = 0 to x = 1672. No empty margin at the sides.
- Three points of the outline are fixed for every file, given below: its height at the two edges (x = 0 and x = 1672, always the same value), and its height a little way in (at x = 140 and at x = 1532). Between the edge and that inner point the outline rises gently, so each edge sits in a wide, shallow saddle between two hills.
- The edges must NOT be a flat shelf, a deep notch or a steep drop: no level stretch longer than 60 units next to an edge, and no slope steeper than 30 degrees within 200 units of an edge.
- Every colour band that touches the left edge touches the right edge with the same colour between the same y values, so two copies placed next to each other join perfectly.
- No hill crest, snow patch or shrub is cut by the left or right edge.

THE 9 FILES

File 1, "hills-far-a.svg": the most distant rolling hills exactly as in the misty middle of the reference. Three overlapping long, soft, rounded hill bands in very pale sage green, the furthest palest, each with a smooth outline and no trees. Highest point at y = 380. Seamless: the outline is at y = 500 at x = 0 and at x = 1672, and at about y = 480 at x = 140 and at x = 1532.

File 2, "hills-far-b.svg": a different section of the same distant hills, same style and the same tones as file 1: two long hill bands, lower overall, the higher one right of centre. Highest point at y = 420. Seamless: the outline is at y = 500 at x = 0 and at x = 1672, and at about y = 480 at x = 140 and at x = 1532, exactly as in file 1, with the same colours at the edges, so that files 1 and 2 can be placed next to each other.

File 3, "hills-a.svg": the nearer rolling hills from the lower half of the reference. Two or three overlapping soft hill bands in pale sage and mid sage green, the nearer ones darker, with three or four small, flat, warm off-white snow patches lying on the slopes as on the left of the reference. Highest point at y = 400. Seamless: the outline is at y = 520 at x = 0 and at x = 1672, and at about y = 500 at x = 140 and at x = 1532.

File 4, "hills-b.svg": a second, different stretch of the same nearer hills in the same style and tones as file 3: one long hill that falls away to the right and a lower hill in front of it, with two snow patches. Highest point at y = 430. Seamless: the outline is at y = 520 at x = 0 and at x = 1672, and at about y = 500 at x = 140 and at x = 1532, exactly as in file 3, with the same colours at the edges.

File 5, "trees-far.svg": a loose row of nine to eleven distant bare birch trees as in the misty background of the reference. Each tree is complete: a very slim straight trunk, 10 to 18 units wide, standing on y = 600 and tapering to a fine point at its top, with four to eight thin branches angling upwards in its upper half. The tree tops lie at different heights between y = 40 and y = 180. Irregular spacing of 90 to 220 units between trunks. Two tones only: a very pale sage-grey for the furthest trees and a slightly darker sage-grey for the others. No bark marks. Leave the first 60 units and the last 60 units of the width completely empty, including branches.

File 6, "trees-mid.svg": four separate middle-distance birch trunks side by side, each in its own group, at least 250 units of empty space between them, not touching the left or right edge: <g id="tree-a">, <g id="tree-b">, <g id="tree-c">, <g id="tree-d">. Each is a straight trunk 26 to 40 units wide that stands on y = 600 and CONTINUES PAST THE TOP EDGE: it is cut off straight along y = 0. Pale birch grey with a narrow, slightly darker shadow band down the left side, eight to fourteen small grey-green wedge-shaped bark marks, and two to five thin bare branches that angle upwards and fork once, each at most 180 units long. Make the four trees clearly different from each other: different widths, a slight lean on one, branches on different sides and at different heights.

File 7, "trees-near.svg": three separate near birch trunks side by side, each in its own group, at least 300 units of empty space between them, not touching the left or right edge: <g id="tree-a">, <g id="tree-b">, <g id="tree-c">. Each is a straight trunk 60 to 85 units wide that stands on y = 600 and CONTINUES PAST THE TOP EDGE: it is cut off straight along y = 0. Warm off-white bark with a pale birch grey shadow band down the left side and ten to sixteen charcoal grey wedge-shaped bark marks that cut in from the left and right sides of the trunk, exactly as on the pale trunks in the reference. Three to five stronger bare branches in pale birch grey angle upwards and fork, each at most 260 units long. Make the three trees clearly different from each other.

File 8, "foreground.svg": three separate dark foreground silhouettes side by side, each in its own group, with at least 200 units of empty space between them, not touching the left or right edge: <g id="trunk-wide">: a massive birch trunk in charcoal grey, about 190 wide, like the one at the left edge of the reference, with darker wedge-shaped bark marks and two bare branches, standing on y = 600 and continuing past the top edge (cut off straight along y = 0); <g id="trunk-slim">: a second charcoal trunk, about 120 wide, like the one at the right edge of the reference, with bark marks and one forked branch, also continuing past the top edge; <g id="branch">: a bare, forked sapling branch in charcoal grey that rises from the base line, like the one in the bottom-left corner of the reference, about 260 wide, reaching up to y = 330. Two or three tones only.

File 9, "props.svg": six separate small objects in one row, each in its own group, at least 90 units apart, not touching the left or right edge, seen exactly from the side, each ending flat on y = 600 with no snow mound or ground under it: <g id="stump-low">: the sawn birch stump from the right of the reference, with a flat cut top, a warm off-white snow cap and a few bark marks, about 200 wide, reaching up to y = 400; <g id="stump-tall">: a second, slightly narrower stump with a slanted cut and a snow cap, about 170 wide, reaching up to y = 370; <g id="rock-large">: a flat grey-green stream stone with a snow cap like those beside the water in the reference, about 300 wide, reaching up to y = 500; <g id="rock-small">: a smaller stone with a snow cap, about 170 wide, reaching up to y = 535; <g id="shrub">: a low winter shrub of bare upright stems and a few broad frond shapes in pale sage green, like the faint plants in the middle of the reference, about 200 wide, reaching up to y = 390; <g id="sapling">: a young bare birch with a trunk 14 units wide, a pointed top and six thin branches, about 170 wide, reaching up to y = 130. Stumps in pale birch grey with charcoal bark marks and a pale cream cut face.
```

## Before you send them back

- Open each file in a text editor: it must start with `<svg` and contain `<path` shapes. If you see `<image`
  or a long block of `base64`, it is a bitmap wrapped in an SVG; regenerate it.
- File names: `hills-far-a.svg`, `hills-far-b.svg`, `hills-a.svg`, `hills-b.svg`, `trees-far.svg`,
  `trees-mid.svg`, `trees-near.svg`, `foreground.svg`, `props.svg`.
- For files 1 to 4, put two copies side by side and look at the join. The hills should carry on as if there
  were no edge. Two faults to look for: a flat gap between two hill groups (the Oslo hills came back like
  this) and a narrow dip at the join (the Alps strips).
- Files 6, 7 and 8: the trunks must run straight off the top edge. A trunk that ends in a rounded or pointed
  top inside the picture would show as a tree with its head cut off in the game; regenerate it.
- The spaces between trunks and branches must be empty, not filled with a pale colour.
- If a layer comes back with sky, mist, snow ground or water in it, regenerate it; those can't be removed
  cleanly.
