// SPIKE: Barikot (ancient Bazira), from its drawing: the dug-up city, its
// streets and blocks of rooms laid out in low walls, under the steep
// mountains of the Swat valley.
import * as THREE from "three";
import { makeKit } from "./kit.js";

export function buildBarikot(ink) {
  const kit = makeKit(ink);
  const site = new THREE.Group();
  kit.ground(site, [22, 20.6], [0, -1.3]);
  // the mountains behind
  kit.mountain(site, [-6.4, -7.2], 3.6, 4.2, 0.4);
  kit.mountain(site, [-1.0, -7.6], 3.0, 3.2, 0.2);
  kit.mountain(site, [4.6, -7.2], 4.0, 5.0, 0.5);
  kit.mountain(site, [8.5, -6.8], 2.4, 2.6, 0.1);

  // the city wall and its blocks
  kit.wall(site, [[-9, -3.4], [9, -3.4], [9, 7.6], [-9, 7.6], [-9, -3.4]], 0.6, 0.38);
  const block = (x, z, w, d, split) => {
    kit.wall(site, [[x, z], [x + w, z], [x + w, z + d], [x, z + d], [x, z]], 0.5, 0.28);
    if (split === "v") kit.wall(site, [[x + w / 2, z], [x + w / 2, z + d * 0.7]], 0.5, 0.28);
    if (split === "h") kit.wall(site, [[x, z + d / 2], [x + w * 0.65, z + d / 2]], 0.5, 0.28);
  };
  block(-8, -2.4, 4, 3, "v");
  block(-3, -2.4, 3.4, 3, "h");
  block(1.4, -2.4, 3.2, 2.4);
  block(5.6, -2.4, 2.6, 4, "h");
  block(-8, 2, 3, 2.4, "h");
  block(-4, 2, 4.2, 4.6, "v");
  block(1.2, 1.4, 3.4, 2.6, "v");
  block(1.2, 5, 3, 1.8);
  block(5.6, 3, 2.6, 3.6, "v");
  block(-8, 5.4, 2.4, 1.6);

  [[-10.0, 2.0, 0.9, true], [-10.0, 6.4, 0.9, true], [10.0, 0.6, 0.9, true], [10.0, 5.6, 0.95, true], [-3.0, 8.6, 0.85, true], [3.6, -4.4, 0.8, true]].forEach(
    ([x, z, s, tall], i) => kit.tree(site, [x, z], s, i, tall),
  );
  return site;
}
