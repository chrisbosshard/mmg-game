# Obstacle artwork prompts (SVG output)

One prompt per scene. For each, attach the scene reference and the picture of the current obstacles, paste the prompt, and name the result `art/<scene>/obstacles.svg`.

---

## Zurich Lakeside — `art/zurich/obstacles.svg`

Attach `art/reference/01-zurich-lakeside-blue-hour.jpg` and `art/reference/current-zurich-obstacles.png`.

```
I am attaching two images. Image 1 is the style and colour reference for the scene (a lakeside old town at blue hour in winter). Image 2 shows obstacles as a snowboarding game currently draws them with simple shapes. I need ONE SVG file with better-drawn versions of these obstacles, as 3 separate objects.

OUTPUT FORMAT (mandatory)
- A real vector SVG file (.svg), not a PNG, JPG or WebP, and not a screenshot of a vector drawing.
- The file starts with exactly this root element: <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1672 600">
- Allowed elements: <g>, <path>, <polygon>, <rect>, <circle>, <ellipse>, each with a solid fill colour as a hex value.
- Not allowed: <image> or any embedded or linked bitmap, base64 data, gradients, patterns, filters, blur, glow effects, masks, opacity below 1, strokes of any kind, text, fonts, scripts, CSS style sheets, external references.
- Thin things such as ropes, bars, twigs and cracks are drawn as narrow filled shapes, not as strokes.
- No background shape: everything outside the objects stays empty and transparent.
- If you draw or generate a raster image first, trace it into vector paths yourself and deliver only the SVG.
- Coordinates: x runs from 0 (left) to 1672 (right), y from 0 (top) to 600 (bottom). y = 600 is the snow line that objects stand on; where an object stands on it, it is cut off straight along it, with no snow mound or ground under it.
- Scale: a snowboarder in this game is about 140 units tall.

THE 3 OBJECTS (each in its own group, exactly at the positions given, with empty space between them)
- <g id="girder">: x = 60 to 540. A low iron footbridge girder as on an old lakeside promenade: a riveted lattice truss about 60 tall with a thin cap of snow on top and a red-and-white striped warning board on its face. THE UNDERSIDE: the lowest edge of the overhanging part is a straight, level line at exactly y = 400, from x = 100 to x = 380. At its right end the girder rests on one cast-iron column with a simple capital and a square base. THE GAP: the whole area under the overhanging part, from x = 100 to x = 380 and from y = 400 down to y = 600, is completely empty and transparent (a snowboarder rides through there). The support stands on y = 600 and is entirely to the right of x = 380.
- <g id="snowball">: centred on x = 1080, y = 470. A big, rough ball of old, packed snow with a few flat facets and small clumps. Its main colour is a mid-tone slate-lilac, clearly darker than the fresh snow of the slope, with deeper shadow facets; pale snow-white appears only as a few small highlight facets. Its outline is an exact circle of diameter 136 (radius 68). It will be shown rolling, so it must look right at any rotation: no flat bottom, no shadow, no "up" side, details spread evenly all the way round. Nothing else in this group.
- <g id="snow-heap">: x = 1300 to 1600, standing on y = 600, reaching up to about y = 540. A low mound of snow. It has a shallow dip in the middle of its top, where the ball rests before it starts to roll.

COLOUR
- Flat colours only, at most 9 distinct hex colours in the file, taken from image 1: muted violet-blue, slate blue, deep indigo, dusty lilac, pale lilac-white snow, plus a muted red only for the warning board.
- These are dangerous obstacles in the foreground: draw them darker and more saturated than the scenery of image 1, so they stand out clearly against it.
- Snow lies as thin pale caps on top surfaces only.

STYLE
Flat side-on view with no perspective tilt, as in image 2. Same flat, faceted, calm style as image 1: broad shapes, hard edges, no texture, no outlines. Each object must be recognisable at a glance even when drawn small. No sky, no ground, no snow slope, no people, no shadows on the ground.
```

---

## High Alps — `art/alps/obstacles.svg`

Attach `art/reference/02-high-alps-above-the-clouds.jpg` and `art/reference/current-alps-obstacles.png`.

