# Ride-on structures — artwork prompts (SVG output)

Three structures the rider rides over are drawn by code today and would gain most from proper artwork:
the Zurich rooftops, the ice-bound ship in the Aurora Tundra, and the Vienna glasshouse. Each prompt below is
complete on its own. For each one, attach **two** pictures to the generator:

1. the scene's reference image (for palette and style), and
2. the picture of the current in-game graphic (to show what the object is and how it is used).

| Structure | Scene reference to attach | Current graphic to attach |
| --- | --- | --- |
| Zurich rooftops | `art/reference/01-zurich-lakeside-blue-hour.jpg` | `art/reference/current-zurich-rooftops.png` |
| Ice-bound ship | `art/reference/05-aurora-tundra.jpg` | `art/reference/current-tundra-icebound.png` |
| Vienna glasshouse | `art/reference/07-vienna-imperial-winter-morning.jpg` | `art/reference/current-vienna-glasshouse.png` |

In every case the game keeps drawing the rider, the hearts, the snow line the rider rides on, the slope and the
sky. The artwork is only the object itself. The one hard rule for all three: **the top edge the rider rides on
must be exactly level and at the height given**, because the game puts the ride line on it.

---

## 1. Zurich rooftops — `art/zurich/houses.svg`

```
I am attaching two images. Image 1 is the style and colour reference for the scene (a lakeside old town at blue hour in winter). Image 2 shows a row of town houses as a game currently draws them with simple rectangles; a snowboarder rides along the roof ridges from left to right. I need ONE SVG file with five better-drawn town houses to replace those rectangles.

OUTPUT FORMAT (mandatory)
- A real vector SVG file (.svg), not a PNG, JPG or WebP, and not a screenshot of a vector drawing.
- The file starts with exactly this root element: <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 1000">
- Allowed elements: <g>, <path>, <polygon>, <rect>, <circle>, <ellipse>, each with a solid fill colour as a hex value.
- Not allowed: <image> or any embedded or linked bitmap, base64 data, gradients, patterns, filters, blur, glow effects, masks, opacity below 1, strokes of any kind, text, fonts, scripts, CSS style sheets, external references.
- Thin things such as window bars, gutters and downpipes are drawn as narrow filled shapes, not as strokes.
- No background shape: everything outside the houses stays empty and transparent.
- If you draw or generate a raster image first, trace it into vector paths yourself and deliver only the SVG.
- Coordinates: x runs from 0 (left) to 1600 (right), y from 0 (top) to 1000 (bottom).

LAYOUT (mandatory, exact)
Five separate houses side by side, each in its own group, each exactly 280 units wide, with 40 units of empty space between them:
- <g id="house-a">: x = 20 to 300
- <g id="house-b">: x = 340 to 620
- <g id="house-c">: x = 660 to 940
- <g id="house-d">: x = 980 to 1260
- <g id="house-e">: x = 1300 to 1580
Every house has the same vertical layout:
- THE RIDGE: the top edge of the roof is a perfectly straight, perfectly level line at exactly y = 40 across the full width of the house. A thin cap of snow lies on it from y = 28 to y = 40. NOTHING rises above y = 28: no chimney, no gable, no weather vane, no antenna, no tower. (A snowboarder rides along this ridge; anything above it would be in the way.)
- THE ROOF: from y = 40 down to the eave at y = 130. We look at the roof slope from the front, so it is a band of dark red-brown tiles drawn as horizontal rows, with patches of snow lying on it. One or two small dormer windows sit on the roof band, entirely below y = 46.
- THE FACADE: from the eave at y = 130 straight down to the bottom edge at y = 1000, where it is cut off straight. Rows of windows continue all the way down to y = 1000 (the game hides the lower part behind the snow slope, at a different height each time, so every part of the facade must look finished). No door, no ground floor, no pavement, no snow at the bottom.
- THE SIDES: the left and right edges of each house are perfectly straight vertical lines from y = 40 to y = 1000, so that houses placed directly next to each other join like a terrace. The roof may overhang by at most 6 units on each side.

CONTENT
Old-town houses of a Central European lakeside city, as in image 1. Each of the five is a different house: different facade colour, different window rhythm (for example three wide windows per floor, four narrow ones, paired windows), different details. Details to use: window shutters, stone window surrounds, a narrow string course between floors, a bay window, a small wrought-iron balcony with snow on its rail, a downpipe, a painted corner stone pattern. Snow lies on every window sill and ledge as a thin pale band. About half of the windows are lit (flat warm amber, no glow, no halo), the rest are dark; a few lit windows show a simple curtain shape or a plant silhouette. Keep it calm and flat: broad shapes, no texture, no outlines.

COLOUR
- Flat colours only, at most 12 distinct hex colours in the whole file, taken from image 1: it is blue hour, so every colour is muted and slightly violet.
- Facades: five different muted pastels (for example warm cream, dusty rose, pale blue-grey, sand, lilac-grey). Shadow side (the left edge strip of each facade, about 12 units wide) one tone darker.
- Roof tiles: dark red-brown with a darker row line. Snow: pale lilac-white, with near-white only on top edges.
- Lit windows: warm amber. Dark windows: deep slate violet. Shutters and ironwork: dark slate.

STYLE
Flat side-on view with no perspective tilt, exactly as in image 2. Same flat, faceted, calm style as image 1. Do not add sky, ground, snow slope, people, lamps, trees or lights in the air.
```

