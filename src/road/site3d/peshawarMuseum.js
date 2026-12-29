// SPIKE: Peshawar Museum, from its drawing: the great hall round a court,
// arcaded on both storeys and parapeted along its roofs, taller blocks at
// its corners, the entrance wing out in front with its porch, statues in
// the court, and a walled yard to the side.
import * as THREE from "three";
import { COLOURS, makeKit } from "./kit.js";

const OUT = 5.2;
const IN = 3.0;
const H = 3.4;

export function buildPeshawarMuseum(ink) {
  const kit = makeKit(ink);
  const site = new THREE.Group();
  kit.ground(site, [20, 17]);
  kit.box(site, [20, 0.04, 1.4], [0, 0, 7.3], COLOURS.path);
  kit.box(site, [1.3, 0.04, 17], [-8.8, 0, 0], COLOURS.path);

  // the four ranges round the court, parapeted
  const deep = OUT - IN;
  const mid = (OUT + IN) / 2;
  kit.room(site, [OUT * 2, H, deep], [0, -mid]);
  kit.room(site, [OUT * 2, H, deep], [0, mid]);
  kit.room(site, [deep, H, IN * 2], [-mid, 0]);
  kit.room(site, [deep, H, IN * 2], [mid, 0]);
  for (const half of [OUT, IN + 0.16]) {
    for (const s of [-1, 1]) {
      kit.box(site, [half * 2, 0.3, 0.2], [0, H, s * (half - 0.1)], COLOURS.stoneDark);
      kit.box(site, [0.2, 0.3, half * 2 - 0.4], [s * (half - 0.1), H, 0], COLOURS.stoneDark);
    }
  }
  // arches round the court, both storeys, with a ledge between
  for (let i = -2; i <= 2; i++) {
    const at = i * 1.15;
    for (const y of [0.15, 1.85]) {
      kit.opening(site, [0.7, 1.35], [at, y, -IN - 0.01]);
      kit.opening(site, [0.7, 1.35], [at, y, IN + 0.01], Math.PI);
      kit.opening(site, [0.7, 1.35], [-IN - 0.01, y, at], Math.PI / 2);
      kit.opening(site, [0.7, 1.35], [IN + 0.01, y, at], -Math.PI / 2);
    }
  }
  for (const s of [-1, 1]) {
    kit.box(site, [IN * 2, 0.12, 0.22], [0, 1.68, s * (IN - 0.1)], COLOURS.stoneDark);
    kit.box(site, [0.22, 0.12, IN * 2], [s * (IN - 0.1), 1.68, 0], COLOURS.stoneDark);
  }
  // arched windows along the outside, front and left
  for (let i = 0; i < 6; i++) {
    const at = -OUT + 1.2 + i * ((OUT * 2 - 2.4) / 5);
    for (const y of [0.5, 2.1]) {
      kit.opening(site, [0.5, 1.0], [at, y, OUT + 0.01]);
      kit.opening(site, [0.5, 1.0], [-OUT - 0.01, y, at], -Math.PI / 2);
    }
  }

  // the court: paved, statues on plinths
  kit.box(site, [IN * 2, 0.06, IN * 2], [0, 0, 0], COLOURS.path);
  for (const [x, z] of [[-1.3, -1.1], [1.3, -1.1], [-1.3, 1.1], [1.3, 1.1]]) {
    kit.box(site, [0.55, 0.45, 0.55], [x, 0, z], COLOURS.stoneDark);
    const figure = kit.add(site, new THREE.CylinderGeometry(0.12, 0.2, 0.75, 10), COLOURS.stone, { curved: true, crease: 80 });
    figure.position.set(x, 0.82, z);
    const head = kit.add(site, new THREE.SphereGeometry(0.13, 10, 8), COLOURS.stone, { curved: true, crease: 80 });
    head.position.set(x, 1.3, z);
  }

  // taller blocks at the corners, each with its own parapet
  for (const [x, z] of [[-OUT, -OUT], [OUT, -OUT], [-OUT, OUT], [OUT, OUT]]) {
    kit.room(site, [2.4, H + 1.1, 2.4], [x, z], 0, COLOURS.stoneDark);
    kit.box(site, [2.6, 0.25, 2.6], [x, H + 1.1, z]);
    kit.opening(site, [0.5, 1.0], [x, 2.6, z + 1.21]);
    kit.opening(site, [0.5, 1.0], [x - 1.21, 2.6, z], -Math.PI / 2);
  }

  // the entrance wing out in front, its porch on posts and its door
  kit.room(site, [3.6, 2.6, 1.6], [-1.4, OUT + 0.8]);
  kit.box(site, [3.0, 0.2, 1.1], [-1.4, 2.2, OUT + 2.1]);
  for (const x of [-2.7, -1.9, -0.9, -0.1]) kit.box(site, [0.16, 2.2, 0.16], [x, 0, OUT + 2.55], COLOURS.stone);
  kit.opening(site, [1.0, 1.6], [-1.4, 0.02, OUT + 1.61]);
  kit.stairs(site, [-1.4, 0, OUT + 3.0], { w: 2.2, rise: 0.3, run: 0.6, n: 3, turn: Math.PI });

  // the walled yard on the right
  kit.wall(site, [[7.0, 0.6], [9.6, 0.6], [9.6, 6.6], [7.0, 6.6], [7.0, 0.6]], 0.5, 0.22);
  kit.box(site, [2.4, 0.06, 5.8], [8.3, 0, 3.6], COLOURS.hill);

  [[-9.2, -3.0, 1.0], [-9.0, 3.0, 0.95], [8.6, -4.4, 1.05], [-1, -7.6, 0.9], [-7.6, 7.6, 0.9], [5.4, -7.2, 0.85]].forEach(([x, z, s], i) =>
    kit.tree(site, [x, z], s, i, i % 2 === 1),
  );
  return site;
}
