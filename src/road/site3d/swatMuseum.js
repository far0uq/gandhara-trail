// SPIKE: Swat Museum, from its drawing: the brick-faced hall with its
// pillared entrance and steps, two dark glazed wings beside it, the lawn and
// its low wall in front, and trees behind.
import * as THREE from "three";
import { COLOURS, makeKit } from "./kit.js";

export function buildSwatMuseum(ink) {
  const kit = makeKit(ink);
  const site = new THREE.Group();
  kit.ground(site, [20, 17]);

  // the central hall, brick-faced, a lip round its roof
  kit.room(site, [6, 3.6, 5], [0, -2.4], 0, COLOURS.brick);
  kit.box(site, [6.3, 0.25, 5.3], [0, 3.6, -2.4]);
  // its entrance: a porch on pillars, a dark doorway, steps down
  kit.box(site, [3, 0.3, 1.4], [0, 2.4, 0.7]);
  for (const x of [-1.2, -0.4, 0.4, 1.2]) {
    const p = kit.add(site, new THREE.CylinderGeometry(0.12, 0.12, 2.4, 12), COLOURS.white, { curved: true, crease: 80 });
    p.position.set(x, 1.2, 1.2);
  }
  kit.opening(site, [1.6, 2.1], [0, 0.01, 0.11]);
  kit.stairs(site, [0, 0, 2.2], { w: 3, rise: 0.4, run: 1, n: 3 });

  // the glazed wings, their windows in a grid
  const line = new THREE.LineBasicMaterial({ color: "#d9c3a0" });
  const wing = (x, z, w, h, d) => {
    kit.room(site, [w, h, d], [x, z], 0, COLOURS.glass);
    const pts = [];
    const face = z + d / 2 + 0.01;
    for (let i = 1; i < 8; i++) pts.push(new THREE.Vector3(x - w / 2 + (w * i) / 8, 0.2, face), new THREE.Vector3(x - w / 2 + (w * i) / 8, h - 0.2, face));
    for (let j = 1; j < 6; j++) pts.push(new THREE.Vector3(x - w / 2 + 0.1, (h * j) / 6, face), new THREE.Vector3(x + w / 2 - 0.1, (h * j) / 6, face));
    site.add(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(pts), line));
  };
  wing(-5.4, -0.8, 4.4, 2.8, 4.2);
  wing(5.2, -3.8, 4, 3, 4.2);

  // the lawn in front, its low wall, the gate
  kit.box(site, [8, 0.08, 4.6], [2.6, 0, 5.6], COLOURS.hill);
  kit.wall(site, [[-1.4, 3.3], [-1.4, 7.9], [6.6, 7.9], [6.6, 3.3], [3.2, 3.3]], 0.35, 0.2);
  kit.room(site, [1.2, 0.6, 0.8], [-2.4, 4.8], 0, COLOURS.stoneDark);
  [[1.4, 7.4], [3, 7.4], [4.6, 7.4]].forEach(([x, z], i) => kit.tree(site, [x, z], 0.35, i + 20));

  [[-8.6, -5.6, 1.1], [-4.6, -7.2, 1.0], [-0.6, -7.6, 1.05], [3.6, -7.6, 1.0], [8.4, -6.8, 1.0], [8.6, 1.6, 0.9], [-8.6, 5.4, 0.9]].forEach(
    ([x, z, s], i) => kit.tree(site, [x, z], s, i),
  );
  return site;
}
