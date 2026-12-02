import * as THREE from "three";
import { HEIGHTS } from "../../../lib/roomSightlines";

// The 3D room's look, built to the reference interior: a cool blue-grey shell (walls a
// shade darker than the near-white floor), a glossy white table, brown leather chairs
// on polished five-star bases, a white credenza under the displays, and a plant in a
// corner. Lit as a studio cutaway and drawn with hairline edges, so it reads as an
// architectural illustration rather than a toy model.

export const PALETTE = {
  // Shell.
  wall: 0x9fa8b5,
  wallFeature: 0x939cab,
  floor: 0xe7e9ec,
  ceiling: 0xe3e6e9,
  skirting: 0xdfe2e6,
  // Table and casework.
  tableWhite: 0xf6f7f8,
  tableEdge: 0xe6e8eb,
  casework: 0xf2f3f5,
  caseworkShadow: 0xd2d5da,
  baseGrey: 0xdcdee2,
  // Leather seating.
  leather: 0x6b4733,
  leatherDark: 0x56392c,
  // Metal.
  chrome: 0xc8ccd1,
  castor: 0x6f7479,
  // Joinery and trim.
  doorWhite: 0xf0f1f3,
  frameGrey: 0xc6cacf,
  // Screens.
  screenBody: 0x16181b,
  blind: 0xf3f3f1,
  cove: 0xffffff,
  // Planting.
  pot: 0xf4f5f6,
  soil: 0x4a443c,
  leaf: 0x3f7a4a,
  leafDark: 0x2f5c38,
};

// Every wall is the cool blue-grey; the display wall is a shade deeper.
// Matt emulsion, not eggshell. Roughness in the 0.7s left a sheen that the environment
// map swept across a whole wall, and a wall that big catching a highlight is most of
// what reads as "reflective" — darkening it alone does not fix that.
export const WALL_MAIN = { color: PALETTE.wall, texture: "plaster", roughness: 0.92, relief: 2.5, reliefScale: 0.45 };
export const WALL_FEATURE = { color: PALETTE.wallFeature, texture: "plaster", roughness: 0.94, relief: 2.5, reliefScale: 0.45 };
// The floor the plan says, not one floor for everyone: a hardwood floor and a tiled one
// are nothing alike to stand in, and rendering both as pale resin contradicts a choice
// the user made on the Finishes step. `tile` is the real-world size of one repeat in
// metres, so boards stay board-sized whatever the room measures.
export const floorFinish = (type) => {
  switch (type) {
    case "Carpet":
      return { color: 0x9aa0a7, texture: "carpet", tile: 0.6, roughness: 0.95, relief: 4, reliefScale: 1 };
    case "Wood / Hardwood":
      // Satin-lacquered oak: warm, with the sheen broken up along the boards.
      return { color: 0x9c6a42, texture: "plank", tile: 1.2, roughness: 0.42, relief: 1.6, reliefScale: 0.32, polish: 0.4 };
    case "Vinyl / Laminate":
      // Wood-look vinyl: the same boards, flatter and more even — that evenness is
      // most of what tells vinyl from the timber it imitates.
      return { color: 0xb08a66, texture: "plank", tile: 1.3, roughness: 0.3, relief: 0.8, reliefScale: 0.16, polish: 0.5 };
    case "Tile":
      return { color: 0xe3e3e1, texture: "tile", tile: 1.2, roughness: 0.22, relief: 2.2, reliefScale: 0.4, polish: 0.45 };
    default:
      return { color: PALETTE.floor, texture: "concrete", tile: 2.5, roughness: 0.5, relief: 1.2, reliefScale: 0.25, polish: 0.35, metalness: 0.08 };
  }
};
export const ceilingColor = (type) => (type === "Exposed / Open Ceiling" ? 0x8e9094 : PALETTE.ceiling);
// How much the ceiling lifts itself. It is lit mostly by its own fittings, which the key
// light cannot reach, so it carries some self-glow — but at a third it read as a lit
// panel rather than a painted surface, and with the walls that pale the whole shell
// looked wet. Tone mapping at 1.4 lifts it again on top of this.
export const CEILING_GLOW = 0.12;
// Table tops are dark brown, and carry the grain or the stone the plan asked for. A
// white lacquered top was the old default for every material, which made the largest
// surface in the picture say nothing about the specification underneath it — and in a
// room this pale it also left the table merging into the floor. Dark is what separates
// it. Glass is the exception and the scene builds it itself, because transmission is a
// different material, not a different colour.
export const topFinish = (type) => {
  switch (type) {
    case "Solid Wood":
      // Walnut, oiled rather than lacquered: the deepest and the most open-grained.
      return { color: 0x45301f, texture: "wood", tile: 0.9, roughness: 0.36, relief: 2, reliefScale: 0.3, polish: 0.5 };
    case "Marble":
      // Dark brown stone, veined — emperador, not carrara, so the top stays dark.
      return { color: 0x4a362a, texture: "marble", tile: 1.6, roughness: 0.16, relief: 0.6, reliefScale: 0.1, polish: 0.6 };
    case "Laminate":
      // A printed wood-look board: the grain is there but the surface is dead flat.
      return { color: 0x60462f, texture: "wood", tile: 1.1, roughness: 0.42, relief: 0.7, reliefScale: 0.12, polish: 0.35 };
    default:
      // Wood veneer, and what an unspecified top gets: a lacquered leaf of dark walnut.
      return { color: 0x55392a, texture: "wood", tile: 1.3, roughness: 0.24, relief: 1.2, reliefScale: 0.2, polish: 0.5 };
  }
};

