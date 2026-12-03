import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { HEIGHTS } from "../../../lib/roomSightlines";

// Seated people for the 3D room: dressed figures in adult proportions, each with their own
// skin, hair, clothes and build, sitting back in the chair with knees bent and feet on the
// floor, forearms on the table (or hands on their thighs where there's no table), and
// each one's head turned toward the screen they'd be watching.
//
// Built facing -z around the chair's centre, like the chairs. The head's centre stays
// exactly where the sightline maths puts it (HEIGHTS.head above the seat's centre), so
// a head drawn in the way is a head counted in the way. Each figure is merged down to
// one mesh per material — skin, top, trousers, shoes, plus the head — so a full town
// hall still renders smoothly.

// People are dressed rather than left as white mannequins: they occupy a good part of
// the frame, and nothing else in the room reads as unreal so quickly as a row of
// identical blank figures.
// Each is built from a small fixed set of shared materials picked by seat index, so the
// room varies without the material count growing with the seat count.
const SKIN = [0xf0cfb4, 0xe0b48f, 0xc08b5e, 0xa9714a, 0x7d4f33, 0x5a3a24];
// Hair is the single biggest thing between a figure and a shop mannequin: a bald head on
// a suited body reads as a dummy however well the rest is modelled. Three cuts (close
// crop, to the ear, over the nape) across six colours, picked per seat.
// Nothing lighter than mid-ash: pale grey hair against pale skin reads as a bald head
// at this distance, which is the problem hair is here to solve.
const HAIR = [0x1b1613, 0x2d231f, 0x4a3425, 0x6b5440, 0x6c6762, 0x3c2a26];
// Business dress, because this is a meeting room being sold to a company: tailored
// jackets in the colours boardrooms actually wear, over a lighter shirt. The shirt only
// shows as a V at the neck and a sliver of cuff, which is exactly how a suit reads at
// this distance — a dark mass with a light triangle under the chin.
const JACKETS = [0x2f3137, 0x2b3650, 0x44484f, 0x3b4a63, 0x343031, 0x4e5159, 0x2d3b3a, 0x514c54];
const SHIRTS = [0xf2f4f7, 0xdce6f3, 0xefe2e4, 0xe6e9ec, 0xdde8e2];
const TIES = [0x6d2b32, 0x25304a, 0x245c5c, 0x3d3a44, 0x6b5324];
const TROUSERS = [0x2b3035, 0x39414f, 0x474b50, 0x3a3f46, 0x2f3137];
const SHOE = 0x1d1f22;
const FACETS = 24; // sides on each limb: enough to read as smooth

const UP = new THREE.Vector3(0, 1, 0);
const v = (x, y, z) => new THREE.Vector3(x, y, z);

