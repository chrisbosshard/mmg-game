# High Alps above the clouds — one prompt for all layers, SVG output

Attach the High Alps reference image (`02-high-alps-above-the-clouds`) and paste the whole block below.

The game draws the sky, the sun and its glow, the snow slope, the gorges, the rails, the hearts and the haze
between layers itself, so no images are needed for those.

```
Use the attached image as the exact reference. I need 9 separate SVG files, each showing ONE isolated scenery layer of this scene for a side-scrolling game. Create them one after another as separate files, never combined into one picture. If you can only produce one file per reply, produce file 1 now and continue with the next one each time I write "next".

OUTPUT FORMAT (applies to every file; this is mandatory)
- The result must be a real vector SVG file (.svg), not a PNG, JPG or WebP, and not a screenshot of a vector drawing.
- Every file starts with exactly this root element: <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1672 600">
- Allowed elements: <g>, <path>, <polygon>, <rect>, <circle>, <ellipse>, each with a solid fill colour as a hex value.
- Not allowed: <image> or any embedded or linked bitmap, base64 data, gradients, patterns, filters, blur, masks, opacity below 1, strokes used as shading, text, fonts, scripts, CSS style sheets, external references.
- No background shape: everything outside the drawn element stays empty and transparent.
- If you draw or generate a raster image first, trace it into vector paths yourself and deliver only the SVG. Never wrap a raster image inside an SVG file.
- Coordinates: x runs from 0 (left edge) to 1672 (right edge). y = 600 is the bottom edge, which is the base line every element stands on. "Height 300" means the element reaches up to y = 300.

FIDELITY (applies to every file)
Copy the described part of the reference faithfully: same outlines, same proportions, same facet structure, same level of detail. Do not redesign, simplify, add or remove anything. Keep every ridge line, snow facet, rock edge and treetop that is in the reference. A vector version must not be plainer than the reference: each mountain is built from many separate facet shapes (sunlit face, shadow face, snow edge, rock band), not from one outline with one fill. As a guide, files 1 to 4 need at least 60 separate shapes each, files 5 to 7 at least 40.

COLOUR (applies to every file)
- Flat colours only, at most 8 distinct hex colours per file, taken from the reference palette.
- The sun is on the right. Faces that look towards the right are warm cream-white, faces that look towards the left are cool pale blue, the lower body of the mountains is periwinkle blue-grey.
- Where the reference has soft highlights or shading, draw them as separate flat-coloured facets with hard edges.

CONTENT (applies to every file)
- Draw only the element described for that file. No sky, no sun, no sun glow, no haze, no snow slope, no snowboarder, no glowing lights trail, no frame.
- Flat side-on view with no perspective tilt.
- The element stands on the bottom edge (y = 600) and is cut off straight along it.

SEAMLESS STRIPS (applies to files 1 to 7)
These strips repeat side by side in the game, so each must tile without a visible seam:
- The element runs across the full width from x = 0 to x = 1672. No empty margin at the sides.
- Its top outline starts at x = 0 and ends at x = 1672 at exactly the same y value, given for each file below.
- Every colour band that touches the left edge touches the right edge with the same colour between the same y values, so two copies placed next to each other join perfectly.
- No peak, tree or cloud bump is cut by the left or right edge: the outline is in a smooth, low saddle where it meets the edges.

THE 9 FILES

File 1, "far-a.svg": the distant chain of high snow-covered peaks exactly as at the top of the reference. One dominant, broad pyramid-shaped summit right of centre with long sunlit ridges running down from it, lower summits on both sides. Four tones: warm cream-white sunlit faces, white snow, cool pale blue shadow faces, soft periwinkle body below. Highest summit at y = 240. Seamless: the outline is at y = 480 at x = 0 and at x = 1672.

File 2, "far-b.svg": a different section of the same distant range, same style and the same four tones as file 1. No single dominant peak: four or five summits of similar, lower height with long gentle ridges between them. Highest summit at y = 310. Seamless: the outline is at y = 480 at x = 0 and at x = 1672, exactly as in file 1, with the same colours at the edges, so that files 1 and 2 can be placed next to each other.

File 3, "ridge-a.svg": the nearer mountain ridges that rise out of the cloud sea in the middle of the reference. Three overlapping angular ridges, each with a sunlit cream-white snow face on the right and a darker blue-grey shadow flank on the left, darker and more saturated than the distant range. Highest point at y = 330. Seamless: the outline is at y = 530 at x = 0 and at x = 1672.

File 4, "ridge-b.svg": a second, different set of nearer ridges in the same style and tones as file 3: two wide, low ridges and one sharper one, in a different order. Highest point at y = 360. Seamless: the outline is at y = 530 at x = 0 and at x = 1672, exactly as in file 3, with the same colours at the edges.

File 5, "clouds-far.svg": the wide sea of clouds that lies between the distant range and the nearer ridges in the reference. A long, low, horizontal bank of rounded cloud tops. Three tones only: white tops, warm cream on the parts facing right, pale blue undersides and base. Soft, wide, shallow bumps as in the reference, no tall towers. Highest bump at y = 420. Seamless: the top outline is at y = 490 at x = 0 and at x = 1672.

File 6, "clouds-near.svg": a closer, larger cloud bank in the same three tones as file 5, with fewer and bigger rounded bumps and a flat pale blue base. Highest bump at y = 390. Seamless: the top outline is at y = 480 at x = 0 and at x = 1672.

File 7, "pines.svg": the near snowy ridge with small conifers from the lower right of the reference. One long, smooth, gently rolling snow ridge in pale blue-white with a slightly darker blue shadow side, carrying loose groups of small pointed fir trees in muted blue-grey along its crest and upper slope, exactly as small and sparse as in the reference (each tree 25 to 45 units tall). Highest point of the ridge at y = 400. Seamless: the outline is at y = 515 at x = 0 and at x = 1672, with no tree between x = 0 and x = 80 or between x = 1592 and x = 1672.

File 8, "foreground.svg": three separate dark foreground rock silhouettes side by side, each in its own group, with at least 120 units of empty space between them, not touching the left or right edge: <g id="rock-large">: a large angular rock outcrop in very dark slate blue with one pale blue-white snow patch on its top face, like the one in the bottom-left corner of the reference, reaching up to y = 330; <g id="rock-medium">: a cluster of two angular rocks with snow caps, reaching up to y = 420; <g id="rock-small">: a single angular rock with a snow cap, reaching up to y = 480. Two or three tones only.

File 9, "props.svg": five separate small objects in one row, each in its own group, at least 100 units apart, not touching the left or right edge, seen exactly from the side, all standing on y = 600 and each reaching up to about y = 400: <g id="boulder-low">: a low angular boulder half buried in snow with a snow cap, like the small rocks lying on the slope in the reference; <g id="boulder-tall">: a taller, sharper boulder with a snow cap; <g id="fir-small">: a small fir tree with snow on its branches; <g id="fir-tall">: a taller, slimmer fir tree with snow on its branches; <g id="marker">: a wooden trail marker post with a snow cap and a small orange top. Rocks in dark slate blue with pale blue-white snow, trees in muted blue-grey with white snow.
```

## Before you send them back

- Open each file in a text editor: it must start with `<svg` and contain `<path` shapes. If you see `<image`
  or a long block of `base64`, it is a bitmap wrapped in an SVG; regenerate it.
- File names: `far-a.svg`, `far-b.svg`, `ridge-a.svg`, `ridge-b.svg`, `clouds-far.svg`, `clouds-near.svg`,
  `pines.svg`, `foreground.svg`, `props.svg`.
- For files 1 to 7, check the left and right edges: same height, same colours, nothing cut in half.
- If a layer comes back with sky, sun glow, haze or ground in it, regenerate it; those can't be removed cleanly.
- If a layer looks much plainer than the reference, ask the tool for "the same file with twice as many facet
  shapes, keeping the outline and the edge points".
