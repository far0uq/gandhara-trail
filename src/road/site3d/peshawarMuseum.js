// SPIKE: Peshawar Museum, from its drawing: the great hall round a courtyard
// lined with arches, taller blocks at its corners, a wing out in front, and
// a walled yard to the side.
import * as THREE from "three";
import { COLOURS, makeKit } from "./kit.js";

export function buildPeshawarMuseum(ink) {
  const kit = makeKit(ink);
  const site = new THREE.Group();
  kit.ground(site, [20, 16]);
  kit.box(site, [20, 0.04, 1.4], [0, 0, 6.6], COLOURS.path);

  // the four wings round the court
  const H = 2.4;
  kit.room(site, [10, H, 1.8], [0, -4.1]);
  kit.room(site, [10, H, 1.8], [0, 4.1]);
  kit.room(site, [1.8, H, 6.4], [-4.1, 0]);
  kit.room(site, [1.8, H, 6.4], [4.1, 0]);
  // arches all round the inside of the court, and statues in it
  for (let i = -2; i <= 2; i++) {
    kit.opening(site, [0.8, 1.5], [i * 1.3, 0.2, -3.19]);
    kit.opening(site, [0.8, 1.5], [i * 1.3, 0.2, 3.19], Math.PI);
  }
  for (let i = -1; i <= 1; i++) {
    kit.opening(site, [0.8, 1.5], [-3.19, 0.2, i * 1.3], Math.PI / 2);
    kit.opening(site, [0.8, 1.5], [3.19, 0.2, i * 1.3], -Math.PI / 2);
  }
  kit.box(site, [6.4, 0.06, 6.4], [0, 0, 0], COLOURS.path);
  for (const [x, z] of [[-1.6, -1.2], [1.6, -1.2], [-1.6, 1.2], [1.6, 1.2]]) {
    kit.box(site, [0.5, 0.4, 0.5], [x, 0, z], COLOURS.stoneDark);
    kit.box(site, [0.22, 0.6, 0.22], [x, 0.4, z]);
  }
  // taller blocks at the corners
  for (const [x, z] of [[-5, -5], [5, -5], [-5, 5], [5, 5]]) kit.room(site, [2.6, 3.2, 2.6], [x, z], 0, COLOURS.stoneDark);
  // the front wing and its door
  kit.room(site, [4.2, 2, 2.2], [-3.4, 6.6 - 0.2]);
  kit.opening(site, [1, 1.4], [-3.4, 0.01, 7.51]);
  // the walled yard on the right
  kit.wall(site, [[6.6, 1.2], [9.4, 1.2], [9.4, 7], [6.6, 7], [6.6, 1.2]], 0.4, 0.2);
  kit.box(site, [2.6, 0.06, 5.6], [8, 0, 4.1], COLOURS.hill);

  [[-8.8, -2.4, 1.0], [-8.6, 2.8, 0.95], [8.6, -4.4, 1.05], [-1, -7.2, 0.9], [-8.6, 7.4, 0.9]].forEach(([x, z, s], i) =>
    kit.tree(site, [x, z], s, i, i % 2 === 1),
  );
  return site;
}
