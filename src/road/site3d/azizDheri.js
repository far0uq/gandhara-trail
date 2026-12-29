// SPIKE: Aziz Dheri, from its drawing: the dug-up town, a maze of low walls,
// with two round stupa bases and a smaller one in the precinct at the back.
import * as THREE from "three";
import { COLOURS, makeKit } from "./kit.js";

export function buildAzizDheri(ink) {
  const kit = makeKit(ink);
  const site = new THREE.Group();
  kit.ground(site, [20, 17]);

  // the stupa precinct at the back, and its round bases in tiers
  kit.wall(site, [[-8.6, -3.4], [-8.6, -7.6], [8.6, -7.6], [8.6, -1.2]], 0.6, 0.35);
  const base = (x, z, r, tiers) => {
    for (let i = 0; i < tiers; i++) {
      const c = kit.add(site, new THREE.CylinderGeometry(r - i * 0.6, r - i * 0.6 + 0.05, 0.4, 40), i % 2 ? COLOURS.stoneDark : COLOURS.stone, { curved: true, crease: 80 });
      c.position.set(x, 0.2 + i * 0.4, z);
    }
  };
  base(-3.4, -5.4, 1.9, 3);
  base(1.4, -5.2, 2.4, 3);
  base(5.4, -4.8, 1.1, 2);

  // the town's rooms and lanes
  const runs = [
    [[-8.6, -1.6], [-4.2, -1.6], [-4.2, 0.4]],
    [[-2.6, -2.4], [-2.6, -0.4], [-0.2, -0.4], [-0.2, -2.4]],
    [[1.4, -2.2], [4.6, -2.2], [4.6, -0.2], [2.6, -0.2]],
    [[-8.2, 1.6], [-5.8, 1.6], [-5.8, 3.8], [-8.2, 3.8], [-8.2, 1.6]],
    [[-4.2, 2.2], [-1.4, 2.2], [-1.4, 4.4]],
    [[0.6, 1.4], [3.2, 1.4], [3.2, 4.2], [6.6, 4.2], [6.6, 1.4], [8.6, 1.4], [8.6, 7.4], [4.6, 7.4], [4.6, 5.6]],
    [[-6.8, 5.6], [-3.6, 5.6], [-3.6, 7.6], [-6.8, 7.6], [-6.8, 5.6]],
    [[-2.2, 6.0], [1.8, 6.0], [1.8, 7.8]],
    [[5.6, -0.6], [8.6, -0.6]],
    [[0.6, 1.4], [0.6, 3.6], [-0.8, 3.6]],
  ];
  runs.forEach((run) => kit.wall(site, run, 0.55, 0.32));

  [[-9.4, -6.4, 1.0], [-9.4, 6.6, 1.05], [9.4, -6.0, 1.0], [9.4, 4.0, 0.9], [-1.0, 8.4, 0.85], [7.0, -8.4, 0.9], [-6.0, -8.6, 0.85]].forEach(
    ([x, z, s], i) => kit.tree(site, [x, z], s, i),
  );
  return site;
}