```
I am attaching two images. Image 1 is the style and colour reference for the scene (high mountains above the clouds on a clear winter morning). Image 2 shows obstacles as a snowboarding game currently draws them with simple shapes. I need ONE SVG file with better-drawn versions of these obstacles, as 3 separate objects.

OUTPUT FORMAT (mandatory)
- A real vector SVG file (.svg), not a PNG, JPG or WebP, and not a screenshot of a vector drawing.
- The file starts with exactly this root element: <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1672 600">
- Allowed elements: <g>, <path>, <polygon>, <rect>, <circle>, <ellipse>, each with a solid fill colour as a hex value.
- Not allowed: <image> or any embedded or linked bitmap, base64 data, gradients, patterns, filters, blur, glow effects, masks, opacity below 1, strokes of any kind, text, fonts, scripts, CSS style sheets, external references.
- Thin things such as ropes, bars, twigs and cracks are drawn as narrow filled shapes, not as strokes.
- No background shape: everything outside the objects stays empty and transparent.
- If you draw or generate a raster image first, trace it into vector paths yourself and deliver only the SVG.
- Coordinates: x runs from 0 (left) to 1672 (right), y from 0 (top) to 600 (bottom). y = 600 is the snow line that objects stand on; where an object stands on it, it is cut off straight along it, with no snow mound or ground under it.
- Scale: a snowboarder in this game is about 140 units tall.

THE 3 OBJECTS (each in its own group, exactly at the positions given, with empty space between them)
- <g id="lift-rope">: x = 40 to 840. The rope of a small drag lift across the slope. The posts are steel tube poles, each with a small sheave wheel and a snow cap at the top. Three short T-shaped hangers hang from the rope, evenly spaced, in muted orange-red. Two posts, each about 36 wide, standing on y = 600: the left one centred on x = 80, the right one centred on x = 800, both reaching up to y = 270. The rope is fixed to both posts at y = 290 and hangs in one smooth curve whose lowest point is at y = 370, half-way between the posts. Nothing hangs lower than y = 400 anywhere. Between the posts, everything from y = 400 down to y = 600 is empty and transparent (a snowboarder rides through there).
- <g id="snowball">: centred on x = 1080, y = 470. A big, rough ball of old, packed snow with a few flat facets and small clumps. Its main colour is a mid-tone slate-lilac, clearly darker than the fresh snow of the slope, with deeper shadow facets; pale snow-white appears only as a few small highlight facets. Its outline is an exact circle of diameter 136 (radius 68). It will be shown rolling, so it must look right at any rotation: no flat bottom, no shadow, no "up" side, details spread evenly all the way round. Nothing else in this group.
- <g id="snow-heap">: x = 1300 to 1600, standing on y = 600, reaching up to about y = 540. A low mound of snow. It has a shallow dip in the middle of its top, where the ball rests before it starts to roll.

COLOUR
- Flat colours only, at most 9 distinct hex colours in the file, taken from image 1: pale sky blue, blue-grey, slate blue, cream sunlit snow, pale blue shadow snow, plus a muted orange-red for small painted metal parts.
- These are dangerous obstacles in the foreground: draw them darker and more saturated than the scenery of image 1, so they stand out clearly against it.
- Snow lies as thin pale caps on top surfaces only.

STYLE
Flat side-on view with no perspective tilt, as in image 2. Same flat, faceted, calm style as image 1: broad shapes, hard edges, no texture, no outlines. Each object must be recognisable at a glance even when drawn small. No sky, no ground, no snow slope, no people, no shadows on the ground.
```

---

## Crystal Caverns — `art/caverns/obstacles.svg`

Attach `art/reference/03-crystal-caverns.jpg` and `art/reference/current-caverns-obstacles.png`.

