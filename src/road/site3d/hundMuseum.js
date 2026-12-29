// SPIKE: Hund Museum, from its drawing: a long low museum with small domes on
// the riverbank, walled lawns before it, the road curving past, and the
// victory pillar on its plinth across the road.
import * as THREE from "three";
import { COLOURS, makeKit } from "./kit.js";

export function buildHundMuseum(ink) {
  const kit = makeKit(ink);
  const site = new THREE.Group();
  kit.ground(site, [20, 17], [0, 0.75]);
  // the river beyond, and the road sweeping past the front
  kit.water(site, [20, 2.4], [0, 0.01, -6.3]);
  kit.box(site, [2, 0.04, 17], [2.2, 0, 0.75], COLOURS.path);
  kit.box(site, [8, 0.04, 1.6], [-5.8, 0, 1.2], COLOURS.path);

  // the museum: a long hall and its wings, with small domes on top
  kit.room(site, [8, 1.6, 2.6], [-4.6, -3.2]);
  kit.room(site, [2.4, 2.2, 2.2], [-4.6, -3.2]);
  kit.room(site, [2.2, 1.3, 3.4], [-8.4, -2.8]);
  kit.room(site, [2.2, 1.3, 3.4], [-0.8, -2.8]);
  kit.dome(site, 0.8, [-4.6, 2.2, -3.2]);
  kit.dome(site, 0.45, [-7, 1.6, -3.2]);
  kit.dome(site, 0.45, [-2.2, 1.6, -3.2]);
  for (const x of [-7.6, -6.6, -2.6, -1.6]) kit.opening(site, [0.45, 0.9], [x, 0.3, -1.89]);
  kit.opening(site, [0.9, 1.4], [-4.6, 0.01, -2.09]);

  // the walled lawns in front
  for (const [x, z] of [[-7.4, 4.2], [-3.4, 4.2], [-7.4, 7.6], [-3.4, 7.6]]) {
    kit.box(site, [3.4, 0.25, 2.8], [x, 0, z], COLOURS.hill);
    kit.wall(site, [[x - 1.7, z - 1.4], [x + 1.7, z - 1.4], [x + 1.7, z + 1.4], [x - 1.7, z + 1.4], [x - 1.7, z - 1.4]], 0.3, 0.12);
  }

  // across the road: the pillar on its stepped plinth
  const top = kit.steps(site, [7, 0, 2.6], { size: 3.4, tiers: 3, rise: 0.25, inset: 0.4 });
  const pillar = kit.add(site, new THREE.CylinderGeometry(0.22, 0.3, 3.6, 16), COLOURS.stone, { curved: true, crease: 80 });
  pillar.position.set(7, top + 1.8, 2.6);
  kit.box(site, [0.8, 0.3, 0.8], [7, top + 3.6, 2.6]);
  kit.wall(site, [[4.4, -0.4], [9.6, -0.4], [9.6, 5.6], [4.4, 5.6], [4.4, -0.4]], 0.25, 0.12);

  // the cars in the park by the road
  for (let i = 0; i < 5; i++) {
    const car = kit.box(site, [0.55, 0.32, 1.0], [0, 0, 0], i % 2 ? COLOURS.stoneDark : COLOURS.roof);
    car.position.set(0.0, 0, -0.6 + i * 1.0);
    car.rotation.y = Math.PI / 2;
    kit.box(site, [0.4, 0.2, 0.55], [0.0, 0.32, -0.6 + i * 1.0], COLOURS.glass).rotation.y = Math.PI / 2;
  }
  // a low parapet along the riverbank, and the bank falling to the water
  kit.box(site, [20, 0.35, 0.25], [0, 0, -4.95], COLOURS.stoneDark);
  // the courtyard of the hall, behind its front, with a little dome over its porch
  kit.wall(site, [[-9.2, -4.6], [-9.2, -1.0], [-0.1, -1.0], [-0.1, -4.6]], 0.45, 0.16);
  kit.box(site, [1.6, 0.35, 0.8], [-4.6, 0, -1.55], COLOURS.stoneDark);
  for (const x of [-5.2, -4.0]) kit.box(site, [0.14, 1.2, 0.14], [x, 0.35, -1.25]);
  kit.box(site, [1.6, 0.14, 0.8], [-4.6, 1.55, -1.55]);
  // fields beyond the lawns
  for (const [x, z] of [[-1.2, 4.4], [-1.2, 7.0]]) kit.box(site, [1.6, 0.08, 2.2], [x, 0, z], COLOURS.mountain);

  [[-9, 2.8, 0.9], [-1.1, 6.2, 0.8], [9.2, -3.4, 1.05], [5.4, -4.4, 0.9], [-9.2, 6.2, 0.95], [5.4, 7.0, 0.85], [9.2, 7.2, 0.9], [-0.6, -5.2, 0.9]].forEach(
    ([x, z, s], i) => kit.tree(site, [x, z], s, i),
  );
  return site;
}