// --- room themes ------------------------------------------------------------------------

// A room should look like the kind of room it is. The same cool blue-grey shell on every
// plan makes a four-person focus booth and a forty-seat town hall read as the same space
// at two sizes, which is exactly what a planner shouldn't do — the picture is there to
// confirm the room, and the room's character is part of that.
//
// Which kind it is comes from the plan as it stands — seats, floor area, whether there is
// a table — not from the template that started it. Templates are a starting point people
// edit away from: a boardroom resized to seat four should stop looking like a boardroom,
// and a medium room grown to seat sixteen should start looking like one.
//
// Each theme moves only the shell and the seating: the walls, the display wall, and the
// leather. Floor, ceiling and table top stay whatever the plan's finishes say, because
// those are choices the user made on the Finishes step and the render must not contradict
// them.
const THEMES = {
  // Focus booth: small, warm and soft. Domestic greige with a dark acoustic-felt wall
  // behind the display (which is what these rooms really get, for the echo), and a grey
  // fabric task chair rather than executive leather.
  focus: { wall: 0xb3aca1, feature: 0x565049, leather: 0x6f737a, seam: 0x595d64, credenza: false },
  // The everyday meeting room: the reference interior, unchanged.
  meeting: { wall: PALETTE.wall, feature: PALETTE.wallFeature, leather: PALETTE.leather, seam: PALETTE.leatherDark, credenza: true },
  // Boardroom: warm taupe walls, a walnut display wall, and darker leather. Heavier and
  // more expensive-looking than the room next door, which is the point of a boardroom.
  boardroom: { wall: 0x9d9589, feature: 0x5b4334, leather: 0x4b3024, seam: 0x3a251c, credenza: true },
  // Town hall or training room: cooler and flatter, like a divisible function space. A
  // mid-slate display wall, dark fabric seating, and no credenza — the front of the room
  // is a stage, not casework.
  assembly: { wall: 0xafb4be, feature: 0x8a939f, leather: 0x474c54, seam: 0x383c43, credenza: false },
};

export function roomTheme({ room, seats, hasTable }) {
  const area = room.length * room.width;
  const key = !hasTable || seats >= 24
    ? "assembly"
    : seats <= 4 || area <= 10
      ? "focus"
      : seats >= 12 || area >= 40
        ? "boardroom"
        : "meeting";
  const theme = THEMES[key];
  return {
    key,
    wall: { ...WALL_MAIN, color: theme.wall },
    feature: { ...WALL_FEATURE, color: theme.feature },
    leather: theme.leather,
    seam: theme.seam,
    credenza: theme.credenza,
  };
}

const mat = (color, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.8, metalness: 0, ...extra });

// --- procedural textures ----------------------------------------------------------------
// Fine detail the material's colour tints: carpet speckle, a faint satin grain on
// plaster, and a leather pebble used as a roughness map. Made once per scene and
// repeated to real-world scale.

function canvasTexture(size, draw, linear = false) {
  const c = document.createElement("canvas");
  c.width = c.height = size;
  const g = c.getContext("2d");
  draw(g, size);
  const t = new THREE.CanvasTexture(c);
  // Roughness and normal data is read as numbers, not colour.
  t.colorSpace = linear ? THREE.NoColorSpace : THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  return t;
}
const rand = (seed) => {
  let s = seed;
  return () => ((s = (s * 16807) % 2147483647) / 2147483647);
};

// Textures whose values are read as data rather than colour.
const LINEAR = new Set(["leatherRough", "polish"]);

// Wood grain, shared by the table top and the board floors. Drawn in greys so the
// material's colour decides the species: the same streaks are walnut at 0x45301f and
// oak at 0x9c6a42. Every wave completes a whole number of cycles across the tile, or
// the grain breaks visibly at every repeat.
function grain(g, n, r) {
  g.fillStyle = "#efe9e2";
  g.fillRect(0, 0, n, n);
  for (let i = 0; i < 150; i++) {
    const y = r() * n;
    const dark = r() < 0.22;
    g.strokeStyle = dark
      ? `rgba(58,40,26,${0.1 + r() * 0.16})`
      : `rgba(120,96,74,${0.03 + r() * 0.06})`;
    g.lineWidth = dark ? 0.8 + r() * 1.8 : 0.6 + r() * 1.2;
    const cycles = 1 + Math.floor(r() * 2);
    const amp = 1 + r() * 3.5;
    const phase = r() * Math.PI * 2;
    g.beginPath();
    for (let x = 0; x <= n; x += 6) g.lineTo(x, y + Math.sin((x / n) * Math.PI * 2 * cycles + phase) * amp);
    g.stroke();
  }
}

