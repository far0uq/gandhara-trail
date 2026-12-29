// SPIKE: Shapola Stupa, from its drawing: a tall stupa of stone courses,
// rising in a drum from its round base, its broken top grown over with
// shrubs, rubble round its foot.
import * as THREE from "three";
import { COLOURS, makeKit } from "./kit.js";

export function buildShapola(ink) {
  const kit = makeKit(ink);
  const site = new THREE.Group();
  kit.ground(site, [18, 18]);
  kit.box(site, [18, 0.04, 1.4], [0, 0, 6.8], COLOURS.path);
  kit.box(site, [1.4, 0.04, 9], [6.8, 0, -4.5], COLOURS.path);

  // the base: a broad round plinth in two steps, rubble on it
  const lower = kit.add(site, new THREE.CylinderGeometry(5.2, 5.4, 0.6, 48), COLOURS.ruin, { curved: true, crease: 80 });
  lower.position.y = 0.3;
  const upper = kit.add(site, new THREE.CylinderGeometry(4.3, 4.4, 0.7, 48), COLOURS.stoneDark, { curved: true, crease: 80 });
  upper.position.y = 0.95;
  // the drum in courses, each a touch narrower
  let y = 1.3;
  for (let i = 0; i < 7; i++) {
    const r = 3.6 - i * 0.12;
    const c = kit.add(site, new THREE.CylinderGeometry(r - 0.06, r, 0.75, 48), i % 2 ? COLOURS.stoneDark : COLOURS.stone, { curved: true, crease: 80 });
    c.position.y = y + 0.375;
    y += 0.75;
  }
  // the dome, its top broken off, and shrubs growing there
  kit.dome(site, 2.75, [0, y, 0], { squash: 0.55, cut: 0.75 });
  const top = y + 2.75 * Math.cos(0.75) * 0.55;
  const cap = kit.add(site, new THREE.CylinderGeometry(1.9, 1.9, 0.1, 32), COLOURS.ruin, { crease: 80 });
  cap.position.y = top;
  const crown = new THREE.Group();
  [[-0.8, -0.4, 0.5], [0.6, 0.5, 0.55], [0.4, -0.8, 0.4], [-0.5, 0.8, 0.45]].forEach(([x, z, s], i) => kit.tree(crown, [x, z], s, i + 30));
  crown.position.y = top;
  site.add(crown);

  // fallen stones round the foot
  for (let i = 0; i < 12; i++) {
    const a = i * 2.1;
    const r = 4.8 + (i % 3) * 0.6;
    kit.box(site, [0.5, 0.3, 0.35], [Math.sin(a) * r, 0.6 * (r < 5.2 ? 1 : 0), Math.cos(a) * r], COLOURS.stoneDark);
  }
  kit.room(site, [0.7, 0.5, 0.7], [-6.4, -5.6]);
  kit.room(site, [1.1, 0.4, 0.6], [5.0, -7.0]);
  kit.room(site, [0.9, 0.45, 0.9], [6.6, 5.0]);

  [[-7.6, -2.0, 1.1], [-7.2, 2.6, 1.0], [-5.2, -7.0, 0.95], [7.6, -6.8, 0.9], [7.8, 2.0, 1.05], [-6.6, 7.6, 0.9], [3.4, 8.0, 0.85]].forEach(
    ([x, z, s], i) => kit.tree(site, [x, z], s, i),
  );
  return site;
}