```
I am attaching two images. Image 1 is the style and colour reference for the scene (a cave of blue ice and crystals). Image 2 shows obstacles as a snowboarding game currently draws them with simple shapes. I need ONE SVG file with better-drawn versions of these obstacles, as 3 separate objects.

OUTPUT FORMAT (mandatory)
- A real vector SVG file (.svg), not a PNG, JPG or WebP, and not a screenshot of a vector drawing.
- The file starts with exactly this root element: <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1672 600">
- Allowed elements: <g>, <path>, <polygon>, <rect>, <circle>, <ellipse>, each with a solid fill colour as a hex value.
- Not allowed: <image> or any embedded or linked bitmap, base64 data, gradients, patterns, filters, blur, glow effects, masks, opacity below 1, strokes of any kind, text, fonts, scripts, CSS style sheets, external references.
- Thin things such as ropes, bars, twigs and cracks are drawn as narrow filled shapes, not as strokes.
- No background shape: everything outside the objects stays empty and transparent.
- If you draw or generate a raster image first, trace it into vector paths yourself and deliver only the SVG.
- Coordinates: x runs from 0 (left) to 1672 (right), y from 0 (top) to 600 (bottom). y = 600 is the snow line that objects stand on; where an object stands on it, it is cut off straight along it, with no snow mound or ground under it.
- Scale: a snowboarder in this game is about 140 units tall.

THE 3 OBJECTS (each in its own group, exactly at the positions given, with empty space between them)
- <g id="icicles">: x = 80 to 300. A massive cluster of ice hanging from the cave roof: one thick column of ice, 180 wide, that starts at the top edge of the file (cut off straight at y = 0) and splits near its lower end into five or six long, sharp icicle points. The longest points end at exactly y = 400. Nothing is drawn below y = 400 (a snowboarder rides through under it). No support, no floor.
- <g id="ice-ball">: centred on x = 1080, y = 470. A ball of clear blue ice cut in broad flat facets like a gem, with twelve corners that all lie exactly on the circle. Its outline is an exact circle of diameter 132 (radius 66). It will be shown rolling, so it must look right at any rotation: no flat bottom, no shadow, no "up" side, details spread evenly all the way round. Nothing else in this group.
- <g id="ice-heap">: x = 1300 to 1600, standing on y = 600, reaching up to about y = 540. A low heap of broken ice chunks. It has a shallow dip in the middle of its top, where the ball rests before it starts to roll.

COLOUR
- Flat colours only, at most 9 distinct hex colours in the file, taken from image 1: deep navy, dark teal, clear cyan, pale aqua, near-white ice.
- These are dangerous obstacles in the foreground: draw them darker and more saturated than the scenery of image 1, so they stand out clearly against it.
- Snow lies as thin pale caps on top surfaces only.

STYLE
Flat side-on view with no perspective tilt, as in image 2. Same flat, faceted, calm style as image 1: broad shapes, hard edges, no texture, no outlines. Each object must be recognisable at a glance even when drawn small. No sky, no ground, no snow slope, no people, no shadows on the ground.
```

---

## Oslo Harbour — `art/oslo/obstacles.svg`

Attach `art/reference/04-oslo-frozen-harbour.jpg` and `art/reference/current-oslo-obstacles.png`.

```
I am attaching two images. Image 1 is the style and colour reference for the scene (a frozen northern harbour on a pale winter day). Image 2 shows obstacles as a snowboarding game currently draws them with simple shapes. I need ONE SVG file with better-drawn versions of these obstacles, as 3 separate objects.

OUTPUT FORMAT (mandatory)
- A real vector SVG file (.svg), not a PNG, JPG or WebP, and not a screenshot of a vector drawing.
- The file starts with exactly this root element: <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1672 600">
- Allowed elements: <g>, <path>, <polygon>, <rect>, <circle>, <ellipse>, each with a solid fill colour as a hex value.
- Not allowed: <image> or any embedded or linked bitmap, base64 data, gradients, patterns, filters, blur, glow effects, masks, opacity below 1, strokes of any kind, text, fonts, scripts, CSS style sheets, external references.
- Thin things such as ropes, bars, twigs and cracks are drawn as narrow filled shapes, not as strokes.
- No background shape: everything outside the objects stays empty and transparent.
- If you draw or generate a raster image first, trace it into vector paths yourself and deliver only the SVG.
- Coordinates: x runs from 0 (left) to 1672 (right), y from 0 (top) to 600 (bottom). y = 600 is the snow line that objects stand on; where an object stands on it, it is cut off straight along it, with no snow mound or ground under it.
- Scale: a snowboarder in this game is about 140 units tall.

THE 3 OBJECTS (each in its own group, exactly at the positions given, with empty space between them)
- <g id="mooring-line">: x = 40 to 880. A heavy mooring line strung across the quay. The posts are weathered timber piles with an iron band and a snow cap. About ten small triangular pennants hang from the rope in muted red, mustard and teal. Two posts, each about 36 wide, standing on y = 600: the left one centred on x = 80, the right one centred on x = 840, both reaching up to y = 270. The rope is fixed to both posts at y = 290 and hangs in one smooth curve whose lowest point is at y = 370, half-way between the posts. Nothing hangs lower than y = 400 anywhere. Between the posts, everything from y = 400 down to y = 600 is empty and transparent (a snowboarder rides through there).
- <g id="barrel">: centred on x = 1080, y = 470. A wooden barrel seen exactly from its round end: lid planks, an outer iron hoop ring, a few rivets spaced evenly round the hoop. Its outline is an exact circle of diameter 124 (radius 62). It will be shown rolling, so it must look right at any rotation: no flat bottom, no shadow, no "up" side, details spread evenly all the way round. Nothing else in this group.
- <g id="cradle">: x = 1300 to 1600, standing on y = 600, reaching up to about y = 540. Two timber wedges on a short plank, a cradle for the barrel, with a little snow. It has a shallow dip in the middle of its top, where the ball rests before it starts to roll.

COLOUR
- Flat colours only, at most 9 distinct hex colours in the file, taken from image 1: grey-teal, slate blue-grey, dark slate, pale grey-white snow, weathered timber brown, plus muted red, mustard and teal only for small pennants or paint.
- These are dangerous obstacles in the foreground: draw them darker and more saturated than the scenery of image 1, so they stand out clearly against it.
- Snow lies as thin pale caps on top surfaces only.

STYLE
Flat side-on view with no perspective tilt, as in image 2. Same flat, faceted, calm style as image 1: broad shapes, hard edges, no texture, no outlines. Each object must be recognisable at a glance even when drawn small. No sky, no ground, no snow slope, no people, no shadows on the ground.
```