// A small, repeatable random sequence per seat, for slight differences in posture.
function random(seed) {
  let t = (seed * 2654435761) >>> 0;
  return () => {
    t = (t + 0x6d2b79f5) >>> 0;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r = (r + Math.imul(r ^ (r >>> 7), 61 | r)) ^ r;
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

// Collects placed pieces of geometry, then merges them into one.
class Parts {
  constructor() {
    this.items = [];
  }

  add(geometry, position, { quaternion, scale, rotation } = {}) {
    const q = quaternion || (rotation ? new THREE.Quaternion().setFromEuler(rotation) : new THREE.Quaternion());
    this.items.push(geometry.applyMatrix4(new THREE.Matrix4().compose(position, q, scale || v(1, 1, 1))));
  }

  // A limb tapering from radius r1 at a to r2 at b, with a rounded joint at a.
  limb(a, b, r1, r2, joint = true) {
    const dir = new THREE.Vector3().subVectors(b, a);
    const length = dir.length();
    const q = new THREE.Quaternion().setFromUnitVectors(UP, dir.clone().normalize());
    this.add(new THREE.CylinderGeometry(r2, r1, length, FACETS, 1), a.clone().lerp(b, 0.5), { quaternion: q });
    if (joint) this.add(new THREE.SphereGeometry(r1 * 1.02, FACETS, 16), a);
  }

  merge(material) {
    const merged = mergeGeometries(this.items);
    this.items.forEach((g) => g.dispose());
    const mesh = new THREE.Mesh(merged, material);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    return mesh;
  }
}

// The torso, hips to shoulders, as a turned profile squashed front to back. Two of them:
// the male one carries its width at the shoulders, the female one at the hips with a
// drawn-in waist. The difference is small in numbers and unmistakable in silhouette,
// which is the only place it can read at this distance — a seated figure in a jacket is
// a shoulder line, a waist and a neck.
const TORSO_PROFILES = {
  male: [
    [0.0, 0.0], [0.15, 0.0], [0.168, 0.07], [0.138, 0.2], [0.145, 0.29], [0.168, 0.39], [0.172, 0.45], [0.12, 0.5], [0.045, 0.52], [0.0, 0.52],
  ],
  female: [
    [0.0, 0.0], [0.152, 0.0], [0.166, 0.07], [0.126, 0.21], [0.148, 0.31], [0.152, 0.4], [0.153, 0.45], [0.107, 0.5], [0.042, 0.52], [0.0, 0.52],
  ],
};
const torsoProfile = (sex) => TORSO_PROFILES[sex].map(([x, y]) => new THREE.Vector2(x, y));

// A mannequin's head: an ellipsoid with a tapered jaw, a chin and the suggestion of a
// nose and brow, smooth like the rest.
function headGeometry() {
  const g = new THREE.SphereGeometry(1, 48, 36);
  const pos = g.attributes.position;
  const p = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    p.fromBufferAttribute(pos, i);
    const front = Math.max(0, -p.z);
    let x = p.x * 0.076, y = p.y * 0.112, z = p.z * 0.096;
    // Fuller at the back of the skull, narrower toward the chin.
    if (p.z > 0) z *= 1 + 0.12 * p.z * Math.max(0, p.y + 0.3);
    const below = Math.max(0, -p.y - 0.15);
    x *= 1 - 0.38 * below * front;
    y -= 0.01 * below * front;
    // Nose and brow.
    const nose = Math.exp(-((p.x / 0.18) ** 2 + ((p.y + 0.18) / 0.22) ** 2)) * front;
    const brow = Math.exp(-((p.x / 0.6) ** 2 + ((p.y - 0.28) / 0.12) ** 2)) * front;
    z -= 0.016 * nose + 0.005 * brow;
    pos.setXYZ(i, x, y, z);
  }
  g.computeVertexNormals();
  return g;
}

// Hair, as a shell of the skull's own shape sitting just proud of it. Where there is no
// hair the shell collapses to the middle of the head, so the whole thing is one closed
// surface and the parts that aren't hair are simply hidden inside the face — much less
// fragile than cutting a cap and trying to land its open edge on a hairline.
// `reach` is how far down the hairline sits: 0 a close crop, 1 over the nape. `drop` is
// how far the hair then falls below the skull, in metres — 0 for a crop, 0.08 for a bob,
// 0.15 for hair to the shoulders. The fall is taken from the back and sides only, never
// over the face, and only from vertices the hairline actually covers.
function hairGeometry(reach, drop = 0) {
  const g = new THREE.SphereGeometry(1, 40, 28);
  const pos = g.attributes.position;
  const p = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    p.fromBufferAttribute(pos, i);
    const front = Math.max(0, -p.z);
    // High across the forehead, lower around the back and sides — the shape of a
    // hairline rather than a swimming cap.
    const line = 0.12 + 0.4 * front - 0.52 * reach;
    const t = THREE.MathUtils.smoothstep(p.y - line, -0.05, 0.05);
    const r = 0.22 + 0.84 * t;
    // The skull's dimensions, including the same fullness at the back of the head the
    // head itself has — without it the hair sinks into the crown from behind.
    let z = p.z * 0.0965;
    if (p.z > 0) z *= 1 + 0.12 * p.z * Math.max(0, p.y + 0.3);
    let x = p.x * 0.0765 * r;
    let y = p.y * 0.1125 * r;
    if (drop > 0 && t > 0.5) {
      const below = Math.max(0, -p.y); // nothing above the ears moves
      const behind = THREE.MathUtils.smoothstep(p.z, -0.6, -0.1); // 0 over the face
      const fall = below * behind;
      y -= fall * drop;
      x *= 1 + 0.5 * fall;
      z *= 1 + 0.3 * fall;
    }
    pos.setXYZ(i, x, y, z * r);
  }
  g.computeVertexNormals();
  return g;
}

