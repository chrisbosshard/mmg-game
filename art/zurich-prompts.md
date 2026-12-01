# Zurich lakeside — image prompts for the game layers

Attach the Zurich reference image (`01-zurich-lakeside-blue-hour.png`) to every prompt.
Each image is: the **shared block** followed by **one layer block**. Six images in total.

The sky, the lake with its light reflections and the snow slope are drawn by the game in colours taken from the reference, so no images are needed for them.

## Shared block (paste first, every time)

```
Use the attached image as the exact style and colour reference: flat vector-style illustration with soft gradient shading, a muted lavender-blue and dusty-pink blue-hour palette, warm yellow-orange lit windows, and light coming from the right so right-facing surfaces catch a pale pink glow.

Produce ONE isolated scenery layer for a side-scrolling game, not a full scene.

Rules:
- Transparent background with a real alpha channel (PNG). If you cannot produce transparency, use a perfectly flat pure green #00FF00 background instead.
- Draw only the element described below. No sky, no sun, no water, no ground, no snow slope, no snowboarder, no glowing lights trail, no text, no frame.
- Crisp, clean silhouette edges. No fog, haze, glow or shadow outside the shapes.
- Flat side-on view with no perspective tilt.
- Widest format available (16:9 or wider), highest resolution available.
- The element stands on the bottom edge of the image and is cut off straight along that edge.
- The element ends before the left and right edges of the image, leaving an empty margin on both sides.
```

## 1. `far` — the Alps

```
Layer: a long chain of snow-covered Alpine peaks exactly as in the reference. Pale lavender-white mountains with soft pink highlights on the right-facing snow faces and lavender-blue shadow sides. One dominant pyramid-shaped peak right of centre, lower jagged peaks on both sides. The ridge line slopes down to the bottom edge at both the left and the right end. The range fills the lower 60% of the image height; the upper 40% stays empty.
```

## 2. `hills` — forested hills

```
Layer: two overlapping ridges of low rolling hills covered in dense conifer forest, as in the reference. Soft, muted lavender-grey silhouettes with a fine row of small pointed treetops along each crest. The back ridge is slightly paler than the front ridge. Both ridges slope down to the bottom edge at the left and the right end. The hills fill the lower 45% of the image height; the rest stays empty.
```

## 3. `town` — old-town houses (repeats in the game)

```
Layer: a continuous row of old-town houses seen from across the water, like the houses on the far left and far right of the reference. Two- to four-storey buildings in muted lavender-grey with snow-covered pitched roofs, chimneys, and small warm glowing windows (some lit, some dark). Two or three small pointed church spires and a few low bare trees between the houses. Do NOT include the twin-towered church or the bridge. All buildings stand on one flat, straight base line. The row gets lower towards both ends and finishes with low bushes. The row fills the lower 35% of the image height; the rest stays empty.
```

## 4. `hero` — bridge, tram and Grossmünster (appears once per visit)

```
Layer: the Zurich centrepiece from the reference as one connected element. On the left: a low stone bridge with three arches, four lamp posts with small warm lights, and a tram with lit yellow windows crossing it. The openings under the bridge arches are transparent. On the right: the Grossmünster church with its two domed towers and lit arched tower windows, its long nave, one slim dark spire beside it, and the surrounding old-town houses with snowy roofs and warm windows. Everything stands on one flat, straight base line. Muted lavender-grey tones as in the reference. The element fills the lower 55% of the image height; the rest stays empty.
```

## 5. `foreground` — dark silhouettes that pass in front of the rider

```
Layer: three separate foreground silhouettes side by side, with clear empty space between them, not touching each other:
(1) a tall bare winter tree with a thick trunk and wide spreading branches that carry thin lines of pale snow, in very dark indigo, as tall as the full image height;
(2) a cluster of angular dark indigo rocks capped with pale lavender snow, about one quarter of the image height;
(3) two short dark mooring bollards with snow caps, joined by a sagging chain, about one fifth of the image height.
Colours and shapes as in the left and bottom-right corners of the reference.
```

## 6. `props` — obstacles on the slope

```
Layer: five separate small objects in one row, evenly spaced, not touching each other, all drawn at the same scale, seen exactly from the side, all standing on the same base line:
(1) a park bench with a thick layer of snow on the seat and backrest;
(2) a low, long, flat rail on two legs with a layer of snow on top;
(3) a rounded rock half covered in snow;
(4) a single mooring bollard with a snow cap;
(5) an old-fashioned street lamp with a warm glowing lantern.
Colours: dark slate-indigo objects with pale lavender snow, as the bench and rail in the reference. Each object is about one third of the image height.
```

## Before you send them back

- Name the files `far`, `hills`, `town`, `hero`, `foreground`, `props`.
- Check the transparency is real: a grey checkerboard painted into the picture is not transparency.
- If a layer comes back with sky, haze or ground in it, regenerate it; those can't be removed cleanly afterwards.