---

## Aurora Tundra — `art/tundra/obstacles.svg`

Attach `art/reference/05-aurora-tundra.jpg` and `art/reference/current-tundra-obstacles.png`.

```
I am attaching two images. Image 1 is the style and colour reference for the scene (an arctic night with an aurora). Image 2 shows obstacles as a snowboarding game currently draws them with simple shapes. I need ONE SVG file with better-drawn versions of these obstacles, as 3 separate objects.

OUTPUT FORMAT (mandatory)
- A real vector SVG file (.svg), not a PNG, JPG or WebP, and not a screenshot of a vector drawing.
- The file starts with exactly this root element: <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1672 600">
- Allowed elements: <g>, <path>, <polygon>, <rect>, <circle>, <ellipse>, each with a solid fill colour as a hex value.
- Not allowed: <image> or any embedded or linked bitmap, base64 data, gradients, patterns, filters, blur, glow effects, masks, opacity below 1, strokes of any kind, text, fonts, scripts, CSS style sheets, external references.
- Thin things such as ropes, bars, twigs and cracks are drawn as narrow filled shapes, not as strokes.
- No background shape: everything outside the objects stays empty and transparent.
- If you draw or generate a raster image first, trace it into vector paths yourself and deliver only the SVG.
- Coordinates: x runs from 0 (left) to 1672 (right), y from 0 (top) to 600 (bottom). y = 600 is the snow line that objects stand on; where an object stands on it, it is cut off straight along it, with no snow mound or ground under it.
- Scale: a snowboarder in this game is about 140 units tall.

THE 3 OBJECTS (each in its own group, exactly at the positions given, with empty space between them)
- <g id="ice-arch">: x = 60 to 520. A natural arch of old sea ice: a thick, flat slab of ice, about 70 tall, with snow on top and a row of short icicles under it (their tips end at exactly y = 400). THE UNDERSIDE: the lowest edge of the overhanging part is a straight, level line at exactly y = 400, from x = 100 to x = 360. At its right end the slab rests on a stout pillar of stacked ice blocks. THE GAP: the whole area under the overhanging part, from x = 100 to x = 360 and from y = 400 down to y = 600, is completely empty and transparent (a snowboarder rides through there). The support stands on y = 600 and is entirely to the right of x = 360.
- <g id="snowball">: centred on x = 1080, y = 470. A big, rough ball of old, packed snow with a few flat facets and small clumps. Its main colour is a mid-tone slate-lilac, clearly darker than the fresh snow of the slope, with deeper shadow facets; pale snow-white appears only as a few small highlight facets. Its outline is an exact circle of diameter 136 (radius 68). It will be shown rolling, so it must look right at any rotation: no flat bottom, no shadow, no "up" side, details spread evenly all the way round. Nothing else in this group.
- <g id="snow-heap">: x = 1300 to 1600, standing on y = 600, reaching up to about y = 540. A low mound of snow. It has a shallow dip in the middle of its top, where the ball rests before it starts to roll.

COLOUR
- Flat colours only, at most 9 distinct hex colours in the file, taken from image 1: deep indigo, slate violet, muted violet, lavender, pale lilac snow, near-white lilac (no green: the aurora tints nothing).
- These are dangerous obstacles in the foreground: draw them darker and more saturated than the scenery of image 1, so they stand out clearly against it.
- Snow lies as thin pale caps on top surfaces only.

STYLE
Flat side-on view with no perspective tilt, as in image 2. Same flat, faceted, calm style as image 1: broad shapes, hard edges, no texture, no outlines. Each object must be recognisable at a glance even when drawn small. No sky, no ground, no snow slope, no people, no shadows on the ground.
```