const DRAW = {
  carpet: (g, n) => {
    const r = rand(7);
    g.fillStyle = "#e9e9e9";
    g.fillRect(0, 0, n, n);
    for (let i = 0; i < n * n * 0.18; i++) {
      const v = 200 + Math.floor(r() * 55);
      g.fillStyle = `rgb(${v},${v},${v})`;
      g.fillRect(r() * n, r() * n, 1.5, 1.5);
    }
    // A loose, woven ripple, like a textured loop pile.
    g.strokeStyle = "rgba(0,0,0,0.05)";
    for (let y = 0; y < n; y += 6) {
      g.beginPath();
      for (let x = 0; x <= n; x += 8) g.lineTo(x, y + Math.sin((x + y) * 0.2) * 2);
      g.stroke();
    }
  },
  // Polished concrete: a pale slab with soft cloudy mottling from the pour and a fine
  // scatter of aggregate. A floor is the largest single surface in the room, so a flat
  // fill is the first thing that gives the render away.
  concrete: (g, n) => {
    const r = rand(13);
    g.fillStyle = "#f1f1f1";
    g.fillRect(0, 0, n, n);
    for (let i = 0; i < 70; i++) {
      const x = r() * n, y = r() * n, rad = n * (0.05 + r() * 0.16);
      const grad = g.createRadialGradient(x, y, 0, x, y, rad);
      const tone = r() < 0.5 ? "0,0,0" : "255,255,255";
      grad.addColorStop(0, `rgba(${tone},${0.025 + r() * 0.03})`);
      grad.addColorStop(1, `rgba(${tone},0)`);
      g.fillStyle = grad;
      g.fillRect(x - rad, y - rad, rad * 2, rad * 2);
    }
    for (let i = 0; i < n * n * 0.03; i++) {
      const v = 200 + Math.floor(r() * 50);
      g.fillStyle = `rgba(${v},${v},${v},0.5)`;
      g.fillRect(r() * n, r() * n, 1, 1);
    }
  },
  // How burnished a surface is, as roughness: broad soft patches, so the key light
  // sweeps across a floor or a table top unevenly instead of returning one flat sheen.
  polish: (g, n) => {
    const r = rand(29);
    g.fillStyle = "#b4b4b4";
    g.fillRect(0, 0, n, n);
    for (let i = 0; i < 40; i++) {
      const x = r() * n, y = r() * n, rad = n * (0.1 + r() * 0.25);
      const grad = g.createRadialGradient(x, y, 0, x, y, rad);
      const v = r() < 0.5 ? 255 : 0;
      grad.addColorStop(0, `rgba(${v},${v},${v},0.16)`);
      grad.addColorStop(1, `rgba(${v},${v},${v},0)`);
      g.fillStyle = grad;
      g.fillRect(x - rad, y - rad, rad * 2, rad * 2);
    }
  },
  // A barely-there mottle: a fine grain, not blotches.
  plaster: (g, n) => {
    const r = rand(5);
    g.fillStyle = "#f2f2f2";
    g.fillRect(0, 0, n, n);
    for (let i = 0; i < n * n * 0.12; i++) {
      g.fillStyle = `rgba(${r() < 0.5 ? "0,0,0" : "255,255,255"},${0.01 + r() * 0.02})`;
      g.fillRect(r() * n, r() * n, 1 + r() * 2, 1 + r() * 2);
    }
  },
  // A continuous leaf of veneer or a solid top: grain, no joints.
  wood: (g, n) => grain(g, n, rand(41)),
  // The same grain cut into boards. One seam per band and one butt joint per board is
  // all that is drawn — repeated across the floor those become the whole board grid,
  // so the pattern costs four lines rather than one per board in the room.
  plank: (g, n) => {
    const r = rand(43);
    grain(g, n, r);
    const bands = 4;
    g.lineWidth = 1;
    for (let i = 0; i < bands; i++) {
      const y = (i * n) / bands;
      g.strokeStyle = "rgba(48,32,20,0.3)";
      g.beginPath();
      g.moveTo(0, y + 0.5);
      g.lineTo(n, y + 0.5);
      g.stroke();
      // The butt joint sits at a different point on each band, so the boards stagger
      // instead of lining up into one grid of squares.
      const x = Math.floor(((i * 2 + 1) / bands / 2) * n) + 0.5;
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x, y + n / bands);
      g.stroke();
    }
  },
  // Stone veining: faint wandering lines, darker than the slab, so the material's
  // colour can be pale carrara or dark emperador and the veins follow it. Each vein is
  // two waves of different frequency added together — one wave, however faint, reads as
  // a contour line on a map rather than a seam in rock.
  marble: (g, n) => {
    const r = rand(47);
    g.fillStyle = "#f3f2f0";
    g.fillRect(0, 0, n, n);
    // Cloudy patches first: stone is not an even tone, and the veins sit in it.
    for (let i = 0; i < 24; i++) {
      const x = r() * n, y = r() * n, rad = n * (0.08 + r() * 0.2);
      const grad = g.createRadialGradient(x, y, 0, x, y, rad);
      const tone = r() < 0.5 ? "0,0,0" : "255,255,255";
      grad.addColorStop(0, `rgba(${tone},${0.02 + r() * 0.03})`);
      grad.addColorStop(1, `rgba(${tone},0)`);
      g.fillStyle = grad;
      g.fillRect(x - rad, y - rad, rad * 2, rad * 2);
    }
    for (let i = 0; i < 16; i++) {
      const y = r() * n;
      const hair = r() < 0.55;
      g.strokeStyle = `rgba(78,72,64,${hair ? 0.04 + r() * 0.05 : 0.08 + r() * 0.08})`;
      g.lineWidth = hair ? 0.4 + r() * 0.5 : 0.8 + r() * 1.1;
      const a1 = n * (0.015 + r() * 0.045);
      const k1 = 1 + Math.floor(r() * 2);
      const p1 = r() * Math.PI * 2;
      const a2 = n * (0.008 + r() * 0.022);
      const k2 = 3 + Math.floor(r() * 4);
      const p2 = r() * Math.PI * 2;
      g.beginPath();
      for (let x = 0; x <= n; x += 3) {
        const u = (x / n) * Math.PI * 2;
        g.lineTo(x, y + Math.sin(u * k1 + p1) * a1 + Math.sin(u * k2 + p2) * a2);
      }
      g.stroke();
    }
  },
  // Four tiles to the texture, each a slightly different tone: one tile per repeat
  // reads as a single square stamped across the floor, however good the grout is.
  tile: (g, n) => {
    const r = rand(53);
    const h = n / 2;
    for (let i = 0; i < 4; i++) {
      const v = 232 + Math.floor(r() * 18);
      g.fillStyle = `rgb(${v},${v},${v})`;
      g.fillRect((i % 2) * h, Math.floor(i / 2) * h, h, h);
    }
    for (let i = 0; i < n * n * 0.04; i++) {
      const v = r() < 0.5 ? 0 : 255;
      g.fillStyle = `rgba(${v},${v},${v},0.04)`;
      g.fillRect(r() * n, r() * n, 1 + r() * 2, 1 + r() * 2);
    }
    // Grout. The outer lines are half width at each edge, which the repeat joins back
    // into one line of the same weight as the inner ones.
    g.fillStyle = "rgba(90,88,84,0.5)";
    [0, h - 1, n - 1].forEach((p) => {
      g.fillRect(0, p, n, p === h - 1 ? 2 : 1);
      g.fillRect(p, 0, p === h - 1 ? 2 : 1, n);
    });
  },
  // Leather pebble, as roughness: mid-grey cells with slightly glossier creases
  // between them, so highlights break up across a seat instead of sheeting.
  leatherRough: (g, n) => {
    const r = rand(23);
    g.fillStyle = "#8a8a8a";
    g.fillRect(0, 0, n, n);
    for (let i = 0; i < 900; i++) {
      const x = r() * n, y = r() * n, rad = 2 + r() * 5;
      const grad = g.createRadialGradient(x, y, 0, x, y, rad);
      grad.addColorStop(0, `rgba(255,255,255,${0.12 + r() * 0.14})`);
      grad.addColorStop(1, "rgba(255,255,255,0)");
      g.fillStyle = grad;
      g.beginPath();
      g.arc(x, y, rad, 0, Math.PI * 2);
      g.fill();
    }
    g.strokeStyle = "rgba(0,0,0,0.16)";
    g.lineWidth = 1;
    for (let i = 0; i < 260; i++) {
      const x = r() * n, y = r() * n;
      g.beginPath();
      g.arc(x, y, 3 + r() * 6, r() * 6.28, r() * 6.28);
      g.stroke();
    }
  },
};