**Before you send it back:** open the file in a text editor (it must start with `<svg` and contain `<path`
shapes, no `<image` and no `base64`). Check that the five groups exist, that every roof's top edge is a
straight level line at the same height, and that nothing sticks up above it.

---

## 2. Ice-bound ship — `art/tundra/ship.svg` and `art/tundra/ship-rig.svg`

```
I am attaching two images. Image 1 is the style and colour reference for the scene (an arctic night with an aurora). Image 2 shows an old sailing ship frozen into the ice as a game currently draws it with simple shapes; a snowboarder rides along its deck from the stern (left) to the bow (right) and jumps off the bow. I need 2 separate SVG files with a better-drawn ship. Create them one after another as separate files. If you can only produce one file per reply, produce file 1 now and file 2 when I write "next".

OUTPUT FORMAT (applies to both files; mandatory)
- A real vector SVG file (.svg), not a PNG, JPG or WebP, and not a screenshot of a vector drawing.
- Each file starts with exactly this root element: <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1672 600">
- Allowed elements: <g>, <path>, <polygon>, <rect>, <circle>, <ellipse>, each with a solid fill colour as a hex value.
- Not allowed: <image> or any embedded or linked bitmap, base64 data, gradients, patterns, filters, blur, glow effects, masks, opacity below 1, strokes of any kind, text, fonts, scripts, CSS style sheets, external references.
- Thin things such as ropes, rails and plank seams are drawn as narrow filled shapes, not as strokes.
- No background shape: everything outside the drawn parts stays empty and transparent.
- If you draw or generate a raster image first, trace it into vector paths yourself and deliver only the SVG.
- Coordinates: x runs from 0 (left) to 1672 (right), y from 0 (top) to 600 (bottom).

THE SHIP
A wooden three-masted polar exploration ship of the 19th century, long abandoned and frozen in: a dark tarred hull with a faded dark red band below the deck edge, frost and snow on every ledge, icicles hanging from the rail, a few round portholes with frost on the glass. Seen exactly from the side, bow to the right, drawn perfectly level (the game tilts it itself). No people, no flag, no name or lettering, no smoke, no lights, no water, no ice around it.

File 1, "ship.svg": the hull, cut into three parts that the game joins together. Each part is in its own group, the parts are separated by empty space, and in all three parts THE DECK EDGE IS A PERFECTLY STRAIGHT, LEVEL LINE AT EXACTLY y = 300. A band of snow lies on the deck edge from y = 288 to y = 300. NOTHING rises above y = 288 in this file: no rail posts, no deckhouse, no mast, no anchor (a snowboarder rides along the deck edge).
- <g id="stern">: x = 30 to 430. The rounded counter stern of the ship: the hull's left end curves in under the deck and rises to meet it at the far left, with a rudder below. Its right edge (x = 430) is a straight vertical cut from y = 300 down to y = 490.
- <g id="mid">: x = 520 to 1020. A straight middle section of the hull, 500 units long, that can be repeated side by side without a visible seam: its left and right edges are straight vertical cuts from y = 300 to y = 490, and every plank line, the red band and the hull's bottom edge (the keel line, level at y = 490) meet the left and right edge at the same heights and in the same colours. Three portholes, evenly spaced, the outer two 83 units from the edges, so the spacing continues across the join.
- <g id="bow">: x = 1110 to 1640. The raked bow: from a straight vertical cut on its left edge (x = 1110, y = 300 to 490) the keel rises in a long curve to the stem. The deck edge stays level at y = 300 as far as x = 1520, where the hull ends in a pointed stem; a bowsprit (a long spar) continues from there up and to the right to x = 1640, y = 250, with a little snow on it.
In all three parts the plank lines, the red band (from y = 312 to y = 336) and the snow band are at the same heights, so the parts join into one hull.

File 2, "ship-rig.svg": the masts and the ice that holds the ship, as separate objects side by side, each in its own group, each standing on the bottom edge (y = 600) and cut off straight along it, with at least 80 units of empty space between them, not touching the left or right edge:
- <g id="mast-main">: the tall main mast, about 420 wide in total, reaching up to y = 20: a slightly tapering wooden mast with two horizontal yards, furled sails lashed to the yards with snow lying on them, a small crow's nest barrel, and a few ropes running from the mast top down to both sides.
- <g id="mast-fore">: a shorter mast in the same style, about 340 wide, reaching up to y = 120, with two yards and furled sails with snow; one yard hangs slightly crooked.
- <g id="ice-ridge">: a pressure ridge of broken sea ice: a pile of large, flat, tilted ice slabs leaning against each other, about 320 wide, reaching up to y = 300, with a flat area about 120 wide at its top where the ship's hull rests.

COLOUR (both files)
- Flat colours only, at most 8 distinct hex colours per file, taken from image 1: deep indigo, slate violet, muted violet, lavender, pale lilac snow, near-white lilac, plus a very dark plum-brown for the hull and a faded dark red for the band.
- The moon is at the upper right: faces that look towards the right are lighter, faces that look towards the left are darker.
- No green: the aurora does not tint anything.

STYLE
Flat side-on view with no perspective tilt, as in image 2. Same flat, faceted, calm style as image 1: broad shapes, hard edges, no texture, no outlines.
```