---

## Silver Birch Forest — `art/birch/obstacles.svg`

Attach `art/reference/06-silver-birch-forest.jpg` and `art/reference/current-birch-obstacles.png`.

```
I am attaching two images. Image 1 is the style and colour reference for the scene (a misty silver birch forest in snow). Image 2 shows obstacles as a snowboarding game currently draws them with simple shapes. I need ONE SVG file with better-drawn versions of these obstacles, as 3 separate objects.

OUTPUT FORMAT (mandatory)
- A real vector SVG file (.svg), not a PNG, JPG or WebP, and not a screenshot of a vector drawing.
- The file starts with exactly this root element: <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1672 600">
- Allowed elements: <g>, <path>, <polygon>, <rect>, <circle>, <ellipse>, each with a solid fill colour as a hex value.
- Not allowed: <image> or any embedded or linked bitmap, base64 data, gradients, patterns, filters, blur, glow effects, masks, opacity below 1, strokes of any kind, text, fonts, scripts, CSS style sheets, external references.
- Thin things such as ropes, bars, twigs and cracks are drawn as narrow filled shapes, not as strokes.
- No background shape: everything outside the objects stays empty and transparent.
- If you draw or generate a raster image first, trace it into vector paths yourself and deliver only the SVG.
- Coordinates: x runs from 0 (left) to 1672 (right), y from 0 (top) to 600 (bottom). y = 600 is the snow line that objects stand on; where an object stands on it, it is cut off straight along it, with no snow mound or ground under it.
- Scale: a snowboarder in this game is about 140 units tall.

THE 3 OBJECTS (each in its own group, exactly at the positions given, with empty space between them)
- <g id="low-branch">: x = 60 to 620. A silver birch with one long, heavy, bare limb reaching out to the left over the track, about 40 thick, with snow lying along its top and a few small twigs pointing upward only. THE UNDERSIDE: the lowest edge of the overhanging part is a straight, level line at exactly y = 400, from x = 100 to x = 460. The trunk at the right is white birch bark with dark horizontal marks, about 90 wide; it stands on y = 600 and runs up to the top edge of the file, where it is cut off straight at y = 0. THE GAP: the whole area under the overhanging part, from x = 100 to x = 460 and from y = 400 down to y = 600, is completely empty and transparent (a snowboarder rides through there). The support stands on y = 600 and is entirely to the right of x = 460.
- <g id="log">: centred on x = 1080, y = 470. The cut end of a birch log seen exactly end-on: pale wood with growth rings, a ring of white bark with dark flecks spaced evenly all round, one small crack from the centre. Its outline is an exact circle of diameter 120 (radius 60). It will be shown rolling, so it must look right at any rotation: no flat bottom, no shadow, no "up" side, details spread evenly all the way round. Nothing else in this group.
- <g id="log-pile">: x = 1300 to 1600, standing on y = 600, reaching up to about y = 540. Three short birch logs lying in a low pile, seen end-on, with snow on top. It has a shallow dip in the middle of its top, where the ball rests before it starts to roll.

COLOUR
- Flat colours only, at most 9 distinct hex colours in the file, taken from image 1: off-white, warm pale grey, sage grey-green, warm grey-brown, charcoal for bark marks.
- These are dangerous obstacles in the foreground: draw them darker and more saturated than the scenery of image 1, so they stand out clearly against it.
- Snow lies as thin pale caps on top surfaces only.

STYLE
Flat side-on view with no perspective tilt, as in image 2. Same flat, faceted, calm style as image 1: broad shapes, hard edges, no texture, no outlines. Each object must be recognisable at a glance even when drawn small. No sky, no ground, no snow slope, no people, no shadows on the ground.
```

---

## Vienna Gardens — `art/vienna/obstacles.svg`

Attach `art/reference/07-vienna-imperial-winter-morning.jpg` and `art/reference/current-vienna-obstacles.png`.

