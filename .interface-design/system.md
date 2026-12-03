# Room Planner — interface system

Covers the Room Planner tool (`frontend/src/components/roomConfigurator/`, `frontend/src/pages/RoomConfigurator.jsx`) and the two things it renders: the 3D room view and the PDF report. The rest of the site is marketing and is not governed by this file.

## Direction

The planner is a **working drawing tool**, not a viewport. An AV integrator or office manager uses it mid-quote to lay out a real room they are about to price. Everything should read as drafting paper under good light — precise, quiet, measured.

The consequence that keeps coming up: **the plan is a drawing on paper, not a canvas in an editor.** Dark "canvas" surfaces are the Figma/Blender habit and they read as a hole cut in the page. Resist that.

## Tokens

All planner colour goes through `--rc-*` in `roomConfigurator.css`. No raw hex in components.

```
--rc-surface #f8fafc   --rc-panel #ffffff
--rc-ink #0f172a       --rc-ink-soft #334155    --rc-ink-muted #475569
--rc-line rgb(15 23 42 / .10)    --rc-line-strong rgb(15 23 42 / .2)
--rc-accent #2563eb    --rc-accent-ink #1d4ed8  (accent-ink is the step safe to set TEXT in)
--rc-warn #92400e      --rc-ok #065f46          --rc-danger #b91c1c
```

Ink has four levels; using only two means the hierarchy is too flat.

**Convention worth preserving:** the CSS records measured contrast ratios in comments next to the values, including the surface they were measured *against* (which is usually not white — panels carry their own fill). When you change one of these, re-measure and update the comment. That annotation is why the token set has survived edits intact.

### `.rc-stage` — the dark flip

`.rc-stage` swaps the whole token set to light-on-dark (`--rc-stage #0b1220`, white ink at 92/72/50%, cyan accent, dark panel vars). It is **no longer used by the 2D plan**.

Still used by:
- `RoomViewer3D` root — the 3D chrome is dark pills floating over a white canvas; the pills stay legible on any backdrop, which is why the canvas could go white without touching them.
- `PlannerIntroHero` — a marketing hero, deliberately dark.

Don't apply it to anything that is meant to read as part of the page.

## The 2D plan palette

