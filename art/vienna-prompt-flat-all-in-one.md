# Vienna imperial winter morning — one prompt for all layers, SVG output

Attach the Vienna reference image (`07-vienna-imperial-winter-morning`) and paste the whole block below.

The game draws the sky, the sun and its glow, the haze between the layers, the snow slope, the garden steps
the rider jumps, the iron rails and the hearts itself, so no images are needed for those.

```
Use the attached image as the exact reference. I need 10 separate SVG files, each showing ONE isolated scenery layer of this palace garden scene on a winter morning for a side-scrolling game. Create them one after another as separate files, never combined into one picture. If you can only produce one file per reply, produce file 1 now and continue with the next one each time I write "next".

OUTPUT FORMAT (applies to every file; this is mandatory)
- The result must be a real vector SVG file (.svg), not a PNG, JPG or WebP, and not a screenshot of a vector drawing.
- Every file starts with exactly this root element: <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1672 600">
- Allowed elements: <g>, <path>, <polygon>, <rect>, <circle>, <ellipse>, each with a solid fill colour as a hex value.
- Not allowed: <image> or any embedded or linked bitmap, base64 data, gradients, patterns, filters, blur, glow effects, masks, opacity below 1, strokes of any kind, text, fonts, scripts, CSS style sheets, external references.
- Thin things such as spire tips, railings and window bars are drawn as narrow filled shapes, not as strokes.
- No background shape: everything outside the drawn element stays empty and transparent. The spaces between the balusters of a balustrade are empty and transparent too.
- If you draw or generate a raster image first, trace it into vector paths yourself and deliver only the SVG. Never wrap a raster image inside an SVG file.
- Coordinates: x runs from 0 (left edge) to 1672 (right edge). y = 0 is the top edge, y = 600 is the bottom edge, which is the base line every element stands on. "Reaching up to y = 300" means the element's highest point is at y = 300.

FIDELITY (applies to every file)
Copy the described part of the reference faithfully: same outlines, same proportions, same calm flat style, same level of detail. Do not redesign, simplify, add or remove anything. Keep every row of windows on the palace, the roof sculptures, the patterned cathedral roof, the turned balusters and the smooth cone shape of the clipped trees. As a guide, file 6 (the palace) needs at least 150 separate shapes, files 3 to 5 at least 40 each.

COLOUR (applies to every file)
- Flat colours only, at most 8 distinct hex colours per file, taken from the reference palette: pale blush pink, dusty rose, mauve, plum, deep plum, pale pink-white snow, warm cream, warm amber yellow.
- The scene is hazy and warm. Elements that are further away are paler and closer to the pink of the sky; nearer elements are darker and more plum.
- The low sun is at the upper right. Faces that look towards the right are lighter, faces that look towards the left are darker.
- Lit windows are small solid warm amber yellow shapes. No glow around them.

CONTENT (applies to every file)
- Draw only the element described for that file. No sky, no sun, no sun glow, no haze, no snow ground, no snow slope, no snowboarder, no glowing lights trail, no frame.
- Flat side-on view with no perspective tilt.
- The element stands on the bottom edge (y = 600) and is cut off straight along it.
- Every single object is a complete, closed shape. No object has a straight vertical cut side, and nothing is sliced off by the left or right edge.

SEAMLESS HILL STRIPS (applies to files 1 and 2)
These strips repeat side by side in the game, so each must tile without a visible seam. Think of the strip as a piece cut out of an endless landscape: the land simply continues across both edges.
- The element runs across the full width from x = 0 to x = 1672. No empty margin at the sides.
- Three points of the outline are fixed, given below: its height at the two edges (x = 0 and x = 1672, always the same value), and its height a little way in (at x = 140 and at x = 1532). Between the edge and that inner point the outline rises gently, so each edge sits in a wide, shallow saddle between two hills.
- The edges must NOT be a flat shelf, a deep notch or a steep drop: no level stretch longer than 60 units next to an edge, and no slope steeper than 30 degrees within 200 units of an edge.
- Every colour band that touches the left edge touches the right edge with the same colour between the same y values, so two copies placed next to each other join perfectly.

SEAMLESS LEVEL STRIPS (applies to files 3, 4 and 7)
These strips also repeat side by side, but they end in a level band instead of a hill:
- The element runs across the full width from x = 0 to x = 1672. No empty margin at the sides.
- A continuous band, described for each file, runs along the bottom across the full width. Its top outline is at exactly the y value given for the file at x = 0 and at x = 1672 and stays within 10 units of that height for the first 120 units and the last 120 units.
- Nothing rises above that band in the first 120 units and the last 120 units, so no building, tower or tree is cut by an edge.
- Every colour band that touches the left edge touches the right edge with the same colour between the same y values.

THE 10 FILES

File 1, "hills-a.svg": the distant hills exactly as along the horizon of the reference. Three overlapping long, soft, rounded hill bands in pale dusty rose and pale mauve, the furthest palest, with smooth outlines and nothing standing on them. Highest point at y = 380. Seamless: the outline is at y = 500 at x = 0 and at x = 1672, and at about y = 480 at x = 140 and at x = 1532.

File 2, "hills-b.svg": a different section of the same distant hills, same style and the same tones as file 1: two long hill bands, lower overall, the higher one left of centre. Highest point at y = 420. Seamless: the outline is at y = 500 at x = 0 and at x = 1672, and at about y = 480 at x = 140 and at x = 1532, exactly as in file 1, with the same colours at the edges, so that files 1 and 2 can be placed next to each other.

File 3, "city-a.svg": the hazy old-town skyline from the right of the reference, without the cathedral. Along the bottom a continuous band of soft rounded tree crowns in dusty rose. Behind it, between x = 150 and x = 1522, a low huddle of rooftops, gables and chimneys in pale mauve with thin pale snow lines on the roofs, and one round dome with a small lantern on top as in the reference. Highest point (the dome) at y = 420. Seamless: the top of the tree band is at y = 545 at x = 0 and at x = 1672.

File 4, "city-b.svg": a second, different stretch of the same skyline in the same style and tones as file 3: the same band of tree crowns, and behind it wider roofs, a row of dormer windows and two small church towers with pointed caps. No dome. Highest point at y = 430. Seamless: the top of the tree band is at y = 545 at x = 0 and at x = 1672, exactly as in file 3, with the same colours at the edges.

File 5, "cathedral.svg": the gothic cathedral from the right of the reference as one single object in the middle of the file, about 520 wide, not touching the left or right edge. One tall, slim, pointed spire with fine pinnacles, a long steep roof covered in the zigzag tile pattern of the reference in mauve and dusty rose, a lower tower and the nave below, standing on a low band of roofs that tapers out on both sides. Highest point (the spire tip) at y = 60.

File 6, "palace.svg": the baroque palace from the centre of the reference as one single object in the middle of the file, about 1480 wide in total, not touching the left or right edge. A taller central block with a flat roof, a row of sculptures and urns along its roof line and tall arched windows; two long, lower wings to the left and right with two rows of windows each; and a small, low pavilion at each far end, as in the reference. Warm cream walls, dusty rose roofs with thin pale snow lines, mauve shadow sides, and every window a small warm amber yellow shape. In front of the central block a wide, shallow flight of steps. Highest point (the roof sculptures) at y = 290, the wings reach up to y = 370.

File 7, "gardens.svg": the formal garden terraces between the palace and the rider, as in the middle of the reference. Three long, level, horizontal bands stacked one above the other like low steps: clipped hedge walls and low retaining walls in dusty rose, mauve and plum, the lowest band darkest, each with a thin pale snow line along its top. One short flight of garden steps is cut into the upper band near the middle. Nothing else stands on the bands. Seamless: the top of the upper band is at y = 470 across the whole width, including at x = 0 and at x = 1672, and all three bands run level from edge to edge.

File 8, "topiary.svg": three separate clipped cone trees side by side, each in its own group, with at least 250 units of empty space between them, not touching the left or right edge. Each is a smooth, slim cone with slightly rounded sides and a rounded tip, exactly like the clipped trees in the reference, in mauve with a darker plum left side and a small pale snow cap on the tip: <g id="cone-tall">: about 170 wide, reaching up to y = 130; <g id="cone-medium">: about 150 wide, reaching up to y = 270; <g id="cone-small">: about 120 wide, reaching up to y = 380.

File 9, "foreground.svg": three separate dark foreground silhouettes side by side, each in its own group, with at least 150 units of empty space between them, not touching the left or right edge: <g id="statue">: the classical garden statue of a standing figure on a tall square pedestal from the left edge of the reference, in deep plum with a pale snow line on the top of the pedestal and on the shoulders, about 260 wide, reaching up to y = 40; <g id="hedge-large">: a large rounded clipped hedge mound in deep plum with a pale snow cap, like the ones in the bottom corners of the reference, about 520 wide, reaching up to y = 330; <g id="hedge-small">: a smaller rounded hedge mound with a snow cap, about 300 wide, reaching up to y = 450. Two or three tones only.

File 10, "props.svg": six separate small objects in one row, each in its own group, at least 70 units apart, not touching the left or right edge, seen exactly from the side, each ending flat on y = 600 with no snow mound or ground under it: <g id="topiary-low">: a short, stout clipped cone tree in plum with a pale snow cap, about 150 wide, reaching up to y = 380; <g id="topiary-tall">: a tall, slim clipped cone tree with a snow cap, about 150 wide, reaching up to y = 120; <g id="fountain">: the frozen two-tier garden fountain from the reference, a wide round basin with a central stem, a smaller upper bowl and short icicles hanging from both rims, about 400 wide, reaching up to y = 380; <g id="statue">: a small classical statue of a standing figure holding up a wreath, on a square pedestal, like the one at the right edge of the reference, about 140 wide, reaching up to y = 370; <g id="balustrade">: one section of the stone balustrade from the reference, about 560 wide, reaching up to y = 470: a square pier with a snow-capped ball on top at each end, a flat top rail with a pale snow line, a base rail, and a row of twelve turned balusters between them with empty space between the balusters; <g id="urn">: a stone garden urn on a small plinth with a snow cap, about 110 wide, reaching up to y = 400. Stone in dusty rose and mauve with plum shadow sides, trees in plum, snow in pale pink-white.
```

## Before you send them back

- Open each file in a text editor: it must start with `<svg` and contain `<path` shapes. If you see `<image`
  or a long block of `base64`, it is a bitmap wrapped in an SVG; regenerate it.
- File names: `hills-a.svg`, `hills-b.svg`, `city-a.svg`, `city-b.svg`, `cathedral.svg`, `palace.svg`,
  `gardens.svg`, `topiary.svg`, `foreground.svg`, `props.svg`.
- For files 1 and 2, put two copies side by side and look at the join: no flat gap between two hill groups
  and no narrow dip.
- For files 3, 4 and 7, check that nothing is cut by the left or right edge and that the bottom band has the
  same height and colour at both edges.
- The palace is the picture people will look at longest. If it comes back with fewer window rows than the
  reference or without the roof sculptures, ask for "the same file with every window and roof sculpture of
  the reference, keeping the outline".
- The spaces between the balusters must be empty, not filled with a colour.
- If a layer comes back with sky, sun glow, haze or snow ground in it, regenerate it; those can't be removed
  cleanly.