// Turns one of the DRAW patterns into a normal map by reading its luminance as height
// and taking the slope at each texel. Flat colour is most of what makes a procedural
// surface look painted on: with relief, plaster catches the key light across its grain,
// carpet gets a pile, and leather's pebble becomes something the light actually breaks
// over rather than a printed pattern.
function normalTexture(size, draw, strength) {
  const c = document.createElement("canvas");
  c.width = c.height = size;
  const g = c.getContext("2d");
  draw(g, size);
  const src = g.getImageData(0, 0, size, size).data;
  const out = g.createImageData(size, size);
  // Wraps at the edges, so a tiled surface has no seam running through it.
  const height = (x, y) => {
    const i = (((y + size) % size) * size + ((x + size) % size)) * 4;
    return (src[i] * 0.299 + src[i + 1] * 0.587 + src[i + 2] * 0.114) / 255;
  };
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const dx = (height(x - 1, y) - height(x + 1, y)) * strength;
      const dy = (height(x, y - 1) - height(x, y + 1)) * strength;
      const len = Math.hypot(dx, dy, 1);
      const i = (y * size + x) * 4;
      out.data[i] = ((dx / len) * 0.5 + 0.5) * 255;
      out.data[i + 1] = ((dy / len) * 0.5 + 0.5) * 255;
      out.data[i + 2] = (1 / len) * 0.5 * 255 + 127.5;
      out.data[i + 3] = 255;
    }
  }
  g.putImageData(out, 0, 0);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.NoColorSpace; // slopes, not colour
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  return t;
}

// The studio sweep the room is photographed against: near-white at the top falling to a
// cool grey, so the white casework has something to sit against.
export function backdropTexture() {
  const c = document.createElement("canvas");
  c.width = 4;
  c.height = 256;
  const g = c.getContext("2d");
  const grad = g.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, "#fbfcfd");
  grad.addColorStop(0.55, "#eef1f4");
  grad.addColorStop(1, "#dde2e8");
  g.fillStyle = grad;
  g.fillRect(0, 0, 4, 256);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// A kit of materials for one scene; `dispose` frees their textures.