**Before you send them back:** the deck edge must be one straight level line at the same height in all three
hull parts, with nothing above it. Put two copies of the `mid` part side by side and check that the planks,
the red band and the portholes carry on across the join.

---

## 3. Vienna glasshouse — `art/vienna/glasshouse.svg`

```
I am attaching two images. Image 1 is the style and colour reference for the scene (a baroque palace garden on a winter morning). Image 2 shows a long palm house (a 19th-century iron-and-glass greenhouse) as a game currently draws it with a plain grid; a snowboarder rides along its roof from left to right and over a low dome in the middle. I need ONE SVG file with better-drawn wall sections of this palm house, which the game joins together.

OUTPUT FORMAT (mandatory)
- A real vector SVG file (.svg), not a PNG, JPG or WebP, and not a screenshot of a vector drawing.
- The file starts with exactly this root element: <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1672 600">
- Allowed elements: <g>, <path>, <polygon>, <rect>, <circle>, <ellipse>, each with a solid fill colour as a hex value.
- Not allowed: <image> or any embedded or linked bitmap, base64 data, gradients, patterns, filters, blur, glow effects, masks, opacity below 1, strokes of any kind, text, fonts, scripts, CSS style sheets, external references.
- Thin things such as glazing bars and iron ribs are drawn as narrow filled shapes, not as strokes.
- Glass is drawn as flat pale panes in two close tones (a pane and a lighter reflection facet), fully opaque. No transparency.
- No background shape: everything outside the four parts stays empty and transparent.
- If you draw or generate a raster image first, trace it into vector paths yourself and deliver only the SVG.
- Coordinates: x runs from 0 (left) to 1672 (right), y from 0 (top) to 600 (bottom). y = 600 is the ground line every part stands on.

LAYOUT (mandatory, exact)
Four separate parts side by side, each in its own group, separated by empty space:
- <g id="bay-a">: x = 20 to 420. One wall section of the palm house, 400 wide.
- <g id="bay-b">: x = 480 to 880. A second wall section, 400 wide, same construction, different planting inside.
- <g id="dome">: x = 940 to 1480. The central pavilion, 540 wide.
- <g id="end">: x = 1540 to 1650. The end of the building, 110 wide.
Heights, the same in every part:
- THE ROOF EDGE: in bay-a, bay-b and end, the top edge is a perfectly straight, level line at exactly y = 220, formed by a dark iron cornice 14 units tall (y = 220 to 234). Nothing rises above y = 220 in these three parts. (A snowboarder rides along this edge; the game draws the snow on it.)
- In the dome part the top edge is at y = 220 at its left and right ends and rises in one smooth, shallow, symmetrical arc to y = 160 in the middle (x = 1210). Nothing rises above that arc: no lantern, no spire, no flag.
- THE PLINTH: a low stone base from y = 560 to y = 600 across the full width of every part, with a thin snow line on its top edge.
- THE WALL: between cornice and plinth, tall arched windows in a dark iron frame with thin glazing bars; behind the glass, the simple flat silhouettes of palms and large-leaved plants in muted green, as if seen through slightly misted glass.
JOINS: bay-a and bay-b each begin and end with half of a slim iron column (10 units wide, from y = 220 to y = 560), so that two bays placed directly side by side form one full column, and the cornice, the plinth and the glazing bars carry on at the same heights. The dome part and the end part have the same half column on the sides where they meet a bay (dome: both sides; end: its left side). The end part's right side is a solid stone corner pier with a snow cap that stays below y = 220.

CONTENT
- bay-a: three tall arched windows; inside, two fan palms and low ferns.
- bay-b: three tall arched windows; inside, one tall palm, a banana plant with broad leaves and a climbing plant on a pillar.
- dome: a wider central pavilion with a great arched doorway of glass in the middle, taller windows that follow the rising roof arc, radiating iron ribs under the arc, and the tallest palms inside.
- end: one narrow window and the corner pier.
Snow lies as thin pale bands on every horizontal ledge. No people, no lights, no lamps, no garden, no ground beyond the plinth, no sky.

COLOUR
- Flat colours only, at most 9 distinct hex colours in the file, taken from image 1: pale blush pink, dusty rose, mauve, plum, deep plum, pale pink-white snow, plus a pale grey-pink for the glass, a slightly lighter tone for reflections, and a muted grey-green for the plants.
- Ironwork: deep plum. Stone plinth and pier: dusty rose with a mauve shadow side.
- The low sun is at the upper right: reflection facets on the glass lean towards the upper right.

STYLE
Flat side-on view with no perspective tilt, as in image 2. Same flat, calm, elegant style as image 1: broad shapes, hard edges, no texture, no outlines.
```

**Before you send it back:** put `bay-a`, `bay-b` and `bay-a` side by side: the columns must join into full
columns and the cornice and plinth must run through at the same height. The roof edge of the bays and the
end must be level and at the same height; only the dome part rises above it, in one shallow arc.

---

## The other structures

The chairlift, ice arches, ski jump, treetop walkway, mine trestle, aqueduct and steam pipeline read well as
the game draws them and do not need artwork. Prompts for the new obstacles and set pieces of the next version
will follow in the same form once they exist, each with a picture of the current graphic.
