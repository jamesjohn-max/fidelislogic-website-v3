import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { FBXLoader } from "three/examples/jsm/loaders/FBXLoader.js";
import { clone as cloneRigged } from "three/examples/jsm/utils/SkeletonUtils.js";
import { HEIGHTS } from "../../../lib/roomSightlines";

// Seated people loaded from rigged characters, instead of built from primitives
// (buildPerson.js, which is the fallback whenever these fail to load).
//
// The characters live in public/models — see the README there for what they are and
// where they came from. They are fetched only when the 3D view opens, so no other page
// pays for them, and the planner still draws its figures immediately while they arrive.

// The cast, comma-separated. One character is a room of identical twins however good the
// model is, so the seats are dealt from this list in order — which is why it reads
// alternately: man, woman, formal, business casual, so a room of any size is mixed
// without anyone having to pick. Faces differ because the characters differ; there is no
// way to vary a face within one model, so the number of distinct faces in a room is the
// number of entries here.
const CAST = [
  "/models/business-male-01.fbx", // charcoal suit, red tie
  "/models/adult-female-15.fbx", // blue blouse, dark skirt
  "/models/business-male-06.fbx", // white shirt, no jacket
  "/models/business-female-01.fbx", // black trouser suit
  "/models/adult-male-03.fbx", // tweed jacket, older
  "/models/business-female-03.fbx", // tan jacket and skirt
  "/models/business-male-05.fbx", // dark suit, open collar
  "/models/adult-female-09.fbx", // long cardigan, trousers
  "/models/adult-male-08.fbx", // light shirt, dark trousers
  "/models/adult-female-02.fbx", // cream knit, grey skirt
];

export const PEOPLE_MODEL_URLS = (process.env.REACT_APP_ROOM_PEOPLE_MODEL || CAST.join(","))
  .split(",")
  .map((s) => s.trim())
  .filter(Boolean);

// From the top of the neck to the middle of the skull, in metres. The rig's head bone
// sits at the base of the skull; the sightline maths measures the head's centre.
const SKULL_RISE = 0.1;
// Where a seated person's hips are, matching the procedural figures.
const HIP_HEIGHT = HEIGHTS.chairSeat + 0.1;
// How far forward of the seat's own point the figure sits, in metres.
const SIT_FORWARD = 0.06;

// On by default: the people are most of what a client sees in a picture of their own
// boardroom. `?people=procedural` on the URL, or REACT_APP_ROOM_PEOPLE=procedural, goes
// back to the figures built from primitives — which is also what happens by itself if
// the characters fail to load.
export function gltfPeopleRequested() {
  let asked = null;
  try {
    asked = new URLSearchParams(window.location.search).get("people");
  } catch {
    asked = null;
  }
  if (asked) return asked === "gltf";
  return process.env.REACT_APP_ROOM_PEOPLE !== "procedural";
}

// --- finding the rig ---------------------------------------------------------------------

// Bone names as the common rigs write them. Mixamo prefixes every bone with
// "mixamorig:", Ready Player Me uses the same names without it, Blender rigs tend to use
// a dot or underscore separator, and sample assets use whatever their author typed.
// Matching is on letters and digits only, lower-cased, so all of those land on one key —
// and the digits have to stay, because some rigs number a chain instead of naming it.
const boneKey = (name) => name.toLowerCase().replace(/^mixamorig:?/, "").replace(/[^a-z0-9]/g, "");

