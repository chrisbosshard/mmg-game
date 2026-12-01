# Volcanic coast — one prompt for all layers, SVG output

Attach the Volcanic Coast reference image (`10-volcanic-coast`) and paste the whole block below.

The game draws the night sky, the stars, the red glow behind the volcano, the sea, the steam plumes, the haze
between the layers, the snow slope, the lava cracks the rider jumps, the rock bridge the rider rides over and
the hearts itself, so no images are needed for those.

```
Use the attached image as the exact reference. I need 7 separate SVG files, each showing ONE isolated scenery layer of this volcanic coast at dusk for a side-scrolling game. Create them one after another as separate files, never combined into one picture. If you can only produce one file per reply, produce file 1 now and continue with the next one each time I write "next".

OUTPUT FORMAT (applies to every file; this is mandatory)
- The result must be a real vector SVG file (.svg), not a PNG, JPG or WebP, and not a screenshot of a vector drawing.
- Every file starts with exactly this root element: <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1672 600">
- Allowed elements: <g>, <path>, <polygon>, <rect>, <circle>, <ellipse>, each with a solid fill colour as a hex value.
- Not allowed: <image> or any embedded or linked bitmap, base64 data, gradients, patterns, filters, blur, glow effects, masks, opacity below 1, strokes of any kind, text, fonts, scripts, CSS style sheets, external references.
- Thin things such as lava cracks are drawn as narrow, jagged filled shapes, not as strokes.
- No background shape: everything outside the drawn element stays empty and transparent.
- If you draw or generate a raster image first, trace it into vector paths yourself and deliver only the SVG. Never wrap a raster image inside an SVG file.
- Coordinates: x runs from 0 (left edge) to 1672 (right edge). y = 0 is the top edge, y = 600 is the bottom edge, which is the base line every element stands on. "Reaching up to y = 300" means the element's highest point is at y = 300.

FIDELITY (applies to every file)
Copy the described part of the reference faithfully: same outlines, same proportions, same broad flat facets, same calm level of detail. Do not redesign, simplify, add or remove anything. Every cliff and rock is built from several separate flat facet shapes (a flat snow top, a lighter face, a darker face, a ledge), not from one outline with one fill. Keep the flat snow-covered tops, the steep dark basalt faces and the angular, faceted look of the reference. As a guide, files 4 and 5 need at least 60 separate shapes each, file 1 at least 30.

COLOUR (applies to every file)
- Flat colours only, at most 7 distinct hex colours per file, taken from the reference palette: near-black plum, deep aubergine, dark basalt purple, muted mauve, dusky pink snow, pale pink-white snow, and ember orange only for lava cracks.
- It is dusk. Snow is not white: it is dusky pink on flat tops, with pale pink-white only on the edges that catch the last light. Rock faces are dark basalt purple and deep aubergine.
- Elements that are further away are paler and closer to the mauve of the horizon; nearer elements are darker.
- Lava cracks are thin, jagged, solid ember orange shapes on rock faces. No glow around them. Tiny town lights, where a file asks for them, are small solid warm yellow dots. No glow around them.

CONTENT (applies to every file)
- Draw only the element described for that file. No sky, no stars, no red glow, no sea, no water, no smoke, no steam, no haze, no snow slope, no snowboarder, no glowing lights trail, no frame.
- Flat side-on view with no perspective tilt.
- The element stands on the bottom edge (y = 600) and is cut off straight along it.
- Every single object is a complete, closed shape that falls to the base line on both sides. No object has a straight vertical cut side at the left or right, and nothing is sliced off by the left or right edge.

THE 7 FILES

File 1, "volcano.svg": the volcano from the centre of the reference as one single object in the middle of the file, about 1400 wide, not touching the left or right edge. A broad, low cone with long, gently curving flanks that run out flat towards both sides, a slightly flattened, notched summit, and long streaks and patches of dusky pink snow running down from the summit as in the reference. Muted mauve body with a slightly darker left flank. No smoke, no glow, no crater fire. Highest point at y = 200.

File 2, "coast-far.svg": the far shore on the horizon from the right of the reference, as a strip that repeats side by side. A very low, long band of dark land across the full width from x = 0 to x = 1672, whose top is at exactly y = 560 at x = 0 and at x = 1672 and stays within 6 units of that height for the first 150 units and the last 150 units. In the middle part it swells into two long, flat headlands reaching up to y = 520, with a loose sprinkle of about forty tiny warm yellow town lights along the shore of one of them, as in the reference. Muted mauve, two close tones. Every colour band that touches the left edge touches the right edge with the same colour between the same y values.

File 3, "islands.svg": two separate small islands side by side for the sea in the distance, each in its own group, at least 250 units apart, not touching the left or right edge, each a complete low shape that tapers down to the base line on both sides, in muted mauve with a slightly darker underside: <g id="island-long">: the long, flat-backed island from the reference, about 620 wide, reaching up to y = 520; <g id="island-small">: the small rounded islet from the reference, about 260 wide, reaching up to y = 550.

File 4, "headlands.svg": three separate coastal headlands side by side for the middle distance, each in its own group, with at least 90 units of empty space between them, not touching the left or right edge. Each is a stepped basalt plateau like the cliffs on the left of the reference: flat tops covered in dusky pink snow with a pale pink-white leading edge, steep faceted faces in dark basalt purple and deep aubergine that drop to the base line, and the plateau stepping down in two or three terraces towards the right. <g id="headland-large">: about 760 wide, three terraces, two thin ember orange lava cracks on its faces, reaching up to y = 290; <g id="headland-medium">: about 440 wide, two terraces, one lava crack, reaching up to y = 380; <g id="headland-small">: about 220 wide, a single flat-topped block, no lava crack, reaching up to y = 460.

File 5, "cliffs-near.svg": two separate nearer cliffs side by side, each in its own group, with at least 150 units of empty space between them, not touching the left or right edge, in the same style as file 4 but darker and with larger facets: <g id="cliff-a">: a tall stepped cliff, about 820 wide, with a wide snow-covered top, a snow-covered ledge half-way down, and three thin ember orange lava cracks, reaching up to y = 190; <g id="cliff-b">: a lower, wedge-shaped cliff that rises from left to right and ends in a steep face, about 560 wide, with one lava crack, reaching up to y = 300. Deep aubergine and near-black plum faces, dusky pink snow.

File 6, "foreground.svg": three separate dark foreground rock silhouettes side by side, each in its own group, with at least 150 units of empty space between them, not touching the left or right edge, each a complete shape that tapers down to the base line on both sides, in near-black plum with one deep aubergine facet tone and no snow: <g id="shard-large">: a large pile of sharp, angular basalt shards with one tall pointed peak, like the rocks in the bottom-left corner of the reference, about 520 wide, reaching up to y = 300; <g id="shard-medium">: a jagged group of three pointed rocks, like the ones in the bottom-right corner of the reference, about 380 wide, reaching up to y = 400; <g id="shard-small">: a single low, angular rock, about 240 wide, reaching up to y = 480. Two tones only.

File 7, "props.svg": six separate small objects in one row, each in its own group, at least 70 units apart, not touching the left or right edge, seen exactly from the side, each ending flat on y = 600 with no snow mound or ground under it: <g id="lava-rock-a">: an angular block of dark basalt with a small dusky pink snow cap and one thin, jagged ember orange crack running down its face, like the rock on the slope in the reference, about 240 wide, reaching up to y = 385; <g id="lava-rock-b">: a second, different lava rock made of two leaning slabs with a snow cap and an ember orange crack between them, about 250 wide, reaching up to y = 375; <g id="vent-low">: a low, wide volcanic vent mound of dark rock with a small notch-shaped opening at its top and a rim of dusky pink snow around it, no steam, about 260 wide, reaching up to y = 500; <g id="vent-tall">: a taller, cone-shaped vent chimney of stacked dark rock with an opening at its top and a little snow on one side, no steam, about 170 wide, reaching up to y = 400; <g id="rock-small">: a small angular rock with a snow cap, about 150 wide, reaching up to y = 510; <g id="stones">: a low group of three small dark stones, about 200 wide, reaching up to y = 550.
```

## Before you send them back

- Open each file in a text editor: it must start with `<svg` and contain `<path` shapes. If you see `<image`
  or a long block of `base64`, it is a bitmap wrapped in an SVG; regenerate it.
- File names: `volcano.svg`, `coast-far.svg`, `islands.svg`, `headlands.svg`, `cliffs-near.svg`,
  `foreground.svg`, `props.svg`.
- Only `coast-far.svg` repeats side by side: put two copies next to each other and check that the low band
  runs through at the same height and colour.
- The lava cracks must be solid thin shapes with no glow, and there must be no steam or smoke anywhere; the
  game adds both.
- If the cliffs come back as rounded hills, ask for "the same file with flat snow tops, steep faceted faces
  and stepped terraces as in the reference".
- If a layer comes back with sky, stars, glow, sea or haze in it, regenerate it; those can't be removed
  cleanly.