```
I am attaching two images. Image 1 is the style and colour reference for the scene (a baroque palace garden on a winter morning). Image 2 shows obstacles as a snowboarding game currently draws them with simple shapes. I need ONE SVG file with better-drawn versions of these obstacles, as 3 separate objects.

OUTPUT FORMAT (mandatory)
- A real vector SVG file (.svg), not a PNG, JPG or WebP, and not a screenshot of a vector drawing.
- The file starts with exactly this root element: <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1672 600">
- Allowed elements: <g>, <path>, <polygon>, <rect>, <circle>, <ellipse>, each with a solid fill colour as a hex value.
- Not allowed: <image> or any embedded or linked bitmap, base64 data, gradients, patterns, filters, blur, glow effects, masks, opacity below 1, strokes of any kind, text, fonts, scripts, CSS style sheets, external references.
- Thin things such as ropes, bars, twigs and cracks are drawn as narrow filled shapes, not as strokes.
- No background shape: everything outside the objects stays empty and transparent.
- If you draw or generate a raster image first, trace it into vector paths yourself and deliver only the SVG.
- Coordinates: x runs from 0 (left) to 1672 (right), y from 0 (top) to 600 (bottom). y = 600 is the snow line that objects stand on; where an object stands on it, it is cut off straight along it, with no snow mound or ground under it.
- Scale: a snowboarder in this game is about 140 units tall.

THE 3 OBJECTS (each in its own group, exactly at the positions given, with empty space between them)
- <g id="pergola">: x = 60 to 580. A garden pergola: a timber beam about 44 tall with a row of shaped rafter ends on top, a bare winter vine twisting along it and a thin line of snow. THE UNDERSIDE: the lowest edge of the overhanging part is a straight, level line at exactly y = 400, from x = 100 to x = 420. At its right end the beam rests on a stone column with a capital and a square plinth. THE GAP: the whole area under the overhanging part, from x = 100 to x = 420 and from y = 400 down to y = 600, is completely empty and transparent (a snowboarder rides through there). The support stands on y = 600 and is entirely to the right of x = 420.
- <g id="basin">: x = 1000 to 1160, standing on y = 600, reaching up to y = 560. A low, round stone fountain basin seen from the side, with a moulded rim, a thin line of snow on the rim and a pale band of ice-blue water just visible inside.
- <g id="jet">: x = 1340 to 1420, standing on y = 600, reaching up to y = 430. A vertical jet of fountain water: a column that is 40 wide at its foot and widens gently to 80 at its top, where it ends in a splash crown of five or six round droplets. Pale ice-blue in two close tones with a near-white core. This is the dangerous state of the fountain.

COLOUR
- Flat colours only, at most 9 distinct hex colours in the file, taken from image 1: pale blush pink, dusty rose, mauve, plum, deep plum, pale pink-white snow, warm cream, plus a muted grey-green only for plants.
- These are dangerous obstacles in the foreground: draw them darker and more saturated than the scenery of image 1, so they stand out clearly against it.
- Snow lies as thin pale caps on top surfaces only.

STYLE
Flat side-on view with no perspective tilt, as in image 2. Same flat, faceted, calm style as image 1: broad shapes, hard edges, no texture, no outlines. Each object must be recognisable at a glance even when drawn small. No sky, no ground, no snow slope, no people, no shadows on the ground.
```

---

## Red Rock Gorge — `art/gorge/obstacles.svg`

Attach `art/reference/08-red-rock-gorge.jpg` and `art/reference/current-gorge-obstacles.png`.

