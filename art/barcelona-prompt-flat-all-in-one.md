# Barcelona Mediterranean snowfall — one prompt for all layers, SVG output

Attach the Barcelona reference image (`09-barcelona-mediterranean-snowfall`) and paste the whole block below.

The game draws the sky, the sun and its glow, the sea with its glitter, the haze between the layers, the snow
slope, the steps the rider jumps and the hearts itself, so no images are needed for those.

```
Use the attached image as the exact reference. I need 9 separate SVG files, each showing ONE isolated scenery layer of this Mediterranean city under snow at sunset for a side-scrolling game. Create them one after another as separate files, never combined into one picture. If you can only produce one file per reply, produce file 1 now and continue with the next one each time I write "next".

OUTPUT FORMAT (applies to every file; this is mandatory)
- The result must be a real vector SVG file (.svg), not a PNG, JPG or WebP, and not a screenshot of a vector drawing.
- Every file starts with exactly this root element: <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1672 600">
- Allowed elements: <g>, <path>, <polygon>, <rect>, <circle>, <ellipse>, each with a solid fill colour as a hex value.
- Not allowed: <image> or any embedded or linked bitmap, base64 data, gradients, patterns, filters, blur, glow effects, masks, opacity below 1, strokes of any kind, text, fonts, scripts, CSS style sheets, external references.
- Thin things such as spire tips, antenna masts and the ribs of palm fronds are drawn as narrow filled shapes, not as strokes.
- Mosaic surfaces are drawn as many small separate flat tile shapes with narrow gaps of the cream base colour between them. No pattern fills.
- No background shape: everything outside the drawn element stays empty and transparent. The space between palm fronds is empty and transparent too.
- If you draw or generate a raster image first, trace it into vector paths yourself and deliver only the SVG. Never wrap a raster image inside an SVG file.
- Coordinates: x runs from 0 (left edge) to 1672 (right edge). y = 0 is the top edge, y = 600 is the bottom edge, which is the base line every element stands on. "Reaching up to y = 300" means the element's highest point is at y = 300.

FIDELITY (applies to every file)
Copy the described part of the reference faithfully: same outlines, same proportions, same calm flat style, same level of detail. Do not redesign, simplify, add or remove anything. Keep the dense jumble of small flat-roofed blocks in the city, the slender spires of the basilica, the wavy mosaic bands and the chequered tower of the park building, and the drooping fronds of the palms. As a guide, files 3 and 4 need at least 80 separate shapes each, files 5 and 6 at least 100 each.

COLOUR (applies to every file)
- Flat colours only, at most 8 distinct hex colours per file, taken from the reference palette: warm peach, coral pink, salmon, dusty rose, cream, muted teal, mustard yellow, deep aubergine, pale pink-white snow.
- The scene is hazy and warm. Elements that are further away are paler and closer to the peach of the sky; nearer elements are darker and more saturated.
- The low sun is at the right. Faces that look towards the right are lighter, faces that look towards the left are darker.
- Snow lies as thin pale pink-white caps on flat roofs, wall tops and the upper side of palm fronds and shrubs.

CONTENT (applies to every file)
- Draw only the element described for that file. No sky, no sun, no sun glow, no sea, no water, no haze, no snow slope, no snowboarder, no glowing lights trail, no frame.
- Flat side-on view with no perspective tilt.
- The element stands on the bottom edge (y = 600) and is cut off straight along it.
- Unless a file says otherwise, every single object is a complete, closed shape, no object has a straight vertical cut side, and nothing is sliced off by the left or right edge.

SEAMLESS HILL STRIPS (applies to files 1 and 2)
These strips repeat side by side in the game, so each must tile without a visible seam. Think of the strip as a piece cut out of an endless landscape: the land simply continues across both edges.
- The element runs across the full width from x = 0 to x = 1672. No empty margin at the sides.
- Three points of the outline are fixed, given below: its height at the two edges (x = 0 and x = 1672, always the same value), and its height a little way in (at x = 140 and at x = 1532). Between the edge and that inner point the outline rises gently, so each edge sits in a wide, shallow saddle between two hills.
- The edges must NOT be a flat shelf, a deep notch or a steep drop: no level stretch longer than 60 units next to an edge, and no slope steeper than 30 degrees within 200 units of an edge.
- Every colour band that touches the left edge touches the right edge with the same colour between the same y values, so two copies placed next to each other join perfectly.

SEAMLESS CITY STRIPS (applies to files 3 and 4)
These strips also repeat side by side, and the city must carry on across the join without a gap:
- The city fills the full width from x = 0 to x = 1672 with buildings. No empty margin and no bare stretch at the sides.
- The first 60 units (x = 0 to 60) and the last 60 units (x = 1612 to 1672) are the two halves of one and the same plain flat-roofed block: the same wall colour, the same roof height at exactly y = 500, the same thin snow line on the roof, and no windows, doors or chimneys in those two parts. When two copies are placed next to each other, the two halves join into one ordinary block. This is the only object that touches an edge.
- Every colour band that touches the left edge touches the right edge with the same colour between the same y values.

THE 9 FILES

File 1, "hills-a.svg": the distant coastal hills exactly as on the left of the reference, in muted teal with a slightly paler band behind. Two overlapping long, soft hill ridges, with one slim communications tower and one small hilltop building on the higher ridge, as in the reference. Highest point of the hills at y = 340, the tower tip at y = 290. Seamless: the outline is at y = 480 at x = 0 and at x = 1672, and at about y = 455 at x = 140 and at x = 1532.

File 2, "hills-b.svg": a different section of the same distant hills, same style and the same tones as file 1: one long, lower ridge that falls gently towards the right, with nothing standing on it. Highest point at y = 390. Seamless: the outline is at y = 480 at x = 0 and at x = 1672, and at about y = 455 at x = 140 and at x = 1532, exactly as in file 1, with the same colours at the edges, so that files 1 and 2 can be placed next to each other.

File 3, "city-a.svg": the city roofscape from the middle of the reference. A dense jumble of small flat-roofed blocks of many different widths and heights, overlapping in three rows, the back row palest: coral pink, salmon and dusty rose walls, thin pale snow lines on the roofs, a few small darker window openings, a few roof terraces and water tanks. Highest roof at y = 400. Seamless as described above: the shared edge block has its roof at y = 500.

File 4, "city-b.svg": a second, different stretch of the same roofscape in the same style and tones as file 3: lower and wider blocks towards the left, and on the right one tall, slim, sail-shaped tower in pale cream like the one at the waterfront in the reference, reaching up to y = 300. All other roofs stay below y = 420. Seamless as described above: the shared edge block has its roof at y = 500 and the same wall colour as in file 3, so that files 3 and 4 can be placed next to each other.

File 5, "basilica.svg": the great basilica from the centre of the reference as one single object in the middle of the file, about 620 wide, not touching the left or right edge. A cluster of four tall, slender, tapering spires of slightly different height with small bulb tips, two lower towers beside them, a tall arched portal and the stepped body of the church below, in dusty rose with coral pink sunlit sides and a few narrow darker window slits. It stands on a low row of ordinary rooftops that tapers out on both sides. Highest spire tip at y = 50.

File 6, "pavilion.svg": the park building from the left of the reference as one single object in the middle of the file, about 1000 wide, not touching the left or right edge. A cream-coloured arcade with four round arches whose openings are filled with a darker cream, a wavy roof edge covered by a band of small mosaic tiles in muted teal, coral pink and mustard yellow with a thick snow cap along its top, a slim tower rising from the roof with a blue-and-cream chequered shaft, a bulb-shaped top and a snow cap, and two rounded dark green shrubs with snow caps beside the building. Highest point (the tower tip) at y = 90, the arcade roof at about y = 330.

File 7, "palms.svg": four separate plants side by side for the middle distance, each in its own group, with at least 150 units of empty space between them, not touching the left or right edge, in muted teal-green with slightly darker trunks and small pale snow dabs on the upper side of the fronds: <g id="palm-tall">: a slim palm with a gently curved trunk and a crown of nine drooping fronds, about 330 wide, reaching up to y = 80; <g id="palm-medium">: a palm with a straight trunk and a fuller crown, like the one in the middle-left of the reference, about 300 wide, reaching up to y = 220; <g id="palm-small">: a short, stout palm, about 260 wide, reaching up to y = 340; <g id="shrub">: a rounded, cloud-shaped shrub with a snow cap, like the ones in the reference, about 360 wide, reaching up to y = 430.

File 8, "foreground.svg": three separate dark foreground silhouettes side by side, each in its own group, with at least 150 units of empty space between them, not touching the left or right edge, in deep aubergine with one slightly lighter tone: <g id="palm">: a large palm with a thick trunk and a wide crown of drooping fronds, like the one at the left edge of the reference, about 520 wide, standing on y = 600 and reaching up to y = 20; <g id="agave-large">: a big agave plant with eleven long pointed leaves fanning out, like the one in the bottom-left corner of the reference, about 420 wide, reaching up to y = 330; <g id="agave-small">: a low, bushy plant with rounded leaf clusters, like the one in the bottom-right corner of the reference, about 300 wide, reaching up to y = 440. Two tones only, no snow.

File 9, "props.svg": six separate small objects in one row, each in its own group, at least 70 units apart, not touching the left or right edge, seen exactly from the side, each ending flat on y = 600 with no snow mound or ground under it: <g id="planter-a">: a low, round-sided planter covered in small mosaic tiles in muted teal, coral pink, mustard yellow and cream, with a rounded dark green shrub with a snow cap growing out of it, about 240 wide, reaching up to y = 390; <g id="planter-b">: a square mosaic-tiled planter with a small agave in it and snow on its rim, about 220 wide, reaching up to y = 380; <g id="wall">: one straight section of the low mosaic bench wall from the reference, about 600 wide, with a perfectly level top at y = 480, rounded ends, its whole face covered in small irregular mosaic tiles in the same four colours, and a thin snow cap along the top; <g id="palm">: a young palm with a short trunk and seven drooping fronds with snow dabs, about 260 wide, reaching up to y = 150; <g id="shrub">: a small rounded shrub with a snow cap, about 180 wide, reaching up to y = 470; <g id="pot">: a terracotta pot with a small spiky plant, about 110 wide, reaching up to y = 440.
```

## Before you send them back

- Open each file in a text editor: it must start with `<svg` and contain `<path` shapes. If you see `<image`
  or a long block of `base64`, it is a bitmap wrapped in an SVG; regenerate it.
- File names: `hills-a.svg`, `hills-b.svg`, `city-a.svg`, `city-b.svg`, `basilica.svg`, `pavilion.svg`,
  `palms.svg`, `foreground.svg`, `props.svg`.
- For files 1 and 2, put two copies side by side and look at the join: no flat gap between two hill groups
  and no narrow dip.
- For files 3 and 4, put two copies side by side: the half block at the right edge and the half block at the
  left edge must join into one plain block with one roof line. If the city leaves a bare gap at the join
  (the Vienna skyline and the gorge cliffs did), ask for "the same file with buildings right up to both
  edges and the shared half block at each edge".
- The mosaic must be made of separate small tile shapes. If it comes back as one flat colour or as a
  pattern fill, regenerate it.
- If a layer comes back with sky, sun glow, sea, haze or snow ground in it, regenerate it; those can't be
  removed cleanly.
