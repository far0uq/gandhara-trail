// Taxila Museum, from its photos: a long stone hall under a hipped roof, its
// porch's great arched window over the door, windows down both wings, a round
// bed out front, and cypresses and round trees in the garden.
import * as THREE from "three";
import { COLOURS, makeKit } from "./kit.js";

export function buildTaxilaMuseum(ink) {
  const kit = makeKit(ink);
  const site = new THREE.Group();

  // the garden, and the paths through it
  kit.box(site, [19, 0.3, 14], [0, -0.3, 1.5], COLOURS.earth);
  kit.box(site, [2.2, 0.04, 6], [0, 0, 5.4], COLOURS.path);
  kit.box(site, [14, 0.04, 1.4], [0, 0, 3.0], COLOURS.path);

  // the hall: a stone plinth, the walls, the hipped roof
  kit.box(site, [12.6, 0.35, 4.6], [0, 0, 0], COLOURS.stoneDark);
  kit.box(site, [12, 2.2, 4], [0, 0.35, 0]);
  // a square pyramid's frustum, turned square to the hall, then stretched
  const hip = new THREE.CylinderGeometry(0.45, 1, 1.3, 4, 1).rotateY(Math.PI / 4);
  const roof = kit.add(site, hip, COLOURS.roof, { crease: 20 });
  roof.scale.set(12.8 / Math.SQRT2, 1, 4.8 / Math.SQRT2);
  roof.position.y = 2.55 + 0.65;

  // the porch, out in front, its gable over the arched window
  kit.box(site, [3.4, 3.1, 1.4], [0, 0.35, 2.6]);
  const tri = new THREE.Shape([new THREE.Vector2(-1.8, 0), new THREE.Vector2(1.8, 0), new THREE.Vector2(0, 0.9)]);
  const gable = kit.add(site, new THREE.ExtrudeGeometry(tri, { depth: 1.5, bevelEnabled: false }), COLOURS.roof, { crease: 20 });
  gable.position.set(0, 3.45, 1.85);
  kit.opening(site, [1.9, 1.3], [0, 2.0, 3.31]);
  kit.opening(site, [1.1, 1.5], [0, 0.35, 3.31]);
  // steps up to it
  kit.box(site, [2.2, 0.12, 0.5], [0, 0, 3.55], COLOURS.stoneDark);

  // the wings' windows, front and back
  for (const x of [-4.9, -3.6, -2.4, 2.4, 3.6, 4.9]) {
    kit.opening(site, [0.6, 1.2], [x, 0.9, 2.01]);
    kit.opening(site, [0.6, 1.2], [x, 0.9, -2.01], Math.PI);
  }
  for (const z of [-0.9, 0.9]) {
    kit.opening(site, [0.6, 1.2], [6.01, 0.9, z], Math.PI / 2);
    kit.opening(site, [0.6, 1.2], [-6.01, 0.9, z], -Math.PI / 2);
  }

  // the round bed out front, with low shrubs in it
  const bed = kit.add(site, new THREE.CylinderGeometry(1.2, 1.25, 0.25, 32), COLOURS.stoneDark, { curved: true, crease: 80 });
  bed.position.set(0, 0.12, 6.4);
  [[-0.45, 6.2], [0.45, 6.3], [0, 6.85], [0.1, 5.9]].forEach(([x, z], i) => kit.tree(site, [x, z], 0.32, i + 20));

  // cypresses by the porch, round trees round the garden
  kit.tree(site, [-2.2, 3.6], 0.9, 1, true);
  kit.tree(site, [2.2, 3.6], 0.9, 2, true);
  [[-8.2, 5.8, 1.1], [-8.6, -2.4, 1.0], [8.3, 5.4, 1.05], [8.4, -3.0, 1.15], [-5.2, -5.0, 0.9], [4.6, -5.1, 0.95]].forEach(
    ([x, z, s], i) => kit.tree(site, [x, z], s, i + 3),
  );
  [[-6.4, 7.2], [6.2, 7.4]].forEach(([x, z], i) => kit.tree(site, [x, z], 0.85, i + 9, true));

  return site;
}