export function createStyleKit() {
  const textures = {};
  const texture = (kind, repeatX = 1, repeatY = 1) => {
    const base = textures[kind] || (textures[kind] = canvasTexture(256, DRAW[kind], LINEAR.has(kind)));
    const t = base.clone();
    t.needsUpdate = true;
    t.repeat.set(repeatX, repeatY);
    const clones = textures[`${kind}-clones`] || (textures[`${kind}-clones`] = []);
    clones.push(t);
    return t;
  };
  // Normal maps are cached by kind and strength, then cloned per repeat like the colour
  // maps, so one scene builds each pattern's relief once.
  const normals = {};
  const normal = (kind, repeatX = 1, repeatY = 1, strength = 1) => {
    const key = `${kind}@${strength}`;
    const base = normals[key] || (normals[key] = normalTexture(256, DRAW[kind], strength));
    const t = base.clone();
    t.needsUpdate = true;
    t.repeat.set(repeatX, repeatY);
    (normals[`${key}-clones`] = normals[`${key}-clones`] || []).push(t);
    return t;
  };
  const finish = (spec, repeatX, repeatY, extra = {}) =>
    mat(spec.color, {
      map: spec.texture ? texture(spec.texture, repeatX, repeatY) : null,
      roughness: spec.roughness ?? 0.8,
      ...(spec.texture && spec.relief
        ? { normalMap: normal(spec.texture, repeatX, repeatY, spec.relief), normalScale: new THREE.Vector2(spec.reliefScale ?? 1, spec.reliefScale ?? 1) }
        : {}),
      // Roughness is scaled by the map rather than set by it, so `roughness` stays the
      // surface's character and the map only says where it is more or less burnished.
      ...(spec.polish ? { roughnessMap: texture("polish", repeatX * spec.polish, repeatY * spec.polish) } : {}),
      ...extra,
    });
  // Brown leather: a little clearcoat for the soft sheen along a seat's roll, broken
  // up by the pebble so the highlight never sheets flat across the whole cushion.
  const leather = (color = PALETTE.leather) =>
    new THREE.MeshPhysicalMaterial({
      color,
      roughness: 0.62,
      roughnessMap: texture("leatherRough", 3, 3),
      normalMap: normal("leatherRough", 3, 3, 1.6),
      normalScale: new THREE.Vector2(0.5, 0.5),
      metalness: 0,
      clearcoat: 0.35,
      clearcoatRoughness: 0.55,
      sheen: 0.25,
      sheenColor: new THREE.Color(0xd8b49a),
    });
  return {
    texture,
    normal,
    finish,
    leather,
    dispose() {
      Object.values(textures).flat().forEach((t) => t.dispose());
      Object.values(normals).flat().forEach((t) => t.dispose());
    },
  };
}

// --- shared geometry helpers -------------------------------------------------------------

// A rounded slab, extruded along +z and centred on the origin.
export function roundedBox(w, h, d, r, bevel = 0.012) {
  const shape = new THREE.Shape();
  const k = Math.min(r, w / 2 - 0.001, h / 2 - 0.001);
  shape.moveTo(-w / 2 + k, -h / 2);
  shape.lineTo(w / 2 - k, -h / 2);
  shape.quadraticCurveTo(w / 2, -h / 2, w / 2, -h / 2 + k);
  shape.lineTo(w / 2, h / 2 - k);
  shape.quadraticCurveTo(w / 2, h / 2, w / 2 - k, h / 2);
  shape.lineTo(-w / 2 + k, h / 2);
  shape.quadraticCurveTo(-w / 2, h / 2, -w / 2, h / 2 - k);
  shape.lineTo(-w / 2, -h / 2 + k);
  shape.quadraticCurveTo(-w / 2, -h / 2, -w / 2 + k, -h / 2);
  const g = new THREE.ExtrudeGeometry(shape, {
    depth: d - bevel * 2,
    bevelEnabled: bevel > 0,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 3,
    curveSegments: 10,
  });
  g.translate(0, 0, -(d - bevel * 2) / 2);
  return g;
}

// --- furniture -------------------------------------------------------------------------

// Bends a flat panel around a vertical axis, so a cushion wraps its sitter instead of
// standing there as a plank — the one thing that most gives a procedural chair away.
// The centre of curvature sits at local z = -radius, so the panel's edges come forward
// toward -z, and a vertex's thickness offset is carried along the arc's own normal
// rather than squashed, which keeps the cushion an even depth all the way round.
function wrapPanel(geometry, radius) {
  const p = geometry.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const t = p.getX(i) / radius;
    const r = radius + p.getZ(i);
    p.setX(i, r * Math.sin(t));
    p.setZ(i, r * Math.cos(t) - radius);
  }
  p.needsUpdate = true;
  geometry.computeVertexNormals();
  return geometry;
}

// Rolls the front edge of a seat cushion down — the "waterfall" that stops a seat
// reading as a flat board, and what a real one has so it doesn't cut behind the knees.
// `front` is the local +y edge; the roll eases in over the last third so the middle of
// the cushion stays flat to sit on.
function waterfallEdge(geometry, depth, drop) {
  const p = geometry.attributes.position;
  const from = depth / 2 - depth * 0.33;
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i);
    if (y <= from) continue;
    const k = (y - from) / (depth / 2 - from);
    p.setZ(i, p.getZ(i) - drop * k * k);
  }
  p.needsUpdate = true;
  geometry.computeVertexNormals();
  return geometry;
}