```
I am attaching two images. Image 1 is the style and colour reference for the scene (a red rock canyon in winter). Image 2 shows obstacles as a snowboarding game currently draws them with simple shapes. I need ONE SVG file with better-drawn versions of these obstacles, as 3 separate objects.

OUTPUT FORMAT (mandatory)
- A real vector SVG file (.svg), not a PNG, JPG or WebP, and not a screenshot of a vector drawing.
- The file starts with exactly this root element: <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1672 600">
- Allowed elements: <g>, <path>, <polygon>, <rect>, <circle>, <ellipse>, each with a solid fill colour as a hex value.
- Not allowed: <image> or any embedded or linked bitmap, base64 data, gradients, patterns, filters, blur, glow effects, masks, opacity below 1, strokes of any kind, text, fonts, scripts, CSS style sheets, external references.
- Thin things such as ropes, bars, twigs and cracks are drawn as narrow filled shapes, not as strokes.
- No background shape: everything outside the objects stays empty and transparent.
- If you draw or generate a raster image first, trace it into vector paths yourself and deliver only the SVG.
- Coordinates: x runs from 0 (left) to 1672 (right), y from 0 (top) to 600 (bottom). y = 600 is the snow line that objects stand on; where an object stands on it, it is cut off straight along it, with no snow mound or ground under it.
- Scale: a snowboarder in this game is about 140 units tall.

THE 3 OBJECTS (each in its own group, exactly at the positions given, with empty space between them)
- <g id="overhang">: x = 60 to 560. A sandstone hoodoo with a wide, flat cap rock jutting far out to the left, about 80 thick, with a thin snow cap on top and a darker shadow facet on its underside. THE UNDERSIDE: the lowest edge of the overhanging part is a straight, level line at exactly y = 400, from x = 100 to x = 400. At the right the cap rock sits on a narrowing rock stem that widens again towards its foot. THE GAP: the whole area under the overhanging part, from x = 100 to x = 400 and from y = 400 down to y = 600, is completely empty and transparent (a snowboarder rides through there). The support stands on y = 600 and is entirely to the right of x = 400.
- <g id="boulder">: centred on x = 1080, y = 470. A sandstone boulder cut in broad flat facets, with twelve corners that all lie exactly on the circle, one small snow patch. Its outline is an exact circle of diameter 144 (radius 72). It will be shown rolling, so it must look right at any rotation: no flat bottom, no shadow, no "up" side, details spread evenly all the way round. Nothing else in this group.
- <g id="scree">: x = 1300 to 1600, standing on y = 600, reaching up to about y = 540. A low heap of angular scree stones. It has a shallow dip in the middle of its top, where the ball rests before it starts to roll.

COLOUR
- Flat colours only, at most 9 distinct hex colours in the file, taken from image 1: pale peach, salmon pink, terracotta orange, rust red, red-brown, deep maroon, pale pink-white snow.
- These are dangerous obstacles in the foreground: draw them darker and more saturated than the scenery of image 1, so they stand out clearly against it.
- Snow lies as thin pale caps on top surfaces only.

STYLE
Flat side-on view with no perspective tilt, as in image 2. Same flat, faceted, calm style as image 1: broad shapes, hard edges, no texture, no outlines. Each object must be recognisable at a glance even when drawn small. No sky, no ground, no snow slope, no people, no shadows on the ground.
```

---

## Barcelona — `art/barcelona/obstacles.svg`

Attach `art/reference/09-barcelona-mediterranean-snowfall.jpg` and `art/reference/current-barcelona-obstacles.png`.

```
I am attaching two images. Image 1 is the style and colour reference for the scene (a Mediterranean city under snow at sunset). Image 2 shows obstacles as a snowboarding game currently draws them with simple shapes. I need ONE SVG file with better-drawn versions of these obstacles, as 3 separate objects.

OUTPUT FORMAT (mandatory)
- A real vector SVG file (.svg), not a PNG, JPG or WebP, and not a screenshot of a vector drawing.
- The file starts with exactly this root element: <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1672 600">
- Allowed elements: <g>, <path>, <polygon>, <rect>, <circle>, <ellipse>, each with a solid fill colour as a hex value.
- Not allowed: <image> or any embedded or linked bitmap, base64 data, gradients, patterns, filters, blur, glow effects, masks, opacity below 1, strokes of any kind, text, fonts, scripts, CSS style sheets, external references.
- Thin things such as ropes, bars, twigs and cracks are drawn as narrow filled shapes, not as strokes.
- No background shape: everything outside the objects stays empty and transparent.
- If you draw or generate a raster image first, trace it into vector paths yourself and deliver only the SVG.
- Coordinates: x runs from 0 (left) to 1672 (right), y from 0 (top) to 600 (bottom). y = 600 is the snow line that objects stand on; where an object stands on it, it is cut off straight along it, with no snow mound or ground under it.
- Scale: a snowboarder in this game is about 140 units tall.

THE 3 OBJECTS (each in its own group, exactly at the positions given, with empty space between them)
- <g id="balcony">: x = 60 to 580. An iron balcony jutting out to the left from the corner of a house: a slab about 60 thick whose edge is covered in small mosaic tiles (muted teal, coral, mustard, cream), a wrought-iron railing with curls above it, two potted plants with snow. THE UNDERSIDE: the lowest edge of the overhanging part is a straight, level line at exactly y = 400, from x = 100 to x = 420. At the right is the corner of the house: a plain coral-pink wall strip about 110 wide with one shuttered window, standing on y = 600 and running up to the top edge of the file, where it is cut off straight at y = 0. THE GAP: the whole area under the overhanging part, from x = 100 to x = 420 and from y = 400 down to y = 600, is completely empty and transparent (a snowboarder rides through there). The support stands on y = 600 and is entirely to the right of x = 420.
- <g id="gate-post">: x = 1000 to 1050, standing on y = 600, reaching up to y = 370. One square stone gate post with a moulded cap and a snow cap.
- <g id="gate-leaf">: x = 1240 to 1370, standing on y = 600, reaching up to y = 448. One leaf of a wrought-iron garden gate seen exactly from the front: a rectangular frame 130 wide and 152 tall with vertical bars, two horizontal rails and a few iron curls, with empty space between the bars.

COLOUR
- Flat colours only, at most 9 distinct hex colours in the file, taken from image 1: warm peach, coral pink, salmon, dusty rose, cream, muted teal, mustard yellow, deep aubergine, pale pink-white snow.
- These are dangerous obstacles in the foreground: draw them darker and more saturated than the scenery of image 1, so they stand out clearly against it.
- Snow lies as thin pale caps on top surfaces only.

STYLE
Flat side-on view with no perspective tilt, as in image 2. Same flat, faceted, calm style as image 1: broad shapes, hard edges, no texture, no outlines. Each object must be recognisable at a glance even when drawn small. No sky, no ground, no snow slope, no people, no shadows on the ground.
```

