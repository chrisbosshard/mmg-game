# Red rock gorge — one prompt for all layers, SVG output

Attach the Red Rock Gorge reference image (`08-red-rock-gorge`) and paste the whole block below.

The game draws the sky, the sun and its glow, the haze between the layers, the snow slope, the canyon gaps
the rider jumps, the rock bridge the rider rides over, the wooden rails and the hearts itself, so no images
are needed for those.

```
Use the attached image as the exact reference. I need 9 separate SVG files, each showing ONE isolated scenery layer of this red rock canyon in winter for a side-scrolling game. Create them one after another as separate files, never combined into one picture. If you can only produce one file per reply, produce file 1 now and continue with the next one each time I write "next".

OUTPUT FORMAT (applies to every file; this is mandatory)
- The result must be a real vector SVG file (.svg), not a PNG, JPG or WebP, and not a screenshot of a vector drawing.
- Every file starts with exactly this root element: <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1672 600">
- Allowed elements: <g>, <path>, <polygon>, <rect>, <circle>, <ellipse>, each with a solid fill colour as a hex value.
- Not allowed: <image> or any embedded or linked bitmap, base64 data, gradients, patterns, filters, blur, glow effects, masks, opacity below 1, strokes of any kind, text, fonts, scripts, CSS style sheets, external references.
- Thin things such as the twigs of a bare bush are drawn as narrow filled shapes that taper to a point, not as strokes.
- No background shape: everything outside the drawn element stays empty and transparent. The opening under a rock arch is empty and transparent too.
- If you draw or generate a raster image first, trace it into vector paths yourself and deliver only the SVG. Never wrap a raster image inside an SVG file.
- Coordinates: x runs from 0 (left edge) to 1672 (right edge). y = 0 is the top edge, y = 600 is the bottom edge, which is the base line every element stands on. "Reaching up to y = 300" means the element's highest point is at y = 300.

FIDELITY (applies to every file)
Copy the described part of the reference faithfully: same outlines, same proportions, same broad flat facets, same calm level of detail. Do not redesign, simplify, add or remove anything. Every cliff, mesa and rock is built from several separate flat facet shapes (a sunlit face, a shadow face, a flat top, a snow cap), not from one outline with one fill. Keep the flat tops, the vertical faces and the stepped ledges of the reference. As a guide, files 5 and 6 need at least 60 separate shapes each, files 1 to 4 at least 25 each.

COLOUR (applies to every file)
- Flat colours only, at most 7 distinct hex colours per file, taken from the reference palette: pale peach, salmon pink, terracotta orange, rust red, red-brown, deep maroon, pale pink-white snow.
- The scene is hazy and warm. Elements that are further away are paler and closer to the peach of the sky; nearer elements are darker and more saturated.
- The low sun is at the upper right. Faces that look towards the right are the lighter terracotta orange, faces that look towards the left are the darker rust red or red-brown.
- Snow lies only on flat tops and ledges, as thin pale pink-white caps with a straight lower edge.

CONTENT (applies to every file)
- Draw only the element described for that file. No sky, no sun, no sun glow, no haze, no snow slope, no snowboarder, no glowing lights trail, no frame.
- Flat side-on view with no perspective tilt.
- The element stands on the bottom edge (y = 600) and is cut off straight along it.
- Every single object is a complete, closed shape. No object has a straight vertical cut side at the left or right edge of the file, and nothing is sliced off by the left or right edge.

SEAMLESS STRIPS (applies to files 1 to 6)
These strips repeat side by side in the game, so each must tile without a visible seam. Each one consists of a low, level band of ground with the rock formations standing on it:
- The element runs across the full width from x = 0 to x = 1672. No empty margin at the sides.
- A continuous low band, described for each file, runs along the bottom across the full width. Its top outline is at exactly the y value given for the file at x = 0 and at x = 1672 and stays within 10 units of that height for the first 120 units and the last 120 units.
- Nothing rises above that band in the first 120 units and the last 120 units, so no mesa, cliff or rock is cut by an edge. The formations nearest the edges slope or step down to the band, they do not end in a tall vertical wall right next to the edge.
- Every colour band that touches the left edge touches the right edge with the same colour between the same y values, so two copies placed next to each other join perfectly.

THE 9 FILES

File 1, "mesas-far-a.svg": the most distant mesas and buttes exactly as along the horizon of the reference, in pale peach and pale salmon. One long, flat-topped mesa in the middle with stepped shoulders, a pair of slim rock towers to the left of it and a single small butte to the right, standing on a flat hazy plain. Two or three close tones only, with very thin paler caps on the flat tops. Highest point at y = 330. Seamless: the top of the plain is at y = 520 at x = 0 and at x = 1672.

File 2, "mesas-far-b.svg": a different section of the same distant horizon, same style and the same tones as file 1: one broad castle-shaped butte with a notched top to the right of centre, as on the right of the reference, and two low, wide mesas to the left. Highest point at y = 350. Seamless: the top of the plain is at y = 520 at x = 0 and at x = 1672, exactly as in file 1, with the same colours at the edges, so that files 1 and 2 can be placed next to each other.

File 3, "plateaus-a.svg": the middle-distance canyon country from the centre of the reference, in salmon pink and light terracotta. Three or four overlapping flat plateaus with stepped, vertical edges, each a little darker than the one behind it, with thin snow caps on their tops and one narrow side canyon cut between two of them. Highest point at y = 360. Seamless: the lowest plateau forms the band, its top is at y = 500 at x = 0 and at x = 1672.

File 4, "plateaus-b.svg": a second, different stretch of the same middle-distance plateaus in the same style and tones as file 3: two long plateaus and a free-standing flat-topped butte between them. Highest point at y = 380. Seamless: the top of the lowest plateau is at y = 500 at x = 0 and at x = 1672, exactly as in file 3, with the same colours at the edges.

File 5, "walls-a.svg": the big stepped canyon cliffs from the left half of the reference. A group of massive red rock walls that rise in three or four steps like a giant staircase, each step with a flat ledge, a thin snow cap on the ledge, a tall sunlit face in terracotta orange looking to the right and a shadow face in rust red looking to the left, with a few vertical cracks drawn as narrow darker facets. They stand on a low rock ledge with a snow line on top. The cliffs rise only between x = 140 and x = 1532 and step down towards both sides. Highest point at y = 110. Seamless: the top of the low ledge is at y = 470 at x = 0 and at x = 1672.

File 6, "walls-b.svg": a second, different group of the same canyon cliffs in the same style and tones as file 5: two separate stepped rock masses with a deep V-shaped notch between them, the taller one on the right, each with snow-capped ledges. Highest point at y = 150. Seamless: the top of the low ledge is at y = 470 at x = 0 and at x = 1672, exactly as in file 5, with the same colours at the edges.

File 7, "arch.svg": the natural rock arch from the right of the reference as one single object in the middle of the file, about 1000 wide, not touching the left or right edge. A thick, heavy span of red rock that bridges a wide, rounded, empty and transparent opening, resting on two massive stepped piers that widen towards the base line. Snow caps on the top of the span and on the ledges of the piers, a sunlit terracotta face on the right-hand pier and under the right half of the span, rust red shadow faces on the left. The opening is about 420 wide and reaches up to about y = 250. Highest point of the arch at y = 130.

File 8, "foreground.svg": four separate dark foreground silhouettes side by side, each in its own group, with at least 120 units of empty space between them, not touching the left or right edge: <g id="cliff">: a tall, dark rock buttress in deep maroon with one red-brown facet and a snow cap on a ledge half-way up, like the dark rock at the left edge of the reference, about 420 wide, standing on y = 600 and reaching up to y = 40, with an irregular, complete outline on both sides; <g id="rock-large">: a large angular boulder pile in deep maroon with a snow cap, like the one in the bottom-left corner of the reference, about 420 wide, reaching up to y = 380; <g id="rock-small">: a smaller angular rock with a snow cap, about 240 wide, reaching up to y = 470; <g id="bush">: a bare, leafless desert bush of forked twigs in deep maroon, like the one on the left of the reference, about 220 wide, reaching up to y = 380. Two or three tones only.

File 9, "props.svg": six separate small objects in one row, each in its own group, at least 80 units apart, not touching the left or right edge, seen exactly from the side, each ending flat on y = 600 with no snow mound or ground under it: <g id="boulder-a">: an angular red rock boulder with a flat sunlit face and a small snow cap, like the one lying on the slope in the reference, about 250 wide, reaching up to y = 380; <g id="boulder-b">: a second, different boulder made of two stacked blocks with a snow cap, about 230 wide, reaching up to y = 370; <g id="spire-small">: a slim free-standing rock spire with a wider cap stone and a snow cap, about 110 wide, reaching up to y = 330; <g id="spire-tall">: a taller rock spire with two stepped ledges and a snow cap, about 150 wide, reaching up to y = 160; <g id="bush">: a small bare desert bush of forked twigs in red-brown, like the one on the right of the reference, about 150 wide, reaching up to y = 440; <g id="stones">: a low group of three small stones with snow caps, about 200 wide, reaching up to y = 540. Rock in terracotta orange and rust red with red-brown shadow facets.
```

## Before you send them back

- Open each file in a text editor: it must start with `<svg` and contain `<path` shapes. If you see `<image`
  or a long block of `base64`, it is a bitmap wrapped in an SVG; regenerate it.
- File names: `mesas-far-a.svg`, `mesas-far-b.svg`, `plateaus-a.svg`, `plateaus-b.svg`, `walls-a.svg`,
  `walls-b.svg`, `arch.svg`, `foreground.svg`, `props.svg`.
- For files 1 to 6, put two copies side by side and look at the join: the low band must run through at the
  same height and colour, and no cliff may end in a tall vertical wall right at an edge.
- The opening under the arch must be empty, not filled with a colour.
- If the cliffs in files 5 and 6 come back as smooth hills, ask for "the same file with flat tops, vertical
  faces and stepped ledges as in the reference, keeping the edge points".
- If a layer comes back with sky, sun glow, haze or snow ground in it, regenerate it; those can't be removed
  cleanly.
