// SPIKE: Sethi House, from its drawing: a merchant's haveli, two storeys
// round a square inner court with a gallery and a little fountain, its
// carved wooden fronts facing in, the old town's lanes round it.
import * as THREE from "three";
import { COLOURS, makeKit } from "./kit.js";

export function buildSethiHouse(ink) {
  const kit = makeKit(ink);
  const site = new THREE.Group();
  kit.ground(site, [20, 18]);
  // the lanes
  kit.box(site, [20, 0.04, 1.6], [0, 0, 7.4], COLOURS.path);
  kit.box(site, [1.6, 0.04, 18], [-8.6, 0, 0], COLOURS.path);

  // the house: four ranges round the court, the back one taller
  kit.room(site, [11, 3.4, 2.2], [0, -4.4]);
  kit.room(site, [11, 2.8, 2.2], [0, 4.4]);
  kit.room(site, [2.2, 3.0, 6.6], [-4.4, 0]);
  kit.room(site, [2.2, 3.0, 6.6], [4.4, 0]);
  // the court: paved, a gallery rail all round and a fountain
  kit.box(site, [6.6, 0.06, 6.6], [0, 0, 0], COLOURS.path);
  const rail = new THREE.Group();
  kit.wall(rail, [[-2.9, -2.9], [2.9, -2.9], [2.9, 2.9], [-2.9, 2.9], [-2.9, -2.9]], 0.25, 0.1, COLOURS.roof);
  rail.position.y = 1.5;
  site.add(rail);
  for (const [x, z] of [[-2.9, -2.9], [2.9, -2.9], [2.9, 2.9], [-2.9, 2.9]]) kit.box(site, [0.18, 1.5, 0.18], [x, 0, z], COLOURS.roof);
  const pool = kit.add(site, new THREE.CylinderGeometry(0.7, 0.75, 0.3, 24), COLOURS.stoneDark, { curved: true, crease: 80 });
  pool.position.set(0, 0.15, 0);
  // the carved doors and windows round the court, both storeys
  for (let i = -1; i <= 1; i++) {
    for (const y of [0.1, 1.85]) {
      kit.opening(site, [0.8, 1.2], [i * 1.4, y, -3.29]);
      kit.opening(site, [0.8, 1.2], [i * 1.4, y, 3.29], Math.PI);
      kit.opening(site, [0.8, 1.2], [-3.29, y, i * 1.4], Math.PI / 2);
      kit.opening(site, [0.8, 1.2], [3.29, y, i * 1.4], -Math.PI / 2);
    }
  }
  // the gate on the lane
  kit.opening(site, [1.1, 1.8], [-1.6, 0.01, 5.51]);
  kit.room(site, [2.4, 0.6, 1], [5.6, 6.6], 0, COLOURS.stoneDark);

  [[-7.4, -7.4, 1.0], [7.6, -7.2, 1.05], [7.8, 1.2, 0.95], [-7.4, 4.8, 0.9], [8.6, 8.2, 0.8]].forEach(([x, z, s], i) =>
    kit.tree(site, [x, z], s, i),
  );
  return site;
}