// Three conventions are covered: Mixamo / Ready Player Me (leftupleg, spine2), the 3ds
// Max Biped that the Rocketbox avatars use (bip01lthigh, bip01spine2), and the numbered
// chains of the glTF sample characters (legjointl1).
const BONES = {
  hips: ["hips", "pelvis", "bip01pelvis", "skeletontorsojoint1"],
  spine: ["spine", "spine01", "bip01spine", "skeletontorsojoint2"],
  chest: ["spine2", "spine1", "chest", "spine02", "bip01spine2", "bip01spine1", "torsojoint3"],
  neck: ["neck", "bip01neck", "skeletonneckjoint1"],
  head: ["head", "bip01head", "skeletonneckjoint2"],
  leftThigh: ["leftupleg", "thighl", "leftthigh", "bip01lthigh", "legjointl1"],
  rightThigh: ["rightupleg", "thighr", "rightthigh", "bip01rthigh", "legjointr1"],
  leftShin: ["leftleg", "shinl", "leftcalf", "bip01lcalf", "legjointl2"],
  rightShin: ["rightleg", "shinr", "rightcalf", "bip01rcalf", "legjointr2"],
  leftFoot: ["leftfoot", "footl", "bip01lfoot", "legjointl3"],
  rightFoot: ["rightfoot", "footr", "bip01rfoot", "legjointr3"],
  leftToe: ["lefttoebase", "toel", "bip01ltoe0", "legjointl5"],
  rightToe: ["righttoebase", "toer", "bip01rtoe0", "legjointr5"],
  leftArm: ["leftarm", "upperarml", "leftupperarm", "bip01lupperarm", "skeletonarmjointl4"],
  rightArm: ["rightarm", "upperarmr", "rightupperarm", "bip01rupperarm", "skeletonarmjointr"],
  leftForearm: ["leftforearm", "lowerarml", "leftlowerarm", "bip01lforearm", "skeletonarmjointl3"],
  rightForearm: ["rightforearm", "lowerarmr", "rightlowerarm", "bip01rforearm", "skeletonarmjointr2"],
  leftHand: ["lefthand", "handl", "bip01lhand", "skeletonarmjointl2"],
  rightHand: ["righthand", "handr", "bip01rhand", "skeletonarmjointr3"],
};

function findBones(root) {
  const byKey = new Map();
  root.traverse((o) => {
    if (o.isBone) byKey.set(boneKey(o.name), o);
  });
  const found = {};
  Object.entries(BONES).forEach(([slot, names]) => {
    const name = names.find((n) => byKey.has(n));
    if (name) found[slot] = byKey.get(name);
  });
  return found;
}

// --- posing ------------------------------------------------------------------------------

// The seated pose, as the direction each limb should point in the room's own axes, with
// the figure facing -z (the way every seat in this scene faces) and +y up.
//
// Directions, not angles. A bone's rotation only means something next to the rest pose
// and bone axes of the rig it came from — Mixamo runs its bones down local Y, the glTF
// sample characters run them down local X, and a table of euler offsets tuned against
// one is nonsense against the other. Aiming a bone at a direction asks the question in
// the room's terms instead, and works on any rig whose bones can be identified at all.
const SEATED = [
  ["hips", "spine", [0, 1, 0.12]],
  ["spine", "chest", [0, 1, 0.1]],
  ["chest", "neck", [0, 1, 0.03]],
  ["neck", "head", [0, 1, -0.05]],
  ["leftThigh", "leftShin", [-0.22, -0.12, -0.97]],
  ["rightThigh", "rightShin", [0.22, -0.12, -0.97]],
  ["leftShin", "leftFoot", [-0.04, -0.98, 0.12]],
  ["rightShin", "rightFoot", [0.04, -0.98, 0.12]],
  ["leftFoot", "leftToe", [-0.06, -0.32, -0.94]],
  ["rightFoot", "rightToe", [0.06, -0.32, -0.94]],
  ["leftArm", "leftForearm", [-0.34, -0.92, -0.2]],
  ["rightArm", "rightForearm", [0.34, -0.92, -0.2]],
  ["leftForearm", "leftHand", [-0.12, -0.3, -0.95]],
  ["rightForearm", "rightHand", [0.12, -0.3, -0.95]],
];

// A hand in the lap instead of on the table: the upper arm hangs straighter and the
// forearm comes down across the thigh.
const LAP = {
  leftArm: [-0.28, -0.95, -0.12],
  rightArm: [0.28, -0.95, -0.12],
  leftForearm: [-0.1, -0.62, -0.78],
  rightForearm: [0.1, -0.62, -0.78],
};

const worldPosition = (o) => new THREE.Vector3().setFromMatrixPosition(o.matrixWorld);

