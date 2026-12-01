# Oslo frozen harbour — one prompt for all layers, SVG output

Attach the Oslo harbour reference image (`04-oslo-frozen-harbour`) and paste the whole block below.

The game draws the sky, the sun and its glow, the water with its ice sheets and reflections, the snow-covered
quay the rider is on, the harbour gaps, the rails, the hearts and the haze between layers itself, so no images
are needed for those.

```
Use the attached image as the exact reference. I need 10 separate SVG files, each showing ONE isolated scenery layer of this frozen harbour scene for a side-scrolling game. Create them one after another as separate files, never combined into one picture. If you can only produce one file per reply, produce file 1 now and continue with the next one each time I write "next".

OUTPUT FORMAT (applies to every file; this is mandatory)
- The result must be a real vector SVG file (.svg), not a PNG, JPG or WebP, and not a screenshot of a vector drawing.
- Every file starts with exactly this root element: <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1672 600">
- Allowed elements: <g>, <path>, <polygon>, <rect>, <circle>, <ellipse>, each with a solid fill colour as a hex value.
- Not allowed: <image> or any embedded or linked bitmap, base64 data, gradients, patterns, filters, blur, glow effects, masks, opacity below 1, strokes of any kind, text, fonts, scripts, CSS style sheets, external references.
- Thin things such as masts, rigging lines and railings are drawn as narrow filled shapes, not as strokes.
- No background shape: everything outside the drawn element stays empty and transparent.
- If you draw or generate a raster image first, trace it into vector paths yourself and deliver only the SVG. Never wrap a raster image inside an SVG file.
- Coordinates: x runs from 0 (left edge) to 1672 (right edge). y = 0 is the top edge, y = 600 is the bottom edge, which is the base line every element stands on. "Height 300" means the element reaches up to y = 300.

FIDELITY (applies to every file)
Copy the described part of the reference faithfully: same outlines, same proportions, same calm flat style, same level of detail. Do not redesign, simplify, add or remove anything. Keep the saw-tooth conifer skylines, the pale snow fields between the forest bands, every building block and every lit window that is in the reference. As a guide, files 1 to 3 need at least 40 separate shapes each, files 5 to 7 at least 50.

COLOUR (applies to every file)
- Flat colours only, at most 8 distinct hex colours per file, taken from the reference palette: dark slate teal, mid teal-grey, pale teal-grey, pale snow blue-white, and warm yellow only for lit windows.
- The scene is hazy and muted. Elements that are further away are paler and closer to the sky colour; nearer elements are darker.
- Lit windows are small solid warm yellow rectangles. No glow around them.

CONTENT (applies to every file)
- Draw only the element described for that file. No sky, no sun, no sun glow, no water, no ice, no reflections, no haze, no snow-covered quay, no snowboarder, no glowing lights trail, no frame.
- Flat side-on view with no perspective tilt.
- The element stands on the bottom edge (y = 600) and is cut off straight along it.
- Every single object is a complete, closed shape. No object has a straight vertical cut side, and nothing is sliced off by the left or right edge.

SEAMLESS STRIPS (applies to files 1, 2, 3, 5 and 6)
These strips repeat side by side in the game, so each must tile without a visible seam:
- The element runs across the full width from x = 0 to x = 1672. No empty margin at the sides.
- Its outline is at exactly the y value given for the file at x = 0 and at x = 1672, and it runs level at that height for the first 80 units and the last 80 units. It must not dip into a notch or a valley at the edges and must not rise into a bump there.
- Every colour band that touches the left edge touches the right edge with the same colour between the same y values, so two copies placed next to each other join perfectly.
- No tree, hill crest or building is cut by the left or right edge.

THE 10 FILES

File 1, "hills-far-a.svg": the distant forested hills exactly as along the horizon of the reference. Three overlapping long, low, rounded hill bands, the furthest palest, each with a fine saw-tooth skyline of tiny conifer tops, and with smooth pale snow fields lying between the forest bands as in the reference. Pale teal-grey tones only. Highest point at y = 330. Seamless: the outline is at y = 470 at x = 0 and at x = 1672.

File 2, "hills-far-b.svg": a different section of the same distant hills, same style and the same tones as file 1: two long hill bands with one wide snow field between them, lower overall. Highest point at y = 380. Seamless: the outline is at y = 470 at x = 0 and at x = 1672, exactly as in file 1, with the same colours at the edges, so that files 1 and 2 can be placed next to each other.

File 3, "shore.svg": the nearer, darker forested shoreline from the left of the reference: one long low band of dense conifer forest in mid teal-grey with a saw-tooth skyline, a slightly darker lower edge and a thin pale snow line along its foot. Highest point at y = 430. Seamless: the outline is at y = 520 at x = 0 and at x = 1672.

File 4, "islands.svg": two separate small islands side by side, each in its own group, at least 200 units apart, not touching the left or right edge, each a complete low mound that tapers down to the base line on both sides: <g id="island-large">: the long, low wooded island from the middle of the reference, about 760 wide, with a dense crown of small conifers in dark slate teal and a thin pale snow line along its foot, reaching up to y = 470; <g id="island-small">: the small flat rocky islet from the reference, about 300 wide, with three or four tiny conifers, reaching up to y = 540.

File 5, "city-a.svg": the low waterfront city from the right of the reference. A continuous row of plain, flat-roofed building blocks of different widths and heights in pale and mid teal-grey, with thin pale snow lines on the roofs and loose groups of small warm yellow lit windows, standing on a low straight quay wall. Highest roof at y = 430. Seamless: the outline is at y = 545 at x = 0 and at x = 1672 (the top of the quay wall, with no building in the first and last 80 units).

File 6, "city-b.svg": a second, different stretch of the same waterfront in the same style and tones as file 5: fewer, wider blocks, one slim tower, and a row of small trees on the quay. Highest point at y = 400. Seamless: the outline is at y = 545 at x = 0 and at x = 1672, exactly as in file 5, with the same colours at the edges.

File 7, "landmark.svg": the large white waterfront building with the long sloping roof from the right of the reference, as one single object in the middle of the file, about 1150 wide, not touching the left or right edge. Its long snow-white roof rises as a ramp from the base line on the left up to the right, a tall glass front under the roof is filled with warm yellow lit panels divided by slim dark uprights, and a plain pale box-shaped block stands behind it. Pale snow blue-white, pale teal-grey and warm yellow. Highest point at y = 300.

File 8, "boats.svg": two separate moored sailing boats side by side, each in its own group, at least 150 units apart, not touching the left or right edge, seen exactly from the side, with sails down: <g id="boat-large">: a sailing boat with a dark slate teal hull about 420 wide with a pale snow line along its deck, one tall mast reaching up to y = 60, a short crossbar and two thin rigging lines from the masthead to bow and stern; <g id="boat-small">: a smaller boat with a hull about 280 wide, a mast reaching up to y = 230 and two rigging lines. Two or three tones only.

File 9, "foreground.svg": three separate dark foreground silhouettes side by side, each in its own group, with at least 120 units of empty space between them, not touching the left or right edge: <g id="boat">: the bow half of a moored boat in very dark slate teal with a pale snow line on its deck, a tall mast reaching up to y = 20 and two rigging lines, like the one at the left edge of the reference, about 420 wide, the hull ending in a complete rounded stern, not cut off; <g id="rock-large">: an angular rock in very dark slate teal with a pale snow cap, like the one in the bottom-left corner of the reference, tapering down to the base line on both sides, reaching up to y = 380; <g id="rock-small">: a smaller angular rock with a snow cap, reaching up to y = 470. Two or three tones only.

File 10, "props.svg": five separate small objects in one row, each in its own group, at least 100 units apart, not touching the left or right edge, seen exactly from the side, each ending flat on y = 600 with no snow mound or ground under it: <g id="bollard">: a short, stout cast-iron mooring bollard with a wider rounded head and a pale snow cap, about 150 wide, reaching up to y = 430; <g id="bench">: the plain low harbour bench from the reference, a long thin seat slab on two short legs with a pale snow line on top, about 420 wide, reaching up to y = 480; <g id="piling">: two round wooden mooring posts of slightly different height standing 120 apart, each with a small snow cap, reaching up to y = 400; <g id="ice-floe">: a flat, angular slab of ice with a pale snow top, about 260 wide, reaching up to y = 520; <g id="post">: a slim harbour light post with a small warm yellow lamp head and a snow cap, about 60 wide, reaching up to y = 200. Dark slate teal with pale snow blue-white, warm yellow only for the lamp.
```

## Before you send them back

- Open each file in a text editor: it must start with `<svg` and contain `<path` shapes. If you see `<image`
  or a long block of `base64`, it is a bitmap wrapped in an SVG; regenerate it.
- File names: `hills-far-a.svg`, `hills-far-b.svg`, `shore.svg`, `islands.svg`, `city-a.svg`, `city-b.svg`,
  `landmark.svg`, `boats.svg`, `foreground.svg`, `props.svg`.
- For files 1, 2, 3, 5 and 6, check the left and right edges: same height, same colours, level for a short
  stretch, no notch and nothing cut in half.
- If a layer comes back with sky, sun glow, water, reflections or haze in it, regenerate it; those can't be
  removed cleanly.
- If a layer looks much plainer than the reference, ask the tool for "the same file with twice as many
  shapes, keeping the outline and the edge points".