`PALETTES` in `RoomCanvas.jsx`. One light `PAPER` set serves both the screen and the PDF (the report's diagram is rasterized from this same SVG).

```
margin #E7ECF2   floor #F8FAFC   grid #E2E8F0   wall #334155
table  #E3E9F1 / stroke #5B6B82      chair #EEF1F6 / accent #B9C3D1 / stroke #7C8BA1
device #2563EB   select/fov #2563EB  label #334155   halo #FFFFFF
handleFill #FFFFFF   badge #0F172A on #FFFFFF text
```

Lightness carries the structure on one hue: page white → margin slightly deeper → floor lighter again, so the eye lands inside the walls. Colour is reserved for devices and selection; everything structural is neutral.

**The one screen/print divergence:** ruler labels. Slate-400 is legible at print resolution but is roughly 2.1:1 on the margin as on-screen UI; the `screen` entry overrides to slate-500 (~4.3:1). If the two palettes diverge further, add the override to `screen` rather than forking `PAPER`.

Note `interactive` defaults to `theme === "screen"` in `RoomCanvas` — the theme name carries two meanings. Don't flip `theme` to get a colour change; you'll silently disable dragging.

## Controls

**`NumberField`** (`DimensionFields.jsx`) — the shared stepper behind room, table and seating dimensions. 40px high (`h-10`), `rounded-lg`, `rc-fill` with an `rc-border`, focus ring at `focus-within:ring-2`, value at 15px/600 tabular-nums.

Its input contract, which all three uses share:

- **Wheel steps the value, but only while the field is focused.** Unfocused, the event passes through and the page scrolls. Scrolling the page with the pointer over a field must never change it — that is a classic silent-data-loss bug, and this control previously refused the wheel outright to avoid it.
- A decisive jump (`|deltaY| >= 50`, or any non-pixel `deltaMode`) is **one step** — that is a mouse wheel click. Smaller deltas accumulate at 24px per step — that is a trackpad flick. Without this split, one wheel click moved five steps.
- **ArrowUp / ArrowDown step too.** A stepper driven only by scrolling puts the quickest way to change a value out of reach of anyone not using a mouse. If you add a pointer gesture here, add its keyboard peer in the same change.
- Text is local state while focused and committed on blur/Enter, so clamping can't fight typing.

## The 3D room view

`room3d/` — plain three.js, all procedural, no external assets (it has to load instantly inside the configurator).

Direction is a **photoreal studio render**: the room photographed against a graded sweep, lit by an environment map, grounded by ambient occlusion. It started as a stylised CAD cut-away matching a reference image, with hairline edges on every surface and a flat white backdrop; that was reversed once realism became the explicit goal, and the outline pass was deleted rather than left behind a flag.

- **Each kind of room is dressed to look the part** (`roomTheme` in `interiorStyle.js`): focus booth (warm greige, dark acoustic-felt display wall, grey fabric seating, no credenza), meeting room (the reference interior below), boardroom (warm taupe, walnut display wall, dark leather) and assembly (cool pale, mid-slate display wall, dark fabric, no credenza — the front is a stage). Which one is read off the **plan as it stands** — seats, floor area, whether there is a table — not the template it started from, because people edit away from the template and the picture has to follow. A theme moves only the shell and the seating; floor, ceiling and table top stay whatever the Finishes step says, because the render must never contradict a choice the user made.
- Palette (the meeting theme, which the others are variations on): walls `#9fa8b5` (feature wall `#939cab`), floor `#e7e9ec`, white casework, brown leather `#6b4733`.
- **The shell is painted, not glazed.** Walls across every theme came down about two steps and their roughness went from the 0.7s to 0.92, because the sheen was the larger half of the problem: the environment map swept a highlight across a whole wall, and a surface that big catching a highlight reads as wet however pale the colour is. The ceiling lost most of its self-glow with it (`CEILING_GLOW`, 0.3 to 0.12) and came off white — it is lit by its own fittings, which the key light cannot reach, so it keeps some, but at a third it read as a lit panel rather than a painted surface. Tone mapping at 1.4 lifts all of this again, so the values in the file look darker than the render does.
- **Devices are dark grey, `#44484e`, not near-black.** Black reads as a hole rather than an object, and on a dark table top a black microphone puck disappears into it. Ceiling mics and speakers were the worse case — near-white and self-lit against a near-white ceiling, the one place in the room where that makes a device invisible — and are now the same grey, a shade lighter at `#4e5258`.
- **The floor and the table top are the finishes the plan names, not one of each.** Five floor types used to render as two surfaces (carpet, or pale resin for everything else) and all five tops as white lacquer, which quietly contradicted a choice the user had just made and left the biggest surface in the picture saying nothing about the specification. Now: carpet, oak boards, wood-look vinyl (the same boards, flatter — that evenness is what tells vinyl from timber), tile with grout, polished concrete; and tops in walnut, veneer, wood-look laminate, dark veined stone, with glass still built by the scene because transmission is a different material rather than a different colour.
- **Table tops are dark.** A white top in a white room merged into the floor and read as a gap in the picture; dark brown is what separates it, and it is what these rooms are actually specified with. The wood grain runs at life size: an extruded top's UVs are its own plan coordinates in metres, so one repeat per `tile` metres puts the same grain on a two-seat desk and a ten-seat boardroom table.
- **New patterns: `wood`, `plank`, `marble`, `tile`.** All drawn in greys and tinted by the material's colour, so one grain is walnut at `#45301f` and oak at `#9c6a42`. Every wave completes a whole number of cycles across the tile or the pattern breaks at each repeat; a vein is two waves of different frequency added together, because a single wave reads as a contour line on a map rather than a seam in rock. `plank` draws one seam and one butt joint per band — repeated across the floor those *are* the board grid, so the pattern costs four lines instead of one per board in the room. `tile` holds four tiles at slightly different tones, since one tile per repeat reads as a single square stamped across the floor however good the grout is.
- Lighting is `RoomEnvironment` via PMREM (`environmentIntensity 0.85`) plus a warm key, cool fill and rim. The IBL is most of what makes chrome read as chrome; it replaced `emissive` fudges that were standing in for ambient light.
- `ACESFilmicToneMapping` at exposure **1.4**. Filmic rolls highlights off instead of clipping, which is what stops a lit white table reading as a flat shape — but it crushes midtones, so exposure has to come up by roughly half again over the neutral curve it replaced, and saturated colour washes out (the leather had to be deepened to compensate).
- **Ambient occlusion via `GTAOPass`** (`room3d/renderPipeline.js`), shared by the viewer and the PDF stills. Radius `0.28` — the scene is in metres, so this catches a chair leg meeting the floor without haloing furniture. The composer target is half-float with `samples: 4`, or the default 8-bit target bands the gradients and discards the renderer's AA. Chain is three.js's documented order: RenderPass → GTAOPass → OutputPass.
- Decor is deliberately sparse: a credenza under the display (where the theme has one) and one corner plant. The plant is **slim and tall on purpose** — it lands in whichever corner is emptiest, so a wide spray takes the one bit of free floor the layout has and starts reading as furniture. Charcoal acoustic panels flanking the display were tried and removed — they crowded a wall that already carries the real plan devices.
- Large flat surfaces get a **roughness map** as well as colour (`polish` pattern, broad soft patches). A floor and a table top are the two biggest surfaces in the room, and a single even sheen across either is what reads as CG — the map varies how burnished they are so the key light sweeps unevenly. The floor also has its own `concrete` colour pattern rather than borrowing the wall's plaster.
- The display is a **light source**, not just a lit panel: a point light in front of each screen washes the table and credenza in cool light. Falls off with distance, casts no shadows — a fill, not a key.
- No material carries `emissive` as a stand-in for ambient light any more. Those were pre-IBL fudges and they flatten whatever they touch; the environment map does that job. `emissive` now only marks UI state (selected seat, blocked sightline) and things that genuinely emit (the ceiling cove, a camera lens).
- Surfaces carry procedural **normal maps** derived from the same patterns as their colour maps (`normalTexture` Sobels luminance as height, wrapping at the edges so tiles have no seam). Flat colour is most of what makes a procedural surface look painted on.
- **They are dressed for the room they are in: business suits, men and women, dealt evenly
  across the seats.** A boardroom of one sex is a choice nobody made on purpose, and it is
  the first thing a client notices about a picture of their own room. What differs between
  the two is the torso profile (width at the shoulders against width at the hips, with a
  drawn-in waist), shoulder width, limb thickness and the cut of the hair — not the
  clothes, because everyone here is in a jacket. At this distance a suit is four marks: a
  shirt collar, a V of shirt under the chin, two lapels closing over it, and a tie on about
  half the men. Each is a few primitives, and together they are the difference between a
  figure in a coloured jumper and a figure in a suit. The palette is the one boardrooms
  actually wear — charcoal, navy, slate, graphite — over a lighter shirt, which is also
  what keeps ten figures from merging into one dark mass.
- People are **dressed**, not white mannequins: a fixed set of shared skin/top/trouser/shoe materials picked by seat index, so the room varies without material count growing with seat count. Each figure merges to one mesh per material.
- **Posture is per figure, and asymmetric.** How far back they sit, which hip the weight is on, how far the shoulders are turned, where each knee falls, which foot is drawn under the chair, and whether one hand is in the lap instead of on the table (about a third are) all come off that seat's own random sequence. Two legs in exact mirror image, or ten identical poses, is what the eye reads as "model" long before it can say why — it is worth more than any amount of detail on the hands.
- **Shoulders are modelled, not joints.** A yoke across the top of the chest, a deltoid cap where each arm leaves it, and a collar at the neckline. A cylinder meeting a lathe at a bare sphere is the clearest tell of a figure built from primitives; the neck-to-shoulder slope is the part of a human silhouette everyone knows by heart.
- Each figure also has **hair and eyes**, and its own build. Hair first: a bald head on a suited body reads as a shop dummy however well the body is modelled. It is a shell of the skull's own shape sitting proud of it, collapsing to the middle of the head where there is no hair — one closed surface, rather than a cap whose open edge has to land on a hairline. Nothing lighter than mid-ash, or pale hair on pale skin reads as bald again. Eyes are two dark lenses carried in the head's own geometry as extra draw groups, so a face still costs one mesh; without them a head fills the seated camera's frame and says nothing. Limb thickness varies per figure, and each head is a degree or two off its look direction — a row at identical angles reads as a mechanism, not an audience. The head's centre never moves, so the sightline maths is untouched.
- Skin is `MeshPhysicalMaterial` with a warm **sheen**, not plain matte. Real skin scatters light under the surface, so an ear or a forearm edge lit from behind glows warm instead of dropping straight to shadow. three.js has no subsurface term; sheen at a skin tone is the cheap stand-in that puts that rim back. This is also where the procedural figures top out — past this point realism is bought with rigged glTF characters and real skin texture maps, not more geometry, and that trades the planner's instant load for megabytes per character.
- **Everyone sits forward on the seat pan, not against the backrest** — both the
  procedural figures and the characters. People at a meeting table do lean in, but the
  reason it is pinned here is the chair: pressed back, a figure plugs the gap at the small
  of the back and spills round the shell, and the chair stops reading as a chair. Sat
  forward, the backrest and that gap — the thing that says lumbar support rather than
  slab — stay visible behind every occupied seat. The figures' heads carry part of that
  move (3 cm procedural, 6 cm for a character) so no one is craning back over the seat;
  head *height* is untouched, which is the part the sightline maths reads.
- Chairs: curved shell back (panel bent around a vertical axis), dished seat with a rolled front edge, a real lumbar gap, swept tube arms, tapered base arms. Flat slabs are what give a procedural chair away.

### Rigged characters — now the default

`room3d/buildPersonGltf.js` loads rigged characters and seats them. The procedural
figures above are the **fallback**, not the headline: they render while the characters
download, whenever a character fails to load, and whenever someone asks for them with
`?people=procedural` or `REACT_APP_ROOM_PEOPLE=procedural`.

The characters are Microsoft Rocketbox avatars, **MIT licensed** — ten of them, five men
and five women, dealt round the table in order so a room is always mixed (a random draw
gives a room of eight women and two men often enough to notice). 6.8 MB in all, fetched
only when the 3D view opens. `public/models/README.md` has the provenance, the texture
conversion and how to add or trim the cast.

- **Ten, because a face cannot be varied within a model.** The number of distinct faces
  in a room is the number of characters, so the cast is sized to the room the planner is
  usually asked about: ten seats, ten different people. Past ten, seats repeat the cast.
  Faces are the expensive half of that bargain — they get 768² textures while bodies get
  512², which is what keeps ten characters inside 1.2 MB of texture.
- **The cast list alternates man, woman, formal, business casual**, because seats are
  dealt from it in order. A room of four and a room of twelve both come out mixed, and
  nobody has to choose who sits where. Real meetings are not a room of matching suits,
  and a render that says otherwise reads as stock art.

- **It poses bones by aiming them in the room's axes, not by euler offsets.** A rotation
  only means something next to the rest pose and bone axes of the rig it came from —
  Mixamo runs bones down local Y, the glTF sample assets down local X, and a table of
  angles tuned against one is nonsense against the other. "Point the thigh forward and
  slightly down" is a question any rig can answer. Bones are found by name across the
  common conventions (`boneKey` strips punctuation and the `mixamorig:` prefix, and keeps
  digits, because some rigs number a chain instead of naming it).
- **Two points are pinned and everything else follows:** the hips sit on the chair, and
  the head's centre lands on `HEIGHTS.head`. The figure is scaled by the torso length
  those two imply. Every seated-view answer the planner gives is measured from the head
  point, so a character that renders beautifully 3 cm off would quietly change the
  planner's advice.
- Clones share geometry and materials (`SkeletonUtils.clone`), so a town hall costs one
  character's memory — which is why `buildRoomScene`'s disposal skips anything marked
  `userData.shared`. Without that, the first rebuild blanks every figure.
- **Clothing is tinted only on the repeats.** Any material whose name mentions an outfit,
  shirt or trousers keeps its texture's weave and folds and takes a new colour, which is
  what rescues a room with more seats than characters. It is deliberately *not* applied
  on the first pass: dressing the cast in random colours throws away the thing a varied
  cast is for. (Rocketbox names its materials `*_body` and `*_head`, so the tint is inert
  for the shipped characters — the body map carries hands as well as cloth, and tinting
  it would turn someone's hands navy. It stays for rigs that name clothing properly,
  Ready Player Me among them.)
- A skinned character has no separate head mesh to recolour, so it gets an invisible
  head proxy that the viewer paints when a head blocks a sightline.
- **A line of sight is drawn dotted, translucent, and leaves the face.** It used to be a
  solid tube from the centre of the skull, which read as a rod bolted across the room and
  hid whatever it crossed. The origin is now pushed out of the head by its own radius
  towards whatever is being looked at, so the ray starts at the eyes; the dashes are real
  geometry merged into one mesh per ray, because `LineDashedMaterial` draws a hairline
  whatever width is asked of it and that disappears at this camera distance. Opacity is
  high enough to read on a white room (0.78 for the primary screen, less for the rest) —
  semi-transparent is the point, invisible is not.
- **An FBX is not a drop-in, and the loader absorbs that rather than the asset being
  edited.** A modelling package writes the absolute Windows path of every texture on the
  artist's machine, in formats no browser decodes; a `LoadingManager` URL modifier answers
  those requests with the converted JPEGs beside the model, and with a flat stand-in (a
  neutral normal, white otherwise) for maps that were never converted — so a missing map
  costs detail, not the material. Exporters also leave a dark diffuse colour on textured
  materials because their own renderer ignores it; multiplied in, it turns a face into a
  silhouette, so a material with a map gets white. And Phong materials are rebuilt as
  Standard, because a Phong suit beside a PBR table is what would give an import away.
- **The report's stills use the characters when they are already loaded**, and the
  procedural figures when they are not. The stills render synchronously the moment someone
  presses Export, with nowhere to wait on a download, so `peopleModelsIfLoaded()` returns
  the models only if the 3D view has already fetched them — the export is never held up.

## The PDF report

`lib/exportRoomConfigPdf.js`. A4, `MARGIN 16mm`.

- **One kind of coverage per page** — Camera, Microphone, Speaker. Stacked on one diagram they became an unreadable wash, which defeats the purpose: an integrator reads this to check one device's reach. Plan is `COVERAGE_PLAN_H 118mm` since each has a page.
- Each coverage page is drawn on the **real layout** (the rasterized live plan, the same artwork page 1 uses) with one overlay on it. The mapping comes from the SVG's viewBox, which is in metres, so overlays land on the actual plan rather than a redrawn approximation.
- Overlay fills are translucent (`COVERAGE_FILL_ALPHA 0.26`) because they sit *over* the picture; opaque tints hid the layout entirely. Outlines stay solid so each source's edge is still traceable. Set via `setGState`.
- Coverage layers in the live SVG are tagged `data-coverage` and stripped before rasterizing, so the report never inherits whatever the planner had toggled on screen.
- Tables wrap: cells that exceed their column break to a second line and grow the row (`DEVICE_TABLE_ROW_H 4.6`, `LINE_H 3.4`, header `6.2`). Column widths now decide how the table *reads*, not whether it holds together.

## The hero preview image

`/tools/room-configurator`'s hero is a screenshot of the planner itself (`frontend/public/img/room-planner/preview-{768,1280}.{jpg,webp}`), so it goes stale every time the planner's look changes. Regenerate it rather than recapturing by hand:

```
npm run capture:preview     # frontend/, with the dev server running
```

`frontend/scripts/capture-room-planner-preview.mjs` drives the Chrome already on the machine through `puppeteer-core` (no second browser downloaded; `CHROME_PATH` overrides). It seeds a fixed plan from `scripts/fixtures/room-planner-preview-plan.json`, opens Review in the 3D view, and writes all four files. Update the fixture, not the script, to change what the hero shows — and update the `alt` text in `src/data/siteImages.js` if the room changes.

Two things the script depends on: the viewport is 1824×1140 because that is the one shape where the whole planner fits the published 1.6:1 frame uncropped — narrower and the page is taller than 1.6:1, so the stepper or the panel's footer has to be cut. And it renders at `deviceScaleFactor: 2` then downsamples in a canvas, which is what makes the 1280 pair genuinely sharp; capturing at 1× and scaling up is visibly soft on the panel text.

## Gotchas that cost real time

- React registers `wheel` as a **passive** listener, so `preventDefault()` inside `onWheel` is ignored. Attach a native listener with `{ passive: false }`.
- Fast Refresh does not reliably run a newly added `useEffect(..., [])` on an already-mounted component. When a listener-attaching effect "doesn't work", hard-reload before debugging the logic.
- The in-app browser pane has no download handler, so `doc.save()` produces nothing on disk. To inspect a generated PDF, hook `URL.createObjectURL` to capture the blob and POST it to a local receiver.