---

## Volcanic Coast — `art/volcanic/obstacles.svg`

Attach `art/reference/10-volcanic-coast.jpg` and `art/reference/current-volcanic-obstacles.png`.

```
I am attaching two images. Image 1 is the style and colour reference for the scene (a volcanic coast at dusk). Image 2 shows obstacles as a snowboarding game currently draws them with simple shapes. I need ONE SVG file with better-drawn versions of these obstacles, as 4 separate objects.

OUTPUT FORMAT (mandatory)
- A real vector SVG file (.svg), not a PNG, JPG or WebP, and not a screenshot of a vector drawing.
- The file starts with exactly this root element: <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1672 600">
- Allowed elements: <g>, <path>, <polygon>, <rect>, <circle>, <ellipse>, each with a solid fill colour as a hex value.
- Not allowed: <image> or any embedded or linked bitmap, base64 data, gradients, patterns, filters, blur, glow effects, masks, opacity below 1, strokes of any kind, text, fonts, scripts, CSS style sheets, external references.
- Thin things such as ropes, bars, twigs and cracks are drawn as narrow filled shapes, not as strokes.
- No background shape: everything outside the objects stays empty and transparent.
- If you draw or generate a raster image first, trace it into vector paths yourself and deliver only the SVG.
- Coordinates: x runs from 0 (left) to 1672 (right), y from 0 (top) to 600 (bottom). y = 600 is the snow line that objects stand on; where an object stands on it, it is cut off straight along it, with no snow mound or ground under it.
- Scale: a snowboarder in this game is about 140 units tall.

THE 4 OBJECTS (each in its own group, exactly at the positions given, with empty space between them)
- <g id="crack">: x = 100 to 240, standing on y = 600, reaching up to y = 584. A jagged crack in dark basalt seen from the side: a low, flat, broken ridge of rock with a thin ember-orange glowing line along the crack.
- <g id="spurt">: x = 420 to 500, standing on y = 600, reaching up to y = 430. A spurt of lava: a vertical column that is 40 wide at its foot and widens gently to 80 at its top, where it ends in a crown of five or six flying drops. Ember orange with a hot yellow core. This is the dangerous state of the crack.
- <g id="lava-bomb">: centred on x = 1080, y = 470. A ball of dark basalt cut in broad flat facets, with twelve corners that all lie exactly on the circle, and ember-orange glowing cracks that run from the centre outwards, spread evenly all round. Its outline is an exact circle of diameter 128 (radius 64). It will be shown rolling, so it must look right at any rotation: no flat bottom, no shadow, no "up" side, details spread evenly all the way round. Nothing else in this group.
- <g id="rock-heap">: x = 1300 to 1600, standing on y = 600, reaching up to about y = 540. A low heap of dark angular rocks. It has a shallow dip in the middle of its top, where the ball rests before it starts to roll.

COLOUR
- Flat colours only, at most 9 distinct hex colours in the file, taken from image 1: near-black plum, deep aubergine, dark basalt purple, muted mauve, dusky pink snow, plus ember orange and a hot yellow only for lava.
- These are dangerous obstacles in the foreground: draw them darker and more saturated than the scenery of image 1, so they stand out clearly against it.
- Snow lies as thin pale caps on top surfaces only.

STYLE
Flat side-on view with no perspective tilt, as in image 2. Same flat, faceted, calm style as image 1: broad shapes, hard edges, no texture, no outlines. Each object must be recognisable at a glance even when drawn small. No sky, no ground, no snow slope, no people, no shadows on the ground.
```
