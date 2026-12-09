/*
 * MMG Charity Ride: everything the organisers edit lives here.
 *
 * roster      Riders in display order. `photo` is a path next to game.html
 *             (falls back to the drawn portrait if it fails to load).
 *             `look` drives the drawn rider on the slope. All riders play
 *             identically; looks are cosmetic only.
 *   look.skin        CSS colour
 *   look.hair        CSS colour (ignored when hairStyle is "bald")
 *   look.hairTips    optional second colour for lighter ends
 *   look.hairStyle   short | swept | slick | quiff | sidepart | buzz | bald |
 *                    long | longwavy | wavy | ponytail | curlybun | mediumwavy | sideswept
 *   look.glasses     null | round | rect | thinround | thinrect | rimless
 *   look.beard       null | full | short | stubble | moustache
 *   look.beardColor  CSS colour (defaults to hair colour)
 *   look.jacket / pants / board / scarf   CSS colours
 * charities   id, name, one-line blurb, colour, icon (mountain | leaves | heart: the card's
 *             picture on the charity screen; [M3-Q]).
 * donation    pot: null (percentages only) or a number (shows amounts);
 *             split: percentages for rank 1, 2, 3 ...; currency label.
 * strings     UI text.
 */
window.GAME_CONFIG = (function () {
  const SKIN = { light: '#f2c9a8', lightTan: '#e2b088', tan: '#c98f66', brown: '#8d5a3b' };
  const HAIR = {
    black: '#1f1b1e', darkBrown: '#3b2a20', brown: '#5b3b25', lightBrown: '#8a6340',
    grey: '#a3a2ab', blonde: '#dcb66c', darkBlonde: '#b08a52', auburn: '#8e4a2a',
    white: '#e9e6e2', reddish: '#8a4a2c'
  };
  const SCARF = '#ff8a1f';
  const r = (id, name, role, look) => ({
    id, name, role, photo: 'photos/' + id + '.png',
    look: Object.assign({ pants: '#262449', scarf: SCARF, glasses: null, beard: null }, look)
  });

  return {
    roster: [
      r('ali-mahmoodian', 'Dr. Ali Mahmoodian', 'Managing Partner',
        { skin: SKIN.lightTan, hair: HAIR.darkBrown, hairStyle: 'short', glasses: 'round', jacket: '#2e3a6e', board: '#ffcf5a' }),
      r('thomas-baumgartner', 'Thomas Baumgartner', 'Managing Partner',
        { skin: SKIN.light, hair: HAIR.grey, hairStyle: 'short', glasses: 'rect', jacket: '#1f7a7a', board: '#e99aa8' }),
      r('pascal-baenninger', 'Pascal Bänninger', 'Managing Partner',
        { skin: SKIN.light, hair: HAIR.darkBrown, hairStyle: 'bald', beard: 'full', beardColor: HAIR.darkBrown, jacket: '#8c2f4a', board: '#b7a3d6' }),
      r('richard-bleuler', 'Richard Bleuler', 'Managing Partner',
        { skin: SKIN.light, hair: HAIR.black, hairStyle: 'swept', jacket: '#c99a2e', pants: '#2e2a44', board: '#8fc6e8' }),
      r('christian-bosshard', 'Christian Bosshard', 'Managing Partner',
        { skin: SKIN.light, hair: HAIR.brown, hairStyle: 'slick', beard: 'full', jacket: '#2f6b4f', board: '#ffcf5a' }),
      r('christoph-buck', 'Christoph Buck', 'Director',
        { skin: SKIN.light, hair: HAIR.lightBrown, hairStyle: 'short', jacket: '#6a3d7a', board: '#8fc6e8' }),
      r('loris-hutterli', 'Loris Hutterli', 'Director',
        { skin: SKIN.light, hair: HAIR.brown, hairStyle: 'short', beard: 'short', beardColor: HAIR.reddish, jacket: '#4a5a78', board: '#e99aa8' }),
      r('gerhard-behr', 'Gerhard Behr', 'Director',
        { skin: SKIN.light, hair: HAIR.grey, hairStyle: 'short', beard: 'full', beardColor: HAIR.white, jacket: '#a0463c', board: '#b7a3d6' }),
      r('silvan-kuehne', 'Silvan Kühne', 'Senior Manager',
        { skin: SKIN.light, hair: HAIR.black, hairStyle: 'short', beard: 'stubble', jacket: '#3a3a48', board: '#e99aa8' }),
      r('rachel-lim', 'Rachel Lim', 'Senior Manager',
        { skin: SKIN.tan, hair: HAIR.black, hairStyle: 'longwavy', jacket: '#c06a8a', board: '#8fc6e8' }),
      r('igor-dakic', 'Dr. Igor Dakic', 'Manager',
        { skin: SKIN.light, hair: HAIR.brown, hairStyle: 'quiff', beard: 'stubble', jacket: '#6fb8a0', pants: '#2b3350', board: '#ffcf5a' }),
      r('felix-nauerz', 'Felix Nauerz', 'Manager',
        { skin: SKIN.light, hair: HAIR.black, hairStyle: 'short', glasses: 'round', beard: 'stubble', jacket: '#2e3a6e', board: '#b7a3d6' }),
      r('fabio-rozzi', 'Fabio Rozzi', 'Manager',
        { skin: SKIN.light, hair: HAIR.brown, hairStyle: 'buzz', glasses: 'thinround', beard: 'short', jacket: '#8c2f4a', board: '#8fc6e8' }),
      r('moyra-werder', 'Moyra Werder', 'Senior Associate',
        { skin: SKIN.light, hair: HAIR.brown, hairTips: '#a8804f', hairStyle: 'long', jacket: '#a8c4e0', pants: '#2e3a6e', board: '#e99aa8' }),
      r('andri-lang', 'Andri Lang', 'Senior Associate',
        { skin: SKIN.light, hair: HAIR.brown, hairStyle: 'quiff', beard: 'short', beardColor: HAIR.lightBrown, jacket: '#2f6b4f', board: '#ffcf5a' }),
      r('jana-campo', 'Jana Campo', 'Senior Associate',
        { skin: SKIN.light, hair: HAIR.darkBlonde, hairStyle: 'wavy', jacket: '#6a3d7a', board: '#8fc6e8' }),
      r('kelly-carlson', 'Kelly Carlson', 'Senior Associate',
        { skin: SKIN.light, hair: HAIR.blonde, hairStyle: 'ponytail', jacket: '#1f7a7a', board: '#b7a3d6' }),
      r('benjamin-halfar', 'Benjamin Halfar', 'Associate',
        { skin: SKIN.light, hair: HAIR.black, hairStyle: 'short', jacket: '#c99a2e', pants: '#2e2a44', board: '#e99aa8' }),
      r('sophia-strebel', 'Sophia Strebel', 'Office Manager',
        { skin: SKIN.light, hair: HAIR.brown, hairStyle: 'longwavy', jacket: '#c06a8a', board: '#ffcf5a' }),
      r('jeremias-senn', 'Jeremias Senn', 'Associate',
        { skin: SKIN.light, hair: HAIR.black, hairStyle: 'sideswept', jacket: '#4a5a78', board: '#8fc6e8' }),
      r('rima-aduse', 'Rima Aduse', 'Associate',
        { skin: SKIN.brown, hair: HAIR.black, hairStyle: 'curlybun', jacket: '#a0463c', board: '#b7a3d6' }),
      r('richard-affolter', 'Richard Affolter', 'Associate',
        { skin: SKIN.light, hair: HAIR.auburn, hairStyle: 'bald', glasses: 'thinrect', beard: 'moustache', beardColor: HAIR.auburn, jacket: '#3a3a48', board: '#ffcf5a' }),
      r('janis-locher', 'Janis Locher', 'Associate',
        { skin: SKIN.light, hair: HAIR.darkBrown, hairStyle: 'mediumwavy', beard: 'stubble', jacket: '#6fb8a0', pants: '#2b3350', board: '#b7a3d6' }),
      r('markus-maag', 'Markus Maag', 'Business Development Manager',
        { skin: SKIN.light, hair: HAIR.grey, hairStyle: 'short', glasses: 'rimless', jacket: '#2e3a6e', board: '#8fc6e8' })
    ],

    charities: [
      { id: 'charity-a', name: 'Charity A', blurb: 'Placeholder: one line on what this charity does.', color: '#f2a65a', icon: 'mountain' },
      { id: 'charity-b', name: 'Charity B', blurb: 'Placeholder: one line on what this charity does.', color: '#8fc6e8', icon: 'leaves' },
      { id: 'charity-c', name: 'Charity C', blurb: 'Placeholder: one line on what this charity does.', color: '#e58fb0', icon: 'heart' }
    ],

    // Shared leaderboard over HTTP (see README). '' = Artifact db or this device only.
    // Inside the claude.ai Artifact viewer this is skipped automatically.
    leaderboardUrl: '/api',

    donation: { pot: null, split: [50, 30, 20], currency: 'CHF' },

    // Review aid: Tab freezes the running game exactly as it is (no menu, no overlay) and Tab again resumes it.
    reviewFreeze: true,

    // Admin inspect mode (scroll through a generated level at your own pace, with overlays): opened by the address
    // ending in #inspect, Shift+I on the title, or holding the title's name for 2 s. Never shown in the menus, never
    // submits a score. Set to false to switch it off (e.g. for the launch).
    inspectMode: true,

    // Biome order: this fixed opening sequence first, then a shuffle bag of all the others (afterwards all ten
    // before a repeat, never the same biome twice in a row). Ids: zurich, alps, caverns, oslo, tundra, birch, vienna,
    // gorge, barcelona, volcanic.
    // drawn full-body rider sprites (art/riders/<id>/neutral|jump|race.webp, made by scripts/make-sprites.js); riders without
    // one (or whose sprite fails to load) keep the code-drawn body with the photo head
    riderSprites: { on: true, base: 'art/riders/', manifest: 'art/riders/manifest.json', height: 74 }, // height: the figure's drawn height in world px
    biomeOrder: ['zurich'],
    // "Start in" picker on the charity screen and the game-over card (for reviewing scenes). A chosen scene comes first, the rest
    // of biomeOrder (if it lists more than one scene) follows it. Set to false before launch if every ride should open in the first biomeOrder scene.
    chooseStartBiome: true,
    // [M3-Q] the rider's role (job title) as a small second line on the nameplate of the rider choice; false hides it
    showRoleLine: true,

    // Art manifest per biome (see art/README.md). Layers are listed back to front.
    //   src      image strip (PNG/WebP with alpha, content tapering or cut at the ends), '' = procedural
    //   painter  built-in procedural painter, drawn while the image loads or if it is missing
    //   depth    parallax factor (0 = sky, 1 = the slope); foreground layers use depth > 1
    //   bottom   where the strip's bottom edge sits, as a fraction of a 720-high reference frame
    //            (0.6 = the horizon); foreground: fraction of the screen height
    //   height   strip height as a fraction of the reference frame (heightOf: 'screen' = of the screen)
    //   mode     'tile' (repeat) or 'once' (one hero landmark per biome visit, `at` of the way in)
    //   gap      [min, max] gap between strips in source pixels; negative values overlap
    //   mirror   alternate mirrored copies; butt: place strips flush against a 'once' layer of the
    //            same depth; reflect: warm lake reflections under lit windows; haze: 0-1 tint towards
    //            the biome's haze colour (distance softness)
    //   props    images for slope objects by kind (bench, railing, rock, bollard, lamp)
    biomes: {
      zurich: { art: {
        // 'flat' (default): the client's flat-colour SVG set, lit in code (haze fade, sun tint, bloom, reflections);
        // 'painted': the painted WebP set. Each layer lists its SVG overrides under `flat`.
        variant: 'flat',
        layers: [
          { src: 'art/zurich/far.webp', painter: 'zurich.alps', depth: 0.02, bottom: 0.5, height: 0.2, gap: [-270, -230], haze: 0.3,
            flat: { src: ['art/zurich/far-a.svg', 'art/zurich/far-b.svg'], bottom: 0.53, height: 0.27, gap: [0, 0], haze: 0, light: true } },
          { src: 'art/zurich/hills.webp', painter: 'zurich.hills', depth: 0.05, bottom: 0.615, height: 0.17, gap: [-330, -230], mirror: true, haze: 0.22,
            flat: { src: 'art/zurich/hills.svg', height: 0.2, gap: [0, 0], mirror: false, haze: 0, light: true } },
          { painter: 'zurich.lake', depth: 0.1, bottom: 0.635, height: 0.1 },
          // town and hero share one pixel density; the Grossmuenster towers reach ~1/4 of the frame above the waterline
          // quay: a stone embankment under the town, as a fraction of the reference frame (town and hero stand on it)
          { src: 'art/zurich/town.webp', painter: 'zurich.city', depth: 0.16, bottom: 0.64, height: 0.158, gap: [6, 60], butt: true, reflect: true, glow: true, haze: 0.2, quay: 0.021,
            flat: { src: ['art/zurich/town-a.svg', 'art/zurich/town-b.svg'], height: 0.162, gap: [4, 40], haze: 0, light: true } },
          { src: 'art/zurich/hero.webp', painter: 'zurich.grossmunster', depth: 0.16, bottom: 0.64, height: 0.255, mode: 'once', at: 0.06, reflect: true, glow: true, haze: 0.2, quay: 0.021,
            flat: { src: 'art/zurich/hero.svg', haze: 0, light: true } }
        ],
        foreground: [
          { src: 'art/zurich/fg-rocks.webp', painter: 'fg.rocks', depth: 1.35, bottom: 1.03, height: 0.15, gap: [700, 1800],
            flat: { src: 'art/zurich/fg-rocks.svg', height: 0.17, gap: [900, 2200], pair: true } },
          { src: 'art/zurich/fg-bollards.webp', painter: 'fg.bollards', depth: 1.45, bottom: 1.02, height: 0.15, gap: [1200, 2600],
            flat: { src: 'art/zurich/fg-bollards.svg', gap: [1900, 4200] } },
          { src: 'art/zurich/fg-tree.webp', painter: 'fg.branches', depth: 1.6, bottom: 1.02, height: 1.06, heightOf: 'screen', gap: [5200, 9000],
            flat: { src: 'art/zurich/fg-tree.svg', gap: [8000, 14000] } }
        ],
        props: { bench: 'art/zurich/prop-bench.webp', railing: 'art/zurich/prop-rail.webp', rock: 'art/zurich/prop-rock.webp', bollard: 'art/zurich/prop-bollard.webp', lamp: 'art/zurich/prop-lamp.webp', houses: ['art/zurich/houses.svg#house-a', 'art/zurich/houses.svg#house-b', 'art/zurich/houses.svg#house-c', 'art/zurich/houses.svg#house-d', 'art/zurich/houses.svg#house-e'] }, // houses: the rooftop run (round 19)
        flatProps: { bench: 'art/zurich/prop-bench.svg', railing: 'art/zurich/prop-rail.svg', rock: 'art/zurich/prop-rock.svg', bollard: 'art/zurich/prop-bollard.webp', lamp: 'art/zurich/prop-lamp.svg' }
      } },
      // High Alps: the client's flat SVG set (viewBox 1672 wide, base line y = 600, empty tops trimmed). The far range
      // and the ridges dip to their edge height in a notch at each tile seam; the cloud bands sit over those base lines
      // (clouds-far above y = 480 of the far range, clouds-near above y = 530 of the ridges) at every scroll offset.
      alps: { art: {
        layers: [
          // fog: mist rising from the plane's foot (0..1, baked into its strips); fogFloor: the nearest fogged plane, its
          // foot dissolves fully and the mist carries on below it; sunGlow: the sun's warm glow over the plane (0..1).
          // Together they keep the planes apart, the far ones palest
          { src: ['art/alps/far-a.svg', 'art/alps/far-b.svg'], painter: 'alps.peaks', depth: 0.015, bottom: 0.55, height: 0.38, gap: [0, 0], fog: 0.55, sunGlow: 0.5 },
          { src: 'art/alps/clouds-far.svg', painter: 'alps.clouds', depth: 0.04, bottom: 0.56, height: 0.255, gap: [0, 0], fog: 0.15 },
          { src: ['art/alps/ridge-a.svg', 'art/alps/ridge-b.svg'], painter: 'alps.ridges', depth: 0.08, bottom: 0.66, height: 0.29, gap: [0, 0], fog: 0.5 },
          { src: 'art/alps/clouds-near.svg', painter: 'alps.cloudsNear', depth: 0.13, bottom: 0.66, height: 0.185, gap: [0, 0], fog: 0.12 },
          { src: 'art/alps/pines.svg', painter: 'alps.pines', depth: 0.22, bottom: 0.72, height: 0.275, gap: [0, 0], fog: 0.45, fogFloor: true }
        ],
        // foreground rocks from one sheet: rock-large and rock-medium have straight cut sides, so they are drawn as a
        // mirrored pair (cut against cut); rock-small stands alone
        foreground: [
          { src: 'art/alps/foreground.svg#rock-large', painter: 'fg.rocks', depth: 1.4, bottom: 1.04, height: 0.2, pair: true },
          { src: 'art/alps/foreground.svg#rock-medium', painter: 'fg.rocks', depth: 1.4, bottom: 1.03, height: 0.14, pair: true },
          { src: 'art/alps/foreground.svg#rock-small', painter: 'fg.rocks', depth: 1.4, bottom: 1.02, height: 0.1 }
        ],
        // rock hazards: two boulder drawings (chosen per rock); firs replace the drawn pines; marker: back-plane decor
        props: { rock: ['art/alps/props.svg#boulder-low', 'art/alps/props.svg#boulder-tall'], fir: ['art/alps/props.svg#fir-small', 'art/alps/props.svg#fir-tall'], marker: 'art/alps/props.svg#marker' }
      } },
      caverns: { art: {
        layers: [
          { src: ['art/caverns/back-a.svg', 'art/caverns/back-b.svg'], painter: 'caverns.back', depth: 0.02, bottom: 0.62, height: 0.44, gap: [0, 0], haze: 0.25 },
          { src: 'art/caverns/arches-far.svg', painter: 'caverns.archesFar', depth: 0.06, bottom: 0.64, height: 0.27, gap: [0, 0], haze: 0.12 },
          // the cave roof hangs from the top of the view (scenery only: no hitbox, tips far above any jump apex on screen)
          { src: 'art/caverns/ceiling.svg', painter: 'caverns.ceiling', depth: 0.1, hang: true, top: -0.035, height: 0.15, gap: [0, 0], haze: 0.2 },
          { src: ['art/caverns/arches-a.svg', 'art/caverns/arches-b.svg'], painter: 'caverns.arches', depth: 0.14, bottom: 0.69, height: 0.5, gap: [0, 0] }
        ],
        foreground: [
          { src: 'art/caverns/foreground.svg#rock-large', painter: 'fg.rocks', depth: 1.4, bottom: 1.04, height: 0.2 },
          { src: 'art/caverns/foreground.svg#rock-medium', painter: 'fg.rocks', depth: 1.4, bottom: 1.03, height: 0.14 },
          { src: 'art/caverns/foreground.svg#rock-small', painter: 'fg.rocks', depth: 1.4, bottom: 1.02, height: 0.1 }
        ],
        // crystal hazards (two crystal drawings and an ice block, chosen per hazard); spires replace the drawn crystal decor
        props: { crystal: ['art/caverns/props.svg#crystal-low', 'art/caverns/props.svg#crystal-tall', 'art/caverns/props.svg#ice-block'], spire: ['art/caverns/props.svg#spire-small', 'art/caverns/props.svg#spire-tall'] }
      } },
      // Oslo frozen harbour: the client's flat SVG set (1672 wide, empty tops trimmed via the viewBox). The far hills and
      // the shore are self-contained mounds with a flat base band, so they overlap (negative gap) to hide their steep ends.
      oslo: { art: {
        layers: [
          { src: ['art/oslo/hills-far-a.svg', 'art/oslo/hills-far-b.svg'], painter: 'oslo.hillsFar', depth: 0.02, bottom: 0.585, height: 0.155, gap: [-250, -190], mirror: true, haze: 0.2 },
          { src: 'art/oslo/shore.svg', painter: 'oslo.hills', depth: 0.05, bottom: 0.6, height: 0.1, gap: [-140, -80], mirror: true, haze: 0.1 },
          { painter: 'oslo.water', depth: 0.09, bottom: 0.6, height: 0.1 },
          { src: ['art/oslo/islands.svg#island-large', 'art/oslo/islands.svg#island-small'], painter: 'oslo.islands', depth: 0.12, bottom: 0.607, height: 0.07, gap: [700, 2400], haze: 0.12 },
          { src: ['art/oslo/city-a.svg', 'art/oslo/city-b.svg'], painter: 'oslo.city', depth: 0.14, bottom: 0.612, height: 0.16, gap: [0, 0], butt: true, reflect: true, glow: true, light: true },
          { src: 'art/oslo/landmark.svg', painter: 'oslo.opera', depth: 0.14, bottom: 0.612, height: 0.165, mode: 'once', at: 0.35, reflect: true, glow: true, light: true },
          { src: ['art/oslo/boats.svg#boat-large', 'art/oslo/boats.svg#boat-small'], painter: 'oslo.masts', depth: 0.16, bottom: 0.632, height: 0.1, gap: [1400, 3600] } // (round 17) moored by the far quay, above the holes: nearer and lower they seemed to stand inside the harbour gaps
        ],
        foreground: [
          // (round 17) the foreground boat is gone: at the bottom edge it stood inside the harbour holes on a phone
          { src: 'art/oslo/foreground.svg#rock-large', painter: 'fg.rocks', depth: 1.4, bottom: 1.03, height: 0.16 },
          { src: 'art/oslo/foreground.svg#rock-small', painter: 'fg.rocks', depth: 1.4, bottom: 1.02, height: 0.1 }
        ],
        // boats: the sailboats of the boat hop (their hull rim is the ride line); mooring bollards (hazard), the grindable harbour bench, pilings at the harbour gaps, the slim lamp posts (decor)
        props: { boat: ['art/oslo/boats.svg#boat-large', 'art/oslo/boats.svg#boat-small'], mooring: 'art/oslo/props.svg#bollard', bench: 'art/oslo/props.svg#bench', piling: 'art/oslo/props.svg#piling', post: 'art/oslo/props.svg#post', floe: 'art/oslo/props.svg#ice-floe' }
      } },
      // Aurora Tundra: the client's flat SVG set (1672 wide, empty tops trimmed via the viewBox); the sky, stars, moon,
      // aurora and the frozen lake surface stay code-drawn
      tundra: { art: {
        layers: [
          { src: ['art/tundra/mountains-a.svg', 'art/tundra/mountains-b.svg'], painter: 'tundra.mountains', depth: 0.015, bottom: 0.565, height: 0.3, gap: [0, 0], haze: 0.08 },
          { src: ['art/tundra/hills-a.svg', 'art/tundra/hills-b.svg'], painter: 'tundra.hills', depth: 0.04, bottom: 0.6, height: 0.085, gap: [0, 0], haze: 0.05 },
          { painter: 'tundra.ice', depth: 0.08, bottom: 0.6, height: 0.1 },
          // a flat frozen plain with patches of different ice at three distances (no drifts: the user wants a bare plain)
          { src: ['art/tundra/floes.svg#floe-large', 'art/tundra/floes.svg#floe-medium', 'art/tundra/floes.svg#floe-small'], painter: 'tundra.floes', depth: 0.2, bottom: 0.645, height: 0.028, gap: [500, 1800] },
          { src: ['art/tundra/floes.svg#floe-medium', 'art/tundra/floes.svg#floe-large', 'art/tundra/floes.svg#floe-small'], painter: 'none', depth: 0.3, bottom: 0.705, height: 0.04, gap: [900, 2600] },
          { src: ['art/tundra/floes.svg#floe-large', 'art/tundra/floes.svg#floe-small', 'art/tundra/floes.svg#floe-medium'], painter: 'none', depth: 0.42, bottom: 0.79, height: 0.055, gap: [1400, 3600] }
        ],
        foreground: [
          { src: 'art/tundra/foreground.svg#rock-large', painter: 'fg.rocks', depth: 1.4, bottom: 1.04, height: 0.2 },
          { src: 'art/tundra/foreground.svg#rock-medium', painter: 'fg.rocks', depth: 1.4, bottom: 1.03, height: 0.14 },
          { src: 'art/tundra/foreground.svg#rock-small', painter: 'fg.rocks', depth: 1.4, bottom: 1.02, height: 0.1 }
        ],
        // ice-block hazards (two drawings), firs replace the drawn snowy pines, cairns: sparse back-plane decor
        props: { iceblock: ['art/tundra/props.svg#ice-block-low', 'art/tundra/props.svg#ice-block-tall'], fir: ['art/tundra/props.svg#fir-small', 'art/tundra/props.svg#fir-tall'], cairn: 'art/tundra/props.svg#cairn', shipStern: 'art/tundra/ship.svg#stern', shipMid: 'art/tundra/ship.svg#mid', shipBow: 'art/tundra/ship.svg#bow', mastMain: 'art/tundra/ship-rig.svg#mast-main', mastFore: 'art/tundra/ship-rig.svg#mast-fore', iceRidge: 'art/tundra/ship-rig.svg#ice-ridge' } // ship parts: the icebound ship (round 19)
      } },
      // Silver Birch Forest: the client's flat SVG set. The mid and near trunks (and the foreground trunks) are cut flat
      // at their top: they are sized so the cut stays above the top of the view at every zoom (screen-anchored layers
      // shrink by at most ~8 % / ~20 % at the widest zoom; the foreground by ~41 %)
      birch: { art: {
        layers: [
          // (round 14) hill planes step down to the bottom of the view, each with mist at its foot (`fog`), so no plain band is
          // left under the last one; the trunks no longer fade to transparent at the base, they pale into the mist (opaque)
          { src: ['art/birch/hills-far-a.svg', 'art/birch/hills-far-b.svg'], painter: 'birch.hillsFar', depth: 0.02, bottom: 0.57, height: 0.17, gap: [0, 0], fog: 0.35, fogFloor: true, fogFloorH: 0.6 },
          { src: 'art/birch/trees-far.svg', painter: 'birch.treesFar', depth: 0.05, bottom: 0.605, height: 0.36, gap: [0, 0], haze: 0.15, fog: 0.45 },
          { src: ['art/birch/hills-a.svg', 'art/birch/hills-b.svg'], painter: 'birch.hills', depth: 0.08, bottom: 0.65, height: 0.15, gap: [0, 0], fog: 0.35, fogFloor: true, fogFloorH: 1 },
          { src: ['art/birch/hills-b.svg', 'art/birch/hills-a.svg'], painter: 'none', depth: 0.11, bottom: 0.745, height: 0.18, gap: [0, 0], shade: 0.06, fog: 0.35, fogFloor: true, fogFloorH: 1 },
          { src: ['art/birch/trees-mid.svg#tree-a', 'art/birch/trees-mid.svg#tree-b', 'art/birch/trees-mid.svg#tree-c', 'art/birch/trees-mid.svg#tree-d'], painter: 'birch.trees', depth: 0.15, bottom: 0.78, height: 1.3, gap: [250, 900], shade: 0.22, fog: 0.55 },
          { src: ['art/birch/hills-a.svg', 'art/birch/hills-b.svg'], painter: 'none', depth: 0.2, bottom: 0.865, height: 0.21, gap: [0, 0], shade: 0.12, fog: 0.35, fogFloor: true, fogFloorH: 1 },
          { src: ['art/birch/hills-b.svg', 'art/birch/hills-a.svg'], painter: 'none', depth: 0.28, bottom: 1.02, height: 0.25, gap: [0, 0], shade: 0.18, fog: 0.3, fogFloor: true },
          { src: ['art/birch/trees-near.svg#tree-a', 'art/birch/trees-near.svg#tree-b', 'art/birch/trees-near.svg#tree-c'], painter: 'birch.treesNear', depth: 0.35, bottom: 0.92, height: 1.55, gap: [900, 2400], shade: 0.12, fog: 0.5 }
        ],
        foreground: [
          { src: 'art/birch/foreground.svg#trunk-slim', painter: 'fg.birch', depth: 1.6, bottom: 1.05, height: 1.9, heightOf: 'screen' },
          { src: 'art/birch/foreground.svg#trunk-wide', painter: 'fg.birch', depth: 1.6, bottom: 1.05, height: 1.9, heightOf: 'screen' },
          { src: 'art/birch/foreground.svg#branch', painter: 'fg.branches', depth: 1.6, bottom: 1.03, height: 0.22 }
        ],
        // stumps (hazard, two drawings), stream stones at the banks of stream gaps, saplings for the drawn birch decor
        props: { stump: ['art/birch/props.svg#stump-low', 'art/birch/props.svg#stump-tall'], stone: ['art/birch/props.svg#rock-large', 'art/birch/props.svg#rock-small'], sapling: 'art/birch/props.svg#sapling', shrub: 'art/birch/props.svg#shrub' }
      } },
      // Vienna imperial winter morning: the client's flat SVG set (1672 wide, empty space trimmed via the viewBox). The palace
      // is the hero, standing on the garden terraces at the same depth; the cathedral is the city's landmark. The two are placed
      // (at 0.2 / 0.85) so they never overlap on screen (tests/visual.js checks it at three viewports).
      vienna: { art: {
        layers: [
          { src: ['art/vienna/hills-a.svg', 'art/vienna/hills-b.svg'], painter: 'vienna.hills', depth: 0.015, bottom: 0.555, height: 0.15, gap: [0, 0], haze: 0.1, fog: 0.4, sunGlow: 0.35 },
          { src: ['art/vienna/city-a.svg', 'art/vienna/city-b.svg'], painter: 'vienna.city', depth: 0.05, bottom: 0.585, height: 0.14, gap: [0, 0], butt: true, glow: true, light: true },
          { src: 'art/vienna/cathedral.svg', painter: 'vienna.stephansdom', depth: 0.05, bottom: 0.585, height: 0.36, mode: 'once', at: 0.85, glow: true, light: true },
          // a band of tree crowns in front of the houses (same plane as the town, drawn after it)
          { src: 'art/vienna/trees.svg', painter: 'none', depth: 0.05, bottom: 0.59, height: 0.05, gap: [0, 0] },
          // the palace stands behind the garden (drawn before it; the upper terrace hides its foot) and is smaller than at first
          { src: 'art/vienna/palace.svg', painter: 'vienna.palace', depth: 0.14, bottom: 0.588, height: 0.13, mode: 'once', at: 0.2, glow: true, light: true },
          { src: 'art/vienna/gardens.svg', painter: 'vienna.gardens', depth: 0.14, bottom: 0.655, height: 0.085, gap: [0, 0] },
          // small far cones on the upper terrace, in front of the palace wings (as in the reference)
          { src: ['art/vienna/topiary.svg#cone-small', 'art/vienna/topiary.svg#cone-medium'], painter: 'none', depth: 0.14, bottom: 0.632, height: 0.06, gap: [260, 900], haze: 0.35 },
          // a nearer, lower terrace level (the same strip, larger): the big cones stand on it instead of on an empty plain
          { src: 'art/vienna/gardens.svg', painter: 'none', depth: 0.22, bottom: 0.775, height: 0.13, gap: [0, 0], fog: 0.3, fogFloor: true },
          { src: ['art/vienna/topiary.svg#cone-tall', 'art/vienna/topiary.svg#cone-medium', 'art/vienna/topiary.svg#cone-small'], painter: 'vienna.topiary', depth: 0.3, bottom: 0.735, height: 0.15, gap: [500, 1500], haze: 0.42 } // (round 26) hazed and a little smaller: these cones have the topiary obstacle's shape and stood dark right behind the track
        ],
        foreground: [
          { src: 'art/vienna/foreground.svg#statue', painter: 'fg.statue', depth: 1.4, bottom: 1.03, height: 0.5, weight: 0.3 },
          { src: 'art/vienna/foreground.svg#hedge-large', painter: 'fg.hedge', depth: 1.4, bottom: 1.03, height: 0.22 },
          { src: 'art/vienna/foreground.svg#hedge-small', painter: 'fg.hedge', depth: 1.4, bottom: 1.02, height: 0.13 }
        ],
        // the three Vienna hazards (fitted hitboxes), the grindable balustrade (top rail = grind line), topiary and urn decor
        props: { topiary: 'art/vienna/props.svg#topiary-low', fountain: 'art/vienna/props.svg#fountain', statue: 'art/vienna/props.svg#statue', balustrade: 'art/vienna/props.svg#balustrade', topiaryTall: 'art/vienna/props.svg#topiary-tall', urn: 'art/vienna/props.svg#urn', glassBayA: 'art/vienna/glasshouse.svg#bay-a', glassBayB: 'art/vienna/glasshouse.svg#bay-b', glassDome: 'art/vienna/glasshouse.svg#dome', glassEnd: 'art/vienna/glasshouse.svg#end' } // the glass house (round 19)
      } },
      // Red Rock Gorge (round 16, after reference 08): strong warm haze, every plane paler than the one in front. The far mesas
      // almost dissolve into the sky (sun glow), the plateaus and the stepped cliff walls step forward through the mist, the arch
      // strip is one slot of the walls plane (its ground band meets the walls at the same edge height, y = 470, and the walls
      // tile outward from it: `around`), so it never ends in a hard edge and the far planes show through its opening. A dark,
      // saturated near plane runs along the bottom. (The near copy of the walls that stood in front of the arch is gone.)
      gorge: { art: {
        layers: [
          { src: ['art/gorge/mesas-far-a.svg', 'art/gorge/mesas-far-b.svg'], painter: 'gorge.mesasFar', depth: 0.012, bottom: 0.56, height: 0.2, gap: [0, 0], haze: 0.4, fog: 0.6, sunGlow: 0.6 },
          { src: ['art/gorge/plateaus-a.svg', 'art/gorge/plateaus-b.svg'], painter: 'gorge.mesas', depth: 0.045, bottom: 0.64, height: 0.17, gap: [0, 0], haze: 0.45, fog: 0.5, fogFloor: true, fogFloorH: 0.8 },
          // walls (500 source units tall) and the arch strip (475) at one pixel density: the arch fills exactly one wall slot
          // (the arch is drawn a touch paler than the walls: haze 0.35 on the walls brings their ground band to the arch band's tone)
          { src: ['art/gorge/walls-a.svg', 'art/gorge/walls-b.svg'], painter: 'gorge.walls', depth: 0.13, bottom: 0.75, height: 0.4, gap: [0, 0], mirror: true, around: true, haze: 0.35, fog: 0.45, fogFloor: true, fogFloorH: 0.9 },
          { src: 'art/gorge/arch.svg', painter: 'gorge.arch', depth: 0.13, bottom: 0.75, height: 0.38, mode: 'once', at: 0.42, fog: 0.45, fogFloor: true },
          // the dark near plane: its ground band (x >= 600 of the delivery, every second strip mirrored so the edges meet like
          // for like) and, sparse on the same plane, the tall buttress (a copy of the same file, viewBox on the buttress): one
          // per tile in front of the arch most of the time otherwise
          { src: 'art/gorge/foreground-plane.svg', painter: 'gorge.wallsNear', depth: 0.3, bottom: 1.05, height: 0.276, gap: [0, 0], mirror: true }, // band only (130 of the buttress copy's 565 units: one density)
          { src: 'art/gorge/foreground-plane-buttress.svg', painter: 'none', depth: 0.3, bottom: 1.05, height: 1.2, gap: [5000, 9000] }
        ],
        foreground: [
          { src: 'art/gorge/foreground.svg#cliff', painter: 'fg.cliff', depth: 1.4, bottom: 1.03, height: 0.55, weight: 0.3 },
          { src: 'art/gorge/foreground.svg#rock-large', painter: 'fg.rocks', depth: 1.4, bottom: 1.04, height: 0.18 },
          { src: 'art/gorge/foreground.svg#rock-small', painter: 'fg.rocks', depth: 1.4, bottom: 1.02, height: 0.1 },
          { src: 'art/gorge/foreground.svg#bush', painter: 'fg.rocks', depth: 1.4, bottom: 1.03, height: 0.14 }
        ],
        // boulders (hazard, two drawings), spires replace the drawn spire decor, bushes and stones: sparse decor
        props: { boulder: ['art/gorge/props.svg#boulder-a', 'art/gorge/props.svg#boulder-b'], spire: ['art/gorge/props.svg#spire-small', 'art/gorge/props.svg#spire-tall'], bush: 'art/gorge/props.svg#bush', stones: 'art/gorge/props.svg#stones' }
      } },
      // Barcelona: the client's flat SVG set (1672 wide, empty space trimmed via the viewBox). Back to front: the far hills
      // (pale, sun glow), the code-drawn sea, the basilica rising out of the roofscape (drawn just behind the city strip,
      // whose roofs hide its foot), the city with mist at its foot (round 26: and two nearer, lower rows of it), the pavilion
      // on the near plane (a second landmark, placed so it never overlaps the basilica on screen), sparse palms, then the
      // foreground silhouettes
      barcelona: { art: {
        layers: [
          { src: ['art/barcelona/hills-a.svg', 'art/barcelona/hills-b.svg'], painter: 'barcelona.hills', depth: 0.015, bottom: 0.545, height: 0.2, gap: [0, 0], fog: 0.5, sunGlow: 0.45 },
          { painter: 'barcelona.sea', depth: 0.03, bottom: 0.53, height: 0.1 },
          { src: 'art/barcelona/basilica.svg', painter: 'barcelona.sagrada', depth: 0.068, bottom: 0.645, height: 0.27, mode: 'once', at: 0.62, fog: 0.3 },
          { src: ['art/barcelona/city-a.svg', 'art/barcelona/city-b.svg'], painter: 'barcelona.city', depth: 0.07, bottom: 0.655, height: 0.18, gap: [0, 0], fog: 0.4, fogFloor: true },
          // [M2-H] (round 26, the client: "too much fog, a bit more city") the city carries on down towards the slope: two more
          // rows of the delivered city strip, each nearer (its own parallax), lower and a little larger, pale in the
          // morning haze (haze) with thinner mist at the foot (fog). They use city-a only, every second copy mirrored
          // (seamless: a mirrored copy still fills its slot edge to edge): city-b holds the sail-shaped tower, which stays
          // a single landmark in the first row. The floor of mist under the first row stays behind them: where the view
          // rides high or pulls back, roofs show instead of a blank band. The second row ends where the pavilion and the
          // palms stand (they keep their feet in its mist); the third begins just under their feet and is nearer than
          // they are (listed after the palms: the lower town below the promenade), mostly behind the snow in the
          // ordinary riding view.
          { src: ['art/barcelona/city-a.svg'], painter: 'barcelona.city', depth: 0.1, bottom: 0.81, height: 0.21, gap: [0, 0], mirror: true, seamless: true, haze: 0.42, fog: 0.3 },
          { src: 'art/barcelona/pavilion.svg', painter: 'barcelona.park', depth: 0.34, bottom: 0.99, height: 0.28, mode: 'once', at: 0.12, fog: 0.15 },
          { src: ['art/barcelona/palms.svg#palm-tall', 'art/barcelona/palms.svg#palm-medium', 'art/barcelona/palms.svg#shrub', 'art/barcelona/palms.svg#palm-small'], painter: 'barcelona.palms', depth: 0.34, bottom: 1.0, height: 0.24, gap: [1800, 4600], fog: 0.12 },
          { src: ['art/barcelona/city-a.svg'], painter: 'barcelona.city', depth: 0.34, bottom: 1.1, height: 0.26, gap: [0, 0], mirror: true, seamless: true, haze: 0.3, fog: 0.22, fogFloor: true } // [M2-H] the third row ([r35] with its own floor of mist: never floating; the pavilion and the palms on its plane, their feet behind its roofs)
        ],
        foreground: [
          { src: 'art/barcelona/foreground.svg#palm', painter: 'fg.palm', depth: 1.4, bottom: 1.03, height: 0.85, weight: 0.35 },
          { src: 'art/barcelona/foreground.svg#agave-large', painter: 'fg.agave', depth: 1.4, bottom: 1.04, height: 0.22 },
          { src: 'art/barcelona/foreground.svg#agave-small', painter: 'fg.agave', depth: 1.4, bottom: 1.03, height: 0.13 }
        ],
        // planters (hazard, two drawings, fitted dome hitbox), the mosaic bench wall (grindable: its level top is the grind
        // line), palms, shrubs and pots as decor behind the snow edge
        props: { planter: ['art/barcelona/props.svg#planter-a', 'art/barcelona/props.svg#planter-b'], wall: 'art/barcelona/props.svg#wall', palm: 'art/barcelona/props.svg#palm', shrub: 'art/barcelona/props.svg#shrub', pot: 'art/barcelona/props.svg#pot' }
      } },
      // Volcanic Coast: the client's flat SVG set. The volcano and the far coast stand behind the code-drawn sea (its top is
      // the horizon at 0.57, which hides their bases); islands and headlands stand on the waterline in front of it, the
      // near cliffs rise from below the slope.
      volcanic: { art: {
        layers: [
          { src: 'art/volcanic/volcano.svg', painter: 'volcanic.volcano', depth: 0.012, bottom: 0.585, height: 0.21, mode: 'once', at: 0.5 },
          { src: 'art/volcanic/coast-far.svg', painter: 'none', depth: 0.02, bottom: 0.575, height: 0.06, gap: [0, 0], haze: 0.08 },
          { painter: 'volcanic.sea', depth: 0.03, bottom: 0.57, height: 0.1 },
          { src: ['art/volcanic/islands.svg#island-long', 'art/volcanic/islands.svg#island-small'], painter: 'none', depth: 0.05, bottom: 0.598, height: 0.035, gap: [1400, 3800], haze: 0.15 },
          { src: ['art/volcanic/headlands.svg#headland-large', 'art/volcanic/headlands.svg#headland-small', 'art/volcanic/headlands.svg#headland-medium'], painter: 'volcanic.cliffs', depth: 0.07, bottom: 0.607, height: 0.15, gap: [300, 1700], mirror: true, haze: 0.12 }, // their flat bases on the waterline
          { src: ['art/volcanic/cliffs-near.svg#cliff-a', 'art/volcanic/cliffs-near.svg#cliff-b'], painter: 'volcanic.cliffsNear', depth: 0.22, bottom: 0.82, height: 0.34, gap: [1400, 3400], shade: 0.15 } // bases low, behind the slope
        ],
        foreground: [
          { src: 'art/volcanic/foreground.svg#shard-large', painter: 'fg.shards', depth: 1.4, bottom: 1.04, height: 0.22 },
          { src: 'art/volcanic/foreground.svg#shard-medium', painter: 'fg.shards', depth: 1.4, bottom: 1.03, height: 0.15 },
          { src: 'art/volcanic/foreground.svg#shard-small', painter: 'fg.shards', depth: 1.4, bottom: 1.02, height: 0.1 }
        ],
        // lava rocks (hazard), the steam vents' cones (the game still draws the steam), small rocks and stones (decor)
        props: { lavarock: ['art/volcanic/props.svg#lava-rock-a', 'art/volcanic/props.svg#lava-rock-b'], vent: ['art/volcanic/props.svg#vent-low', 'art/volcanic/props.svg#vent-tall'], bush: 'art/volcanic/props.svg#rock-small', stones: 'art/volcanic/props.svg#stones' }
      } }
    },

    // Slow machines: while a ride stays under ~43 frames a second, the game lowers its drawing resolution step by step
    // (never below the screen's plain resolution). false = always draw at full resolution.
    adaptiveResolution: true,

    // [M2-O] (round 26) A small pulsing warning sign (a red triangle with a white "!") floats over every piece that ends
    // the run, in addition to its red rim. false = the rim only.
    obstacleWarning: true,

    // How the picture is drawn. 'auto': in any browser with a real graphics card (its WebGL names a hardware renderer)
    // the terrain, rails, structures and hazards are drawn from cached tiles, which is what a graphics card is fast at;
    // in software rendering (or without WebGL) they are drawn directly, as before. true / false force one way.
    // Measured in Chrome only: if a device (an iPhone, a Firefox) looks wrong or runs worse, set this to false and
    // every browser draws directly again. The caches' memory is capped (three screens' worth, 48-192 MB).
    gpuCanvas: 'auto',

    // Development / testing only. Leave as is for real play.
    //   autopilot: false | 'safe' (handles hazards) | true (also flips and grabs);
    //   startBiome: '' or a biome id (zurich, alps, caverns, oslo, tundra, birch, vienna, gorge, barcelona, volcanic);
    //   Test-only keys: timeScale, upgradeRate, upgradeKind (magnet | shield), patterns, hard (true / false: a challenge's hard form on / off), iceNeed, seed, freezeAt.
    debug: { autopilot: false, startBiome: '' },

    strings: {
      title: 'MMG Charity Ride',
      tagline: 'Ride for a good cause this Christmas. Every run counts toward where our donation goes.',
      play: 'Play',
      leaderboard: 'Leaderboard',
      chooseRider: 'Choose your rider',
      confirmRider: 'Continue',
      chooseCharity: 'Ride for a cause',
      nickLabel: 'Leaderboard name',
      nickPlaceholder: 'e.g. Alex from Finance',
      startRide: 'Start riding',
      howTo: 'Hold Space to race, let go to jump. ← brakes (and cancels the jump). In the air: ← → flip, ↓ grab. Tab freezes, Esc pauses.',
      howToTouch: 'Hold the screen to race, let go to jump. Hold the brake button (bottom left) to slow down; in the air it flips, a tap grabs.',
      rideAgain: 'Ride again',
      changeRider: 'Change rider',
      back: 'Back',
      sharedBoard: 'Shared board',
      localBoard: 'This device only',
      donationTitle: 'Donation split',
      donationRule: 'Each player counts once with their best run. The charities of the top 3 players share the pot.',
      newRecord: 'New record!',
      personalBest: 'Personal best',
      howToTitle: 'How to play',
      gaugeHint: 'Tricks fill the gauge under the multiplier: the higher it goes, the more every heart is worth.',
      heartsLevel: 'Hearts ×{n}',
      footer: 'MMG · Zurich · Christmas charity ride'
    }
  };
})();