// The conference chair from the reference: a curved brown-leather back on a polished
// spine, a contoured seat with a rolled front, swept arms, and a five-star base on
// castors. Built facing -z (its sitter's way).
export function officeChair(materials) {
  const group = new THREE.Group();
  const seatY = HEIGHTS.chairSeat;
  const add = (mesh, upholstered = false) => {
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    if (upholstered) mesh.userData.upholstery = true;
    group.add(mesh);
    return mesh;
  };

  // Seat: dished side to side and rolled off at the front. Laid flat, its own y becomes
  // the room's depth and its own z becomes up, so the dish and the roll are both
  // applied before it is turned.
  const SEAT_W = 0.5, SEAT_D = 0.47, SEAT_T = 0.1;
  const seatGeo = waterfallEdge(wrapPanel(roundedBox(SEAT_W, SEAT_D, SEAT_T, 0.08), 1.1), SEAT_D, 0.045);
  const seat = add(new THREE.Mesh(seatGeo, materials.chair), true);
  seat.rotation.x = -Math.PI / 2;
  seat.position.set(0, seatY, -0.015);

  // Back: a curved shell, reclined, and lifted clear of the seat the way a real task
  // chair is — the gap at the small of the back is most of what reads as "a chair"
  // rather than two slabs stacked together.
  const BACK_W = 0.47, BACK_H = 0.56;
  const backGeo = wrapPanel(roundedBox(BACK_W, BACK_H, 0.095, 0.1), 0.62);
  const back = add(new THREE.Mesh(backGeo, materials.chair), true);
  back.position.set(0, seatY + 0.44, 0.215);
  back.rotation.x = -0.17;
  // The stitched seam down the middle of the back panel, sunk into the cushion.
  const seam = add(new THREE.Mesh(new THREE.BoxGeometry(0.01, BACK_H - 0.12, 0.012), materials.chairSeam));
  seam.position.set(0, seatY + 0.44, 0.167);
  seam.rotation.x = -0.17;
  seam.userData.outline = false;
  // The polished spine that carries the back down to the seat across that gap.
  const spine = add(new THREE.Mesh(roundedBox(0.09, 0.34, 0.03, 0.04), materials.chairBase));
  spine.position.set(0, seatY + 0.16, 0.26);
  spine.rotation.x = -0.17;

  // Arms: one swept tube from the seat side, up and forward, then curling down at the
  // tip, with a leather pad along the top. A single swept path reads as one made part,
  // where the old post-and-quarter-ring read as two loose pieces.
  [-1, 1].forEach((side) => {
    const path = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 0.245, seatY - 0.015, 0.145),
      new THREE.Vector3(side * 0.285, seatY + 0.1, 0.115),
      new THREE.Vector3(side * 0.285, seatY + 0.2, 0.02),
      new THREE.Vector3(side * 0.268, seatY + 0.205, -0.12),
      new THREE.Vector3(side * 0.252, seatY + 0.15, -0.185),
    ]);
    const arm = add(new THREE.Mesh(new THREE.TubeGeometry(path, 26, 0.016, 10, false), materials.chairBase));
    arm.userData.outline = false;
    const pad = add(new THREE.Mesh(roundedBox(0.055, 0.24, 0.028, 0.014), materials.chair), true);
    pad.position.set(side * 0.278, seatY + 0.218, -0.035);
    pad.rotation.x = Math.PI / 2;
  });

  // Gas lift, then a five-star base: each arm tapers toward its castor, which is how a
  // real one is cast and what stops the base reading as five identical sticks.
  const lift = add(new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.034, seatY - 0.14, 16), materials.chairBase));
  lift.position.y = (seatY - 0.14) / 2 + 0.1;
  const shroud = add(new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.045, 0.05, 16), materials.chairBase));
  shroud.position.y = 0.1;
  for (let i = 0; i < 5; i++) {
    const a = (i * Math.PI * 2) / 5;
    // A four-sided cylinder is a tapered box; flattened on one axis and tipped over, it
    // is a cast star arm, thick at the hub and slim at the castor.
    const armGeo = new THREE.CylinderGeometry(0.016, 0.032, 0.3, 4).scale(1, 1, 0.5);
    const leg = add(new THREE.Mesh(armGeo, materials.chairBase));
    leg.rotation.set(Math.PI / 2, 0, 0);
    leg.rotateOnWorldAxis(new THREE.Vector3(0, 1, 0), a);
    leg.position.set(Math.sin(a) * 0.16, 0.08, Math.cos(a) * 0.16);
    // Castor: a housing on the arm's end with the wheel hung under it, rather than a
    // bare disc sitting on the floor.
    const housing = add(new THREE.Mesh(new THREE.CylinderGeometry(0.019, 0.019, 0.035, 10), materials.chairBase));
    housing.position.set(Math.sin(a) * 0.3, 0.062, Math.cos(a) * 0.3);
    housing.userData.outline = false;
    const wheel = add(new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.017, 16), materials.castor));
    wheel.rotation.z = Math.PI / 2;
    wheel.rotation.y = -a;
    wheel.position.set(Math.sin(a) * 0.3, 0.03, Math.cos(a) * 0.3);
    wheel.userData.outline = false;
  }
  return group;
}

// A table's base, in plan coordinates relative to the table group's centre: a white
// panel leg under long tables, a round pedestal under pods, slim legs under desks.
export function tableBase(kind, dims, materials) {
  const h = HEIGHTS.table - 0.06;
  const g = new THREE.Group();
  const add = (mesh, x, z, rotY = 0) => {
    mesh.position.set(x, h / 2, z);
    mesh.rotation.y = rotY;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    g.add(mesh);
  };
  if (kind === "slab") {
    const { x, y, w, d } = dims;
    const long = w >= d;
    // A pair of panel legs set in from the ends, as the reference table has, rather
    // than one full-length slab: the floor stays visible under the table. Each is thin
    // along the table's length and deep across it. roundedBox extrudes on z, so its
    // width is already x and its height y — no rotation.
    const thin = 0.09;
    const deep = Math.max(0.3, (long ? d : w) * 0.62);
    const inset = (long ? w : d) * 0.26;
    [-1, 1].forEach((s) => {
      const leg = new THREE.Mesh(roundedBox(long ? thin : deep, h, long ? deep : thin, 0.015), materials.base);
      add(leg, x + (long ? s * inset : 0), y + (long ? 0 : s * inset));
    });
  } else if (kind === "pedestal") {
    const { x, y, r } = dims;
    add(new THREE.Mesh(new THREE.CylinderGeometry(Math.min(0.1, r * 0.3), Math.min(0.1, r * 0.3), h, 20), materials.base), x, y);
    const foot = new THREE.Mesh(new THREE.CylinderGeometry(Math.min(0.32, r * 0.7), Math.min(0.34, r * 0.72), 0.03, 28), materials.base);
    foot.position.set(x, 0.015, y);
    g.add(foot);
  } else {
    dims.points.forEach((p) => add(new THREE.Mesh(new THREE.BoxGeometry(0.04, h, 0.04), materials.chairBase), p.x, p.y));
  }
  return g;
}