// Turns `bone` so the segment running to `child` points along `dir` (world space).
function aim(bone, child, dir) {
  const from = worldPosition(child).sub(worldPosition(bone));
  if (from.lengthSq() < 1e-8) return;
  const q = new THREE.Quaternion().setFromUnitVectors(from.normalize(), dir.clone().normalize());
  const world = bone.getWorldQuaternion(new THREE.Quaternion());
  const parent = bone.parent.getWorldQuaternion(new THREE.Quaternion());
  bone.quaternion.copy(parent.invert().multiply(q).multiply(world));
  bone.updateMatrixWorld(true);
}

// Rotates `bone` about a world axis — for the head, which is a leaf on some rigs and so
// has no segment to aim.
function turn(bone, axis, angle) {
  const q = new THREE.Quaternion().setFromAxisAngle(axis, angle);
  const world = bone.getWorldQuaternion(new THREE.Quaternion());
  const parent = bone.parent.getWorldQuaternion(new THREE.Quaternion());
  bone.quaternion.copy(parent.invert().multiply(q).multiply(world));
  bone.updateMatrixWorld(true);
}

// A small repeatable random sequence per seat, so a figure's posture is its own but the
// same every time the scene is rebuilt.
function random(seed) {
  let t = (seed * 2654435761) >>> 0;
  return () => {
    t = (t + 0x6d2b79f5) >>> 0;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r = (r + Math.imul(r ^ (r >>> 7), 61 | r)) ^ r;
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

// --- loading -----------------------------------------------------------------------------

let pending = null;
let ready = null;

// The characters, but only if they are already here. The report's stills are rendered
// synchronously the moment someone presses Export, with nowhere to wait on a download —
// so they use the characters when the 3D view has already loaded them, and the
// procedural figures when it hasn't, rather than holding up the export.
export const peopleModelsIfLoaded = () => ready;

// Loads the characters once per page and hands the same scenes to every build. The
// caller keeps the procedural people if this rejects.
export function loadPeopleModels(urls = PEOPLE_MODEL_URLS) {
  if (!pending) {
    pending = Promise.allSettled(urls.map(loadOne)).then((results) => {
      results
        .filter((r) => r.status === "rejected")
        .forEach((r) => console.warn(`[room planner] ${r.reason.message}`));
      const models = results.filter((r) => r.status === "fulfilled").map((r) => r.value);
      if (!models.length) throw new Error(`no usable character in ${urls.join(", ")}`);
      ready = models;
      return models;
    });
  }
  return pending;
}

// A character's own textures, as its file asks for them. An FBX written by a modelling
// package carries the absolute Windows path of every texture on the artist's machine,
// pointing at formats no browser decodes (.tga here). Rather than editing the asset, the
// loader is told how to answer those requests: take the file's name, and look for the
// converted version beside the model (see scripts/build-people-textures.mjs). Anything
// not converted resolves to a flat stand-in instead of a 404 — a neutral normal, white
// for everything else — so a missing map costs detail, not the whole material.
const FLAT = {
  normal: "data:image/gif;base64,R0lGODlhAQABAPAAAICA/wAAACH5BAAAAAAALAAAAAABAAEAAAICRAEAOw==",
  white: "data:image/gif;base64,R0lGODlhAQABAPAAAP///wAAACH5BAAAAAAALAAAAAABAAEAAAICRAEAOw==",
};

function textureManager(base) {
  const manager = new THREE.LoadingManager();
  manager.setURLModifier((url) => {
    if (url.startsWith("data:") || !/\.(tga|bmp|psd|tif|tiff)$/i.test(url)) return url;
    const name = url.replace(/\\/g, "/").split("/").pop();
    if (/_color\./i.test(name)) return `${base}/textures/${name.replace(/\.[^.]+$/, ".jpg")}`;
    return /_normal\./i.test(name) ? FLAT.normal : FLAT.white;
  });
  return manager;
}

function loadOne(url) {
  const base = url.replace(/\/[^/]*$/, "");
  const loader = /\.fbx$/i.test(url)
    ? new FBXLoader(textureManager(base))
    : new GLTFLoader(textureManager(base));
  return loader.loadAsync(url).then((loaded) => {
    const source = loaded.scene || loaded;
    source.updateMatrixWorld(true);
    const bones = findBones(source);
    const missing = ["hips", "head", "leftArm", "rightArm"].filter((slot) => !bones[slot]);
    if (missing.length) {
      throw new Error(`${url}: no humanoid rig this can pose (missing ${missing.join(", ")}). Add its bone names to BONES in buildPersonGltf.js.`);
    }
    // Which way the character faces at rest. Taken from the line across its shoulders
    // rather than guessed: with +y up, a figure's forward is up × right, so measuring
    // one shoulder against the other gives the facing whatever the rig's own axes are.
    // An FBX arrives with the materials its modelling package used — Phong, lit by
    // nothing in particular. The room is lit by an environment map, so everything in it
    // has to answer to that; a Phong suit beside a PBR table is the one thing that would
    // give the character away as imported.
    source.traverse((o) => {
      if (!o.isMesh && !o.isSkinnedMesh) return;
      const list = Array.isArray(o.material) ? o.material : [o.material];
      const next = list.map((m) => {
        if (!m || m.isMeshStandardMaterial || m.isMeshPhysicalMaterial) return m;
        const standard = new THREE.MeshStandardMaterial({
          // Where there is a texture, the texture is the colour. Exporters routinely
          // leave a dark or black diffuse factor on a textured material because their
          // own renderer ignores it; multiplied in, it turns a face into a silhouette.
          color: m.map ? new THREE.Color(0xffffff) : m.color ? m.color.clone() : new THREE.Color(0xffffff),
          map: m.map || null,
          normalMap: m.normalMap || null,
          roughness: 0.78,
          metalness: 0,
          transparent: m.transparent,
          alphaTest: m.alphaTest,
          side: m.side,
        });
        m.dispose();
        return standard;
      });
      next.forEach((m) => {
        if (m.map) m.map.colorSpace = THREE.SRGBColorSpace;
      });
      o.material = Array.isArray(o.material) ? next : next[0];
    });

    const across = worldPosition(bones.rightArm).sub(worldPosition(bones.leftArm)).setY(0).normalize();
    const forward = new THREE.Vector3(0, 1, 0).cross(across);
    return { source, restYaw: Math.atan2(forward.x, forward.z) };
  });
}

// --- the kit -----------------------------------------------------------------------------

// What to do once the cast runs out. A room with more seats than characters has to
// repeat someone, and two people in the same clothes at the same table is the thing the
// eye catches first. Tinting what the model calls its clothing is the one variation
// available without another character: the texture keeps the weave and the folds, the
// colour changes. It is applied only to the repeats — the first time round, everyone
// wears what they were dressed in, which is the point of having a varied cast. Matching
// is on material name, which the common avatar exporters write in plain words.
const CLOTHING = /outfit|cloth|shirt|jacket|top|bottom|trouser|pant|dress|suit|skirt/i;
const TINTS = [0x39404a, 0x2f3d55, 0x9fb1c7, 0xe4e7ea, 0x6b6660, 0x53384a, 0x44555c, 0x8d9299];

export function createGltfPeopleKit(models) {
  // Materials tinted per seat. The clones share their textures with the source, so this
  // costs a material each, not a texture each — but they are this kit's to dispose.
  const tinted = [];
  // Clones share the model's geometry and materials, so a full town hall costs one
  // character's memory. The scene's own disposal has to leave them alone, which is what
  // userData.shared marks.
  const headProxyGeometry = new THREE.SphereGeometry(0.1, 16, 12);
  const headProxyMaterial = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false });

  function makePerson(index, { pose = "table", look = { yaw: 0, pitch: 0 } } = {}) {
    const rand = random(index + 1);
    const jitter = (amount) => (rand() - 0.5) * amount;
    const person = new THREE.Group();
    // Characters are dealt round the table rather than drawn at random. With two
    // characters a random draw gives a room of eight women and two men often enough to
    // notice, and the whole point of having more than one is that the room is mixed.
    const { source, restYaw } = models[(index + models.length) % models.length];
    const figure = cloneRigged(source);
    const bones = findBones(figure);

    // Face the way every seat in this room faces (-z) before anything is aimed, so the
    // pose directions below can be written in the room's axes rather than the rig's.
    figure.rotation.y = Math.PI - restYaw;
    figure.updateMatrixWorld(true);

    const lapSide = pose === "lap" ? "both" : rand() < 0.38 ? (rand() < 0.5 ? "left" : "right") : null;
    const inLap = (slot) => lapSide === "both" || (lapSide && slot.startsWith(lapSide));
    SEATED.forEach(([slot, childSlot, dir]) => {
      const bone = bones[slot];
      const child = bones[childSlot];
      if (!bone || !child) return;
      const target = inLap(slot) && LAP[slot] ? LAP[slot] : dir;
      // Every joint carries a degree or two of its own, so no two figures sit alike.
      aim(bone, child, new THREE.Vector3(target[0] + jitter(0.07), target[1] + jitter(0.05), target[2] + jitter(0.07)));
    });

    // The head turns toward what they are watching, like the procedural figures do.
    if (bones.head) {
      turn(bones.head, new THREE.Vector3(0, 1, 0), (-look.yaw * Math.PI) / 180 + jitter(0.1));
      turn(bones.head, new THREE.Vector3(1, 0, 0), (look.pitch * Math.PI) / 180 + jitter(0.06));
    }

    person.add(figure);
    person.updateMatrixWorld(true);

    // Fit the posed figure to the seat. Two points have to be right: the hips sit on the
    // chair, and the head's centre lands exactly where the sightline maths expects it —
    // every seated-view answer the planner gives (is a head in the way, does a camera
    // get this face) is measured from that one point. So the figure is scaled by the
    // torso length those two points imply, and everything else follows from it.
    const hips = worldPosition(bones.hips);
    const head = worldPosition(bones.head);
    const torso = Math.max(0.05, head.y - hips.y);
    const scale = (HEIGHTS.head - HIP_HEIGHT - SKULL_RISE) / torso;
    figure.scale.setScalar(scale);
    figure.position.y = HIP_HEIGHT - hips.y * scale;
    figure.updateMatrixWorld(true);
    // Then slide the figure so the head is over the seat's own axis, left to right, and
    // forward of it by a hand's width front to back. That forward sit is how people at a
    // table actually are, and it is what keeps the chair behind them legible — the
    // backrest and the gap at the small of the back stay visible instead of being filled
    // by the figure. The head's height, which is the part the sightline maths reads, is
    // untouched by this.
    const settled = worldPosition(bones.head);
    figure.position.x -= settled.x;
    figure.position.z -= settled.z + SIT_FORWARD;

    const jacket = new THREE.Color(TINTS[Math.floor(rand() * TINTS.length)]);
    const trousers = new THREE.Color(TINTS[Math.floor(rand() * TINTS.length)]);
    const repeat = index >= models.length;
    figure.traverse((o) => {
      o.userData.shared = true;
      if (!o.isMesh && !o.isSkinnedMesh) return;
      o.castShadow = true;
      o.receiveShadow = true;
      // A skinned mesh's bounds are the rest pose's, so they can't be culled against.
      o.frustumCulled = false;
      const wasArray = Array.isArray(o.material);
      const next = (wasArray ? o.material : [o.material]).map((m) => {
        if (!repeat || !m || !CLOTHING.test(m.name || "")) return m;
        const copy = m.clone();
        // The tint multiplies the texture, so a beige knit becomes a navy one.
        copy.color = (/bottom|trouser|pant|skirt/i.test(m.name) ? trousers : jacket).clone();
        tinted.push(copy);
        return copy;
      });
      o.material = wasArray ? next : next[0];
    });

    // A head-sized proxy at the head's own point, invisible until the viewer paints it
    // to show a head blocking someone's view. The procedural figures swap their head
    // mesh's material for that; a skinned character has no separate head mesh to swap.
    const headProxy = new THREE.Mesh(headProxyGeometry, headProxyMaterial);
    headProxy.position.set(0, HEIGHTS.head, 0);
    headProxy.userData.isHead = true;
    headProxy.userData.shared = true;
    person.add(headProxy);

    return { person, headMeshes: [{ mesh: headProxy, material: headProxyMaterial }] };
  }

  return {
    makePerson,
    dispose() {
      headProxyGeometry.dispose();
      headProxyMaterial.dispose();
      tinted.forEach((m) => m.dispose());
      tinted.length = 0;
    },
  };
}
