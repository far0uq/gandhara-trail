// SPIKE: Shapola Stupa, from its drawing: a tall bell of coursed stone,
// a band of panels round its waist, its broken top dark and grown over with
// shrubs, on a broad dark base strewn with rubble inside its stepped kerb.
import * as THREE from "three";
import { COLOURS, makeKit } from "./kit.js";

// the bell's outline, from its foot up: [radius, height]
const PROFILE = [
  [3.9, 0],
  [3.9, 0.9],
  [3.62, 1.0],
  [3.6, 2.4],
  [3.75, 2.5],
  [3.75, 2.9],
  [3.5, 3.0],
  [3.42, 4.2],
  [3.25, 5.2],
  [2.95, 6.1],
  [2.5, 6.9],
  [2.05, 7.35],
];

export function buildShapola(ink) {
  const kit = makeKit(ink);
  const site = new THREE.Group();
  const line = new THREE.LineBasicMaterial({ color: ink });
  const segments = (pts) =>
    site.add(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(pts.map((p) => new THREE.Vector3(...p))), line));

  kit.ground(site, [15, 15]);
  // the paths past it
  kit.box(site, [15, 0.04, 1.2], [0, 0, 6.3], COLOURS.path);
  kit.box(site, [1.2, 0.04, 7.5], [6.3, 0, -3.75], COLOURS.path);

  // the base: dark and strewn, inside a kerb stepped up at its corners
  const base = kit.add(site, new THREE.CylinderGeometry(5.5, 5.8, 0.55, 12), COLOURS.ruin, { crease: 20 });
  base.position.y = 0.27;
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2 + Math.PI / 12;
    if (i % 3 === 0) continue;
    const kerb = kit.box(site, [2.4, 0.85, 0.45], [0, 0, 0], COLOURS.stoneDark);
    kerb.position.set(Math.sin(a) * 5.4, 0.42, Math.cos(a) * 5.4);
    kerb.rotation.y = a;
  }
  // the rubble lying on it
  for (let i = 0; i < 26; i++) {
    const a = i * 2.39;
    const r = 4.25 + ((i * 7) % 10) / 10;
    const stone = kit.box(site, [0.42 + (i % 3) * 0.12, 0.22, 0.3], [Math.sin(a) * r, 0.55, Math.cos(a) * r], i % 4 ? COLOURS.stoneDark : COLOURS.stone);
    stone.rotation.y = a * 1.7;
  }

  // the bell, lathed from its outline, lifted on the base
  const lift = 0.55;
  const bell = kit.add(
    site,
    new THREE.LatheGeometry(PROFILE.map(([r, h]) => new THREE.Vector2(r, h)), 56),
    COLOURS.pale,
    { curved: true, crease: 40 },
  );
  bell.position.y = lift;
  // its courses: a ring every 0.55 up the bell, joints staggered between
  const radiusAt = (h) => {
    for (let i = 1; i < PROFILE.length; i++) {
      const [r0, h0] = PROFILE[i - 1];
      const [r1, h1] = PROFILE[i];
      if (h <= h1) return r0 + ((r1 - r0) * (h - h0)) / Math.max(1e-6, h1 - h0);
    }
    return PROFILE.at(-1)[0];
  };
  const segs = [];
  for (let i = 0, h = 3.5; h < 7.2; i++, h += 0.55) {
    const r = radiusAt(h) + 0.02;
    for (let k = 0; k < 56; k++) {
      const a0 = (k / 56) * Math.PI * 2;
      const a1 = ((k + 1) / 56) * Math.PI * 2;
      segs.push([Math.cos(a0) * r, lift + h, Math.sin(a0) * r], [Math.cos(a1) * r, lift + h, Math.sin(a1) * r]);
    }
    const rr = radiusAt(h + 0.21) + 0.02;
    for (let k = 0; k < 11; k++) {
      const a = ((k + (i % 2) * 0.5) / 11) * Math.PI * 2;
      segs.push([Math.cos(a) * rr, lift + h, Math.sin(a) * rr], [Math.cos(a) * rr, lift + Math.min(7.3, h + 0.55), Math.sin(a) * rr]);
    }
  }
  // the lower drum's courses too, wider apart
  for (const h of [1.45, 1.95]) {
    const r = radiusAt(h) + 0.02;
    for (let k = 0; k < 56; k++) {
      const a0 = (k / 56) * Math.PI * 2;
      const a1 = ((k + 1) / 56) * Math.PI * 2;
      segs.push([Math.cos(a0) * r, lift + h, Math.sin(a0) * r], [Math.cos(a1) * r, lift + h, Math.sin(a1) * r]);
    }
  }
  segments(segs);
  // the band of panels round its waist
  for (let k = 0; k < 28; k++) {
    const a = (k / 28) * Math.PI * 2;
    const panel = kit.box(site, [0.62, 0.3, 0.08], [0, 0, 0], COLOURS.stoneDark);
    panel.position.set(Math.sin(a) * 3.79, lift + 2.55, Math.cos(a) * 3.79);
    panel.rotation.y = a;
  }

  // the broken top, dark, and the shrubs grown up out of it
  const top = lift + 7.35;
  const cap = kit.add(site, new THREE.CylinderGeometry(2.05, 2.05, 0.08, 40), COLOURS.ruin, { curved: true, crease: 80 });
  cap.position.y = top;
  const crown = new THREE.Group();
  [[-0.9, -0.4, 0.62], [0.7, 0.5, 0.66], [0.5, -0.9, 0.5], [-0.5, 0.9, 0.55], [0.1, 0.05, 0.4]].forEach(([x, z, s], i) =>
    kit.tree(crown, [x, z], s, i + 30),
  );
  crown.position.y = top;
  site.add(crown);

  // the low ruins about it
  kit.room(site, [0.8, 0.55, 0.8], [-6.0, -5.6], 0.3);
  kit.room(site, [1.2, 0.45, 0.7], [4.6, -6.4], 0.2);
  kit.room(site, [1.0, 0.5, 1.0], [6.4, 4.6], -0.4);

  [[-6.6, -1.6, 1.0], [-6.4, 2.4, 0.95], [-4.8, -6.4, 0.9], [6.6, -6.2, 0.85], [6.8, 1.6, 1.0], [-6.0, 6.6, 0.9], [3.2, 6.8, 0.8]].forEach(
    ([x, z, s], i) => kit.tree(site, [x, z], s, i),
  );
  return site;
}