// --- casework and props ------------------------------------------------------------------

// The low white credenza that runs under the displays: a plinth-free cabinet in equal
// bays, each with a shadow-gap pull. Built centred on the origin, face toward -z.
export function credenza(width, materials) {
  const g = new THREE.Group();
  const h = 0.56, d = 0.45;
  const body = new THREE.Mesh(roundedBox(width, h, d, 0.012), materials.casework);
  body.position.y = h / 2;
  body.castShadow = true;
  body.receiveShadow = true;
  g.add(body);
  // Door fronts, proud of the carcass with a shadow gap between them.
  const bays = Math.max(2, Math.round(width / 0.75));
  const bay = width / bays;
  for (let i = 0; i < bays; i++) {
    const front = new THREE.Mesh(roundedBox(bay - 0.012, h - 0.05, 0.02, 0.006, 0.004), materials.casework);
    front.position.set(-width / 2 + (i + 0.5) * bay, h / 2, -d / 2 - 0.009);
    front.castShadow = true;
    g.add(front);
    const pull = new THREE.Mesh(new THREE.BoxGeometry(bay * 0.5, 0.012, 0.01), materials.caseworkShadow);
    pull.position.set(-width / 2 + (i + 0.5) * bay, h - 0.07, -d / 2 - 0.02);
    pull.userData.outline = false;
    g.add(pull);
  }
  // A recessed toe so it reads as sitting on the floor, not floating.
  const toe = new THREE.Mesh(new THREE.BoxGeometry(width - 0.06, 0.04, d - 0.06), materials.caseworkShadow);
  toe.position.y = 0.02;
  toe.userData.outline = false;
  g.add(toe);
  return g;
}

// The corner plant: a tall, narrow planter and a spray of broad leaves on upright stems,
// like the bird-of-paradise in the reference. Built standing on y = 0.
//
// Deliberately slim. A plant wide enough to be a feature is a plant that reads as
// furniture in the corner of a room already carrying a table, chairs and devices — and
// the corner it lands in is chosen for being clear, so a wide spray crowds the one bit
// of free floor the layout has. It gains the height it loses in width.
export function pottedPlant(materials) {
  const g = new THREE.Group();
  const potH = 0.46;
  const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.145, 0.105, potH, 24, 1, true), materials.pot);
  pot.position.y = potH / 2;
  pot.material.side = THREE.DoubleSide;
  pot.castShadow = true;
  pot.receiveShadow = true;
  g.add(pot);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.145, 0.01, 8, 24), materials.pot);
  rim.rotation.x = Math.PI / 2;
  rim.position.y = potH;
  g.add(rim);
  const soil = new THREE.Mesh(new THREE.CircleGeometry(0.138, 24), materials.soil);
  soil.rotation.x = -Math.PI / 2;
  soil.position.y = potH - 0.04;
  soil.userData.outline = false;
  g.add(soil);

  // One leaf: a pointed ellipse on a stem, bowed along its length so it catches light
  // rather than reading as a flat cut-out.
  const leafShape = new THREE.Shape();
  leafShape.moveTo(0, 0);
  leafShape.bezierCurveTo(0.11, 0.18, 0.1, 0.46, 0, 0.6);
  leafShape.bezierCurveTo(-0.1, 0.46, -0.11, 0.18, 0, 0);
  const leafGeo = new THREE.ShapeGeometry(leafShape, 16);
  // Bow it: push the middle of the blade forward, taper the curl toward the tip.
  const p = leafGeo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i);
    p.setZ(i, (1 - Math.abs(x) / 0.12) * 0.035 + Math.sin((y / 0.6) * Math.PI) * 0.02);
  }
  leafGeo.computeVertexNormals();

  const r = rand(31);
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2 + r() * 0.4;
    // Stems lean out barely a third of what they did: the spray stays inside roughly a
    // 0.3m radius, about the planter's own footprint plus a blade.
    const lean = 0.1 + r() * 0.2;
    const len = 0.56 + r() * 0.44;
    const stemTop = new THREE.Vector3(Math.sin(a) * lean * 0.55, potH + 0.2 + len * 0.78, Math.cos(a) * lean * 0.55);
    const stemBase = new THREE.Vector3(Math.sin(a) * 0.035, potH - 0.03, Math.cos(a) * 0.035);
    const stem = new THREE.Mesh(
      new THREE.CylinderGeometry(0.006, 0.011, stemBase.distanceTo(stemTop), 7),
      materials.leafDark
    );
    stem.position.copy(stemBase.clone().lerp(stemTop, 0.5));
    stem.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), stemTop.clone().sub(stemBase).normalize());
    stem.castShadow = true;
    stem.userData.outline = false;
    g.add(stem);
    const leaf = new THREE.Mesh(leafGeo.clone(), i % 3 === 0 ? materials.leafDark : materials.leaf);
    leaf.scale.set(0.62 + r() * 0.2, 0.9 + r() * 0.45, 0.72 + r() * 0.3);
    leaf.position.copy(stemTop);
    leaf.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), stemTop.clone().sub(stemBase).normalize());
    leaf.rotateY(r() * Math.PI);
    leaf.castShadow = true;
    leaf.userData.outline = false;
    g.add(leaf);
  }
  return g;
}

