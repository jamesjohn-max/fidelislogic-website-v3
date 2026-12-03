# Room Planner — the people in the 3D view

The seated figures are **Microsoft Rocketbox** avatars, loaded by
`src/components/roomConfigurator/room3d/buildPersonGltf.js`, which finds each rig by bone
name and sits it down.

- **Licence: MIT**, © Microsoft — <https://github.com/microsoft/Microsoft-Rocketbox>.
  Free to use and redistribute, commercially included.
- Weight: about 6.8 MB for the ten of them — 5.6 MB of mesh, 1.2 MB of texture — fetched
  only when the 3D view opens, not on any other page. The planner draws its procedural
  figures straight away and swaps them for these when they arrive, so nothing waits.

## Who is in the room

Ten characters, so a ten-seat boardroom is ten different faces. There is no way to vary a
face within one model, so the number of distinct faces in a room is the number of
characters here; beyond ten, seats repeat the cast in order.

Dress is deliberately mixed between formal and business casual, and the list in
`buildPersonGltf.js` alternates man, woman, formal, casual, because seats are dealt from
it in order — so a room of any size comes out mixed without anyone having to choose.

| File | Rocketbox avatar | Wearing |
| --- | --- | --- |
| `business-male-01.fbx` | `Professions/Business_Male_01` | charcoal suit, red tie |
| `adult-female-15.fbx` | `Adults/Female_Adult_15` | blue blouse, dark skirt |
| `business-male-06.fbx` | `Professions/Business_Male_06` | white shirt, no jacket |
| `business-female-01.fbx` | `Professions/Business_Female_01` | black trouser suit |
| `adult-male-03.fbx` | `Adults/Male_Adult_03` | tweed jacket, older |
| `business-female-03.fbx` | `Professions/Business_Female_03` | tan jacket and skirt |
| `business-male-05.fbx` | `Professions/Business_Male_05` | dark suit, open collar |
| `adult-female-09.fbx` | `Adults/Female_Adult_09` | long cardigan, trousers |
| `adult-male-08.fbx` | `Adults/Male_Adult_08` | light shirt, dark trousers |
| `adult-female-02.fbx` | `Adults/Female_Adult_02` | cream knit, grey skirt |

Each avatar's mesh comes from its `Export/` folder and its textures from `Textures/`.

## The textures

The avatars ship 2048² uncompressed TGAs — 12 MB each, a format no browser decodes. They
were converted with:

```
node scripts/build-people-textures.mjs public/models/textures 768 <head_color.tga ...>
node scripts/build-people-textures.mjs public/models/textures 512 <body_color.tga ...>
```

Faces get 768², everything else 512², which is what keeps ten characters inside 1.2 MB of
texture instead of 240 MB. Only the colour maps are converted; the loader answers requests
for the normal and specular maps with a flat stand-in rather than a 404 (see `FLAT` in
`buildPersonGltf.js`). Converting the normal maps too would be the next quality step, at
about 100 KB each.

The FBX files carry the absolute Windows paths of the artist's own textures. Nothing was
edited in the assets — the loader rewrites those requests to the converted files beside
the model.

## Changing who is in the room

Drop more characters in here and list them — the list replaces the built-in cast, so name
everyone you want, in the order you want them dealt:

```
REACT_APP_ROOM_PEOPLE_MODEL=/models/business-male-01.fbx,/models/adult-female-15.fbx
```

Use it to trim the cast as well as to extend it: four characters is 2.7 MB instead of 6.8.
Rocketbox has `Business_Male_01..07`, `Business_Female_01..04` and about forty adults in
everyday clothes; any rigged humanoid `.fbx` or `.glb` works, including Ready Player Me
avatars, as long as `BONES` in `buildPersonGltf.js` recognises its bone names — if it
doesn't, the console says which bones were missing and the planner quietly keeps the
procedural figures.

To switch the characters off entirely and go back to those procedural figures:
`REACT_APP_ROOM_PEOPLE=procedural`, or `?people=procedural` on the planner's URL.