export function createPeopleKit() {
  // Skin is slightly translucent-looking and not quite matte; cloth is matte with a
  // little sheen so a shoulder catches the key light the way fabric does.
  // Skin gets a warm sheen rather than a plain matte roll-off. Real skin scatters light
  // under the surface, so an ear, a cheek or a forearm edge lit from behind glows warm
  // instead of going straight to shadow; three.js has no subsurface term, and sheen at a
  // skin tone is the cheap stand-in that puts that rim back.
  const skins = SKIN.map(
    (color) =>
      new THREE.MeshPhysicalMaterial({
        color,
        roughness: 0.58,
        metalness: 0,
        sheen: 0.35,
        sheenRoughness: 0.55,
        sheenColor: new THREE.Color(0xffd0b0),
      })
  );
  // Suiting: matte wool with a sheen, which is what makes a shoulder catch the key light
  // the way cloth does rather than going plastic.
  const cloth = (color, roughness = 0.82) =>
    new THREE.MeshPhysicalMaterial({ color, roughness, metalness: 0, sheen: 0.4, sheenRoughness: 0.8, sheenColor: new THREE.Color(0xffffff) });
  const jackets = JACKETS.map((color) => cloth(color));
  // Shirts are crisper than suiting — a little less rough, so a collar reads as cotton.
  const shirts = SHIRTS.map((color) => cloth(color, 0.68));
  const ties = TIES.map((color) => cloth(color, 0.6));
  const trousers = TROUSERS.map((color) => new THREE.MeshStandardMaterial({ color, roughness: 0.9, metalness: 0 }));
  const shoes = new THREE.MeshStandardMaterial({ color: SHOE, roughness: 0.45, metalness: 0.05 });
  // Hair is glossier than skin and cloth, which is most of how the eye tells it apart.
  const hairs = HAIR.map((color) => new THREE.MeshStandardMaterial({ color, roughness: 0.48, metalness: 0.08 }));
  const allMaterials = [...skins, ...jackets, ...shirts, ...ties, ...trousers, shoes, ...hairs];
  // Eyes, set into the skull as two dark lenses. A head with hair but no eyes still
  // reads as a dummy at the seated camera's distance, where a face fills a good part of
  // the frame — and two dark marks is all it takes. They ride in the head's own geometry
  // as separate draw groups, so the head is still one mesh with one material slot per
  // part rather than two more meshes on every figure.
  const eyes = [-1, 1].map((side) =>
    new THREE.SphereGeometry(1, 16, 12).scale(0.0105, 0.0125, 0.008).translate(side * 0.03, 0.008, -0.08)
  );
  const head = mergeGeometries([headGeometry(), ...eyes], true);
  eyes.forEach((g) => g.dispose());
  const eyeMaterial = new THREE.MeshStandardMaterial({ color: 0x2a2320, roughness: 0.3, metalness: 0.05 });
  allMaterials.push(eyeMaterial);
  // Cuts, shortest first. Everyone can wear any of the first three; the two that fall
  // past the jaw are dealt to the female figures, which is also most of how the two read
  // apart at the distance this room is seen from.
  const cuts = [
    hairGeometry(0),
    hairGeometry(0.45),
    hairGeometry(1),
    hairGeometry(1, 0.085),
    hairGeometry(1, 0.155),
  ];
  const CUTS_SHORT = [0, 1, 2];
  const CUTS_LONG = [1, 2, 3, 3, 4, 4];

  // `pose` is "table" (forearms on the table) or "lap". `look` turns the head (and a
  // little of the shoulders) by {yaw, pitch} in degrees from the way the chair faces.
  function makePerson(index, { pose = "table", look = { yaw: 0, pitch: 0 } } = {}) {
    const rand = random(index + 1);
    const jitter = (amount) => (rand() - 0.5) * amount;
    // Men and women, dealt evenly across the seats. A boardroom of one sex is a choice
    // nobody made on purpose, and it is the first thing a client notices about their own
    // room. What actually differs: the torso's profile, shoulder width, limb thickness
    // and the cut of the hair — not the clothes, because everyone here is in a suit.
    const sex = rand() < 0.5 ? "female" : "male";
    const female = sex === "female";
    const build = (female ? 0.86 : 0.98) + rand() * 0.1; // shoulder width
    const person = new THREE.Group();
    // Each group is merged into one mesh with its own material: bare skin, the jacket
    // (sleeves included), the shirt that shows at the collar and cuffs, a tie where
    // there is one, the trousers, and the shoes.
    const skin = new Parts();
    const top = new Parts();
    const shirt = new Parts();
    const tie = new Parts();
    const legs = new Parts();
    const feet = new Parts();
    const skinMaterial = skins[Math.floor(rand() * skins.length)];
    const topMaterial = jackets[Math.floor(rand() * jackets.length)];
    const shirtMaterial = shirts[Math.floor(rand() * shirts.length)];
    const tieMaterial = ties[Math.floor(rand() * ties.length)];
    const legMaterial = trousers[Math.floor(rand() * trousers.length)];
    const hairMaterial = hairs[Math.floor(rand() * hairs.length)];
    const choices = female ? CUTS_LONG : CUTS_SHORT;
    const cut = cuts[choices[Math.floor(rand() * choices.length)]];
    // Roughly half the men wear a tie. More than that and a room starts to look like a
    // stock photo from 1998.
    const wearsTie = !female && rand() < 0.55;
    // Limbs thicken and thin with the figure: a row of identical silhouettes is the
    // other half of what makes figures read as copies of one dummy.
    const girth = (female ? 0.84 : 0.95) + rand() * 0.17;

    // Hips, forward on the seat pan rather than pressed into the backrest. That is how
    // people at a meeting table sit, and it is also what keeps the chair a chair in the
    // picture: the backrest and the gap at the small of the back — the thing that reads
    // as lumbar support rather than a slab — stay visible behind the figure instead of
    // being plugged with a dark suit.
    const hipY = HEIGHTS.chairSeat + 0.1;
    const hipZ = -0.045 + rand() * 0.035;

    // Legs: thighs along the seat, knees bent, shins down to the floor. Each leg is
    // drawn on its own numbers rather than mirrored — a seated person almost never has
    // their feet level and square, and two legs in exact mirror image is one of the
    // things the eye picks up as "model" long before it can say why.
    [-1, 1].forEach((side) => {
      const out = 0.02 + rand() * 0.055; // how far this knee falls outward
      const tuck = rand() * 0.09; // this foot drawn back under the chair
      const hip = v(side * 0.09 * build, hipY, hipZ);
      const knee = v(side * (0.1 + out), hipY - 0.005 - rand() * 0.01, -0.37 + tuck * 0.3);
      const ankle = v(side * (0.11 + out), 0.085, -0.4 - rand() * 0.06 + tuck);
      legs.limb(hip, knee, 0.078 * girth, 0.056 * girth);
      legs.limb(knee, ankle, 0.053 * girth, 0.034 * girth);
      legs.add(new THREE.SphereGeometry(0.036 * girth, FACETS, 16), ankle);
      // Foot: a rounded wedge from heel to toe, toed out a little.
      const foot = new THREE.CapsuleGeometry(0.035, 0.16, 8, FACETS);
      feet.add(foot, v(ankle.x, 0.04, ankle.z - 0.085), {
        rotation: new THREE.Euler(-Math.PI / 2 + 0.06, side * (0.05 + rand() * 0.12), 0),
        scale: v(1.15, 1, 0.8),
      });
    });

    // Torso. How far back they sit, which hip they have their weight on and how far
    // their shoulders are turned off the chair's axis are all their own: a room of
    // figures in one identical pose reads as a product shot of one chair, repeated.
    // Sitting forward means sitting up: a recline belongs to someone against the
    // backrest, and this figure is not touching it.
    const lean = 0.01 + rand() * 0.07;
    const torsoRot = new THREE.Euler(lean, (-look.yaw * 0.15 * Math.PI) / 180 + jitter(0.12), jitter(0.07), "YXZ");
    const torsoBase = v(0, hipY - 0.06, hipZ + 0.02);
    top.add(new THREE.LatheGeometry(new THREE.SplineCurve(torsoProfile(sex)).getPoints(40), FACETS + 8), torsoBase, { rotation: torsoRot, scale: v(1.08 * build, 1, 0.62 * girth) });
    const torsoQ = new THREE.Quaternion().setFromEuler(torsoRot);
    const onTorso = (x, y, z) => v(x, y, z).applyQuaternion(torsoQ).add(torsoBase);
    // An orientation in the torso's own frame, for the pieces of tailoring below.
    const facingTorso = (ex = 0, ey = 0, ez = 0) =>
      torsoQ.clone().multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(ex, ey, ez)));
    // How far the front of the chest is from its axis, which is where a lapel sits.
    const chestZ = -0.168 * 0.62 * girth;

    // Shoulders: a yoke across the top of the chest and a cap of deltoid where each arm
    // leaves it. A cylinder meeting a lathe at a bare sphere joint is the single clearest
    // tell of a figure built from primitives — the slope from neck to shoulder is the
    // part of a human silhouette everyone knows by heart, so it has to be there.
    top.add(new THREE.SphereGeometry(1, FACETS, 16), onTorso(0, 0.425, 0), {
      quaternion: torsoQ,
      scale: v(0.205 * build, 0.08, 0.115 * girth),
    });
    // Business dress, which at this distance is four marks: a shirt collar, a V of shirt
    // under the chin, two lapels closing over it, and on about half the men a tie. None
    // of it is more than a few primitives, and together they are the difference between
    // a figure wearing a coloured jumper and a figure in a suit.
    shirt.add(
      new THREE.TorusGeometry(0.057, 0.014, 8, 24).rotateX(-Math.PI / 2).scale(1.08 * build, 1, 0.62 * girth),
      onTorso(0, 0.472, 0),
      { quaternion: torsoQ }
    );
    // The open V of shirt front: a cone, point down, pressed flat against the chest.
    shirt.add(
      new THREE.ConeGeometry(0.052, 0.16, 16).rotateX(Math.PI).scale(1, 1, 0.42),
      onTorso(0, 0.40, chestZ + 0.012),
      { quaternion: torsoQ }
    );
    if (wearsTie) {
      tie.add(new THREE.BoxGeometry(0.026, 0.028, 0.016), onTorso(0, 0.452, chestZ - 0.004), { quaternion: torsoQ });
      tie.add(
        new THREE.CylinderGeometry(0.009, 0.018, 0.14, 4).rotateY(Math.PI / 4).scale(1, 1, 0.45),
        onTorso(0, 0.368, chestZ - 0.006),
        { quaternion: torsoQ }
      );
    }
    // Lapels: two flat blades falling from the collar and splaying as they go, which is
    // the line that says "jacket" rather than "crew neck".
    [-1, 1].forEach((side) => {
      top.add(
        new THREE.BoxGeometry(0.052, 0.175, 0.014),
        onTorso(side * 0.054 * build, 0.395, chestZ + 0.004),
        { quaternion: facingTorso(0.12, side * -0.25, side * 0.3) }
      );
    });
    // Neck, up to the head — set forward of the spine, the way a head is actually carried.
    skin.limb(onTorso(0, 0.46, -0.012), v(0, HEIGHTS.head - 0.07, 0.012), 0.052, 0.042, false);

    // Arms: shoulders down to elbows by the sides, then forearms onto the table or hands
    // resting on the thighs. Most people at a table have both forearms on it; a good
    // third have one hand in their lap, and that asymmetry does more for a room of
    // figures than any amount of detail on the hands.
    const lapSide = pose === "table" && rand() < 0.38 ? (rand() < 0.5 ? -1 : 1) : 0;
    [-1, 1].forEach((side) => {
      const shoulder = onTorso(side * 0.185 * build, 0.425, 0.0);
      top.add(new THREE.SphereGeometry(1, FACETS, 16), shoulder, {
        quaternion: torsoQ,
        scale: v(0.058 * girth, 0.062, 0.062 * girth),
      });
      const onTable = pose === "table" && side !== lapSide;
      const elbow = onTable
        ? v(side * (0.21 + jitter(0.05)) * build, HEIGHTS.table + 0.02 + jitter(0.03), -0.1 + jitter(0.08))
        : v(side * (0.2 + jitter(0.04)) * build, hipY + 0.2 + jitter(0.03), -0.02 + jitter(0.05));
      const wrist = onTable
        ? v(side * (0.15 + jitter(0.07)), HEIGHTS.table + 0.03, -0.34 + jitter(0.12))
        : v(side * (0.13 + jitter(0.05)), hipY + 0.09, -0.25 + jitter(0.07));
      top.limb(shoulder, elbow, 0.048 * girth, 0.037 * girth);
      top.limb(elbow, wrist, 0.036 * girth, 0.027 * girth);
      // A sliver of shirt cuff where the sleeve ends, for the same reason the collar is
      // there: a suit is dark cloth interrupted by white in two places.
      const sleeve = new THREE.Vector3().subVectors(wrist, elbow).normalize();
      shirt.add(
        new THREE.CylinderGeometry(0.029 * girth, 0.028 * girth, 0.022, FACETS),
        wrist.clone().addScaledVector(sleeve, -0.012),
        { quaternion: new THREE.Quaternion().setFromUnitVectors(UP, sleeve) }
      );
      // Hand: a soft, flattened mitten carrying on from the forearm, with a thumb along
      // its inside edge — without one a hand at rest reads as a paddle.
      const reach = new THREE.Vector3().subVectors(wrist, elbow).normalize();
      const q = new THREE.Quaternion().setFromUnitVectors(v(0, 0, -1), reach);
      const palm = wrist.clone().addScaledVector(reach, 0.05);
      skin.add(new THREE.SphereGeometry(1, FACETS, 16), palm, { quaternion: q, scale: v(0.042, 0.018, 0.06) });
      const thumbQ = q.clone().multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(0, side * 0.55, 0)));
      skin.add(
        new THREE.CapsuleGeometry(0.0105, 0.026, 6, 10).rotateX(-Math.PI / 2),
        palm.clone().add(v(-side * 0.026, 0.004, 0.012).applyQuaternion(q)),
        { quaternion: thumbQ }
      );
    });

    person.add(skin.merge(skinMaterial));
    person.add(top.merge(topMaterial));
    person.add(shirt.merge(shirtMaterial));
    person.add(legs.merge(legMaterial));
    person.add(feet.merge(shoes));
    if (wearsTie) person.add(tie.merge(tieMaterial));

    // Head: turned toward what they're watching.
    const headFace = [skinMaterial, eyeMaterial, eyeMaterial];
    const headMesh = new THREE.Mesh(head, headFace);
    headMesh.castShadow = true;
    headMesh.userData.isHead = true;
    const hairMesh = new THREE.Mesh(cut, hairMaterial);
    hairMesh.castShadow = true;
    const headGroup = new THREE.Group();
    headGroup.add(headMesh);
    headGroup.add(hairMesh);
    // The head carries a little of the body's move toward the table — enough that the
    // neck isn't craning back over the seat, not so much that the head stops standing
    // where the sightline maths counts it. Its height is untouched, which is the part
    // that maths actually reads.
    headGroup.position.set(0, HEIGHTS.head, -0.03);
    // The look direction, plus a degree or two of its own: nobody in a meeting holds
    // their head perfectly square to anything, and a row of heads at identical angles is
    // read as a mechanism rather than an audience. The head's centre doesn't move, so
    // the sightline maths — which counts a head in the way by this exact point — is
    // untouched.
    headGroup.rotation.set(
      (look.pitch * Math.PI) / 180 + jitter(0.07),
      (-look.yaw * Math.PI) / 180 + jitter(0.09),
      jitter(0.06),
      "YXZ"
    );
    person.add(headGroup);

    return {
      person,
      headMeshes: [
        { mesh: headMesh, material: headFace },
        { mesh: hairMesh, material: hairMaterial },
      ],
    };
  }

  return {
    makePerson,
    dispose() {
      head.dispose();
      cuts.forEach((g) => g.dispose());
      allMaterials.forEach((m) => m.dispose());
    },
  };
}