// --- walls and ceiling -----------------------------------------------------------------

// Floor-to-ceiling glazing: brushed grey mullions and rails, white roller blinds part
// way down, and a hazy skyline beyond. The wall itself is swapped for glass.
export function glazing(wall, room, kit) {
  const g = new THREE.Group();
  const frame = mat(0xb9bcc0, { roughness: 0.35, metalness: 0.5 });
  const bays = Math.max(2, Math.round(wall.length / 1.4));
  const bay = wall.length / bays;
  const at = (a, y, out = 0) => wall.centre.clone().addScaledVector(wall.along, a).addScaledVector(wall.inward, -out).setY(y);
  const facing = Math.atan2(wall.inward.x, wall.inward.z);
  for (let i = 0; i <= bays; i++) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(0.06, room.height, 0.1), frame);
    m.position.copy(at(-wall.length / 2 + i * bay, room.height / 2, 0.05));
    m.rotation.y = facing;
    g.add(m);
  }
  [0.05, room.height - 0.05].forEach((y) => {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(wall.length, 0.1, 0.1), frame);
    rail.position.copy(at(0, y, 0.05));
    rail.rotation.y = facing;
    g.add(rail);
  });
  // Blinds: each bay's shade drawn down to a slightly different height.
  const linen = mat(PALETTE.blind, { roughness: 1, transparent: true, opacity: 0.93, side: THREE.DoubleSide });
  const r = rand(9);
  for (let i = 0; i < bays; i++) {
    const drop = room.height * (0.3 + r() * 0.12);
    const shade = new THREE.Mesh(new THREE.PlaneGeometry(bay - 0.08, drop), linen);
    shade.position.copy(at(-wall.length / 2 + (i + 0.5) * bay, room.height - 0.1 - drop / 2, -0.04));
    shade.rotation.y = facing;
    g.add(shade);
    const bar = new THREE.Mesh(new THREE.BoxGeometry(bay - 0.08, 0.025, 0.025), frame);
    bar.position.copy(at(-wall.length / 2 + (i + 0.5) * bay, room.height - 0.1 - drop, -0.04));
    bar.rotation.y = facing;
    g.add(bar);
  }
  // The view: a pale sky with a hazy city skyline, well beyond the glass.
  const sky = kit.texture("sky");
  // Tall enough that looking down through the glass still meets it.
  const view = new THREE.Mesh(new THREE.PlaneGeometry(wall.length * 5, room.height * 7), new THREE.MeshBasicMaterial({ map: sky, toneMapped: false }));
  view.position.copy(at(0, room.height * 0.3, 7));
  view.rotation.y = facing;
  view.userData.outline = false;
  g.add(view);
  return g;
}

DRAW.sky = (g, n) => {
  const grad = g.createLinearGradient(0, 0, 0, n);
  grad.addColorStop(0, "#c9d8e4");
  grad.addColorStop(0.45, "#eef0ec");
  grad.addColorStop(1, "#dcd8cc");
  g.fillStyle = grad;
  g.fillRect(0, 0, n, n);
  const r = rand(17);
  for (let x = 0; x < n; ) {
    const w = 6 + r() * 16;
    const h = n * (0.08 + r() * (r() < 0.12 ? 0.4 : 0.16));
    g.fillStyle = `rgba(150,160,170,${0.35 + r() * 0.25})`;
    g.fillRect(x, n * 0.5 - h * 0.6, w, h * 0.6 + n * 0.08);
    x += w + r() * 4;
  }
  g.fillStyle = "rgba(176,188,158,0.8)";
  g.fillRect(0, n * 0.56, n, n * 0.44);
};

// The ceiling's soft glow: a cove of hidden LED strip round the room's edge and a
// grid of pin downlights. Added to the ceiling group, so it hides with it.
export function ceilingLights(room, ceilingGroup) {
  const cove = new THREE.MeshBasicMaterial({ color: PALETTE.cove });
  const band = 0.05;
  const inset = 0.02;
  const y = room.height - 0.012;
  const strip = (w, d, x, z) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), cove);
    m.rotation.x = Math.PI / 2;
    m.position.set(x, y, z);
    m.userData.outline = false;
    ceilingGroup.add(m);
  };
  const hx = room.length / 2 - inset - band / 2, hz = room.width / 2 - inset - band / 2;
  strip(room.length - inset * 2, band, 0, -hz);
  strip(room.length - inset * 2, band, 0, hz);
  strip(band, room.width - inset * 2, -hx, 0);
  strip(band, room.width - inset * 2, hx, 0);
  const pin = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const nx = Math.max(1, Math.round(room.length / 1.8)), nz = Math.max(1, Math.round(room.width / 1.8));
  for (let i = 0; i < nx; i++) {
    for (let j = 0; j < nz; j++) {
      const d = new THREE.Mesh(new THREE.CircleGeometry(0.045, 16), pin);
      d.rotation.x = Math.PI / 2;
      d.position.set(-room.length / 2 + ((i + 0.5) * room.length) / nx, room.height - 0.004, -room.width / 2 + ((j + 0.5) * room.width) / nz);
      d.userData.outline = false;
      ceilingGroup.add(d);
    }
  }
}
