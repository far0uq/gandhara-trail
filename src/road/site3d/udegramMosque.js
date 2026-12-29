// SPIKE: the mosque at Udegram, from its drawing: the prayer hall set
// against the hillside, its tall arched entrance, the paved courtyard in
// front, and the sunken ablution tank.
import * as THREE from "three";
import { COLOURS, makeKit } from "./kit.js";

export function buildUdegramMosque(ink) {
  const kit = makeKit(ink);
  const site = new THREE.Group();
  kit.ground(site, [20, 18]);
  // the hillside behind, in two shelves
  kit.box(site, [20, 3.6, 4], [0, 0, -7], COLOURS.mountain);
  kit.box(site, [20, 5.2, 2.2], [0, 0, -7.85], COLOURS.hill);

  // the prayer hall: a long low wall of rooms, the tall portal in the middle
  kit.room(site, [14, 2.2, 3], [0, -3.6]);
  kit.room(site, [3.2, 3.4, 3.4], [0, -3.4]);
  kit.opening(site, [1.6, 2.6], [0, 0.01, -1.69]);
  for (const x of [-5.2, -3.4, 3.4, 5.2]) kit.opening(site, [0.8, 1.3], [x, 0.01, -2.09]);
  // the low walls closing the court at the sides
  kit.wall(site, [[-7, -2], [-7, 6.8], [-2, 6.8]], 0.7, 0.35);
  kit.wall(site, [[7, -2], [7, 6.8], [2, 6.8]], 0.7, 0.35);

  // the paved court, its stones in lines
  kit.box(site, [14, 0.1, 8.8], [0, 0, 2.4], COLOURS.path);
  const line = new THREE.LineBasicMaterial({ color: ink });
  const lines = [];
  for (let z = -1.4; z <= 6.4; z += 1.1) lines.push(new THREE.Vector3(-6.8, 0.11, z), new THREE.Vector3(6.8, 0.11, z));
  for (let x = -6; x <= 6; x += 1.6) lines.push(new THREE.Vector3(x, 0.11, -1.9), new THREE.Vector3(x, 0.11, 6.7));
  site.add(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(lines), line));

  // the sunken tank: a rim, steps in, water at the bottom
  kit.box(site, [3.6, 0.3, 3.6], [0, 0, 3.6], COLOURS.stoneDark);
  kit.box(site, [3, 0.32, 3], [0, 0, 3.6], COLOURS.stone);
  kit.box(site, [2.2, 0.34, 2.2], [0, 0, 3.6], COLOURS.stoneDark);
  kit.water(site, [1.6, 1.6], [0, 0.35, 3.6]);

  [[-8.8, 4.2, 0.9, true], [8.6, 3.4, 0.95, true], [-8.4, -3.6, 0.85, false], [8.8, -3.4, 0.85, false], [-3.6, -6.6, 0.7, true], [4.6, -7.4, 0.7, true]].forEach(
    ([x, z, s, tall], i) => {
      const t = kit.tree(site, [x, z], s, i, tall);
      if (z < -5) t.position.y = 3.6;
    },
  );
  return site;
}
