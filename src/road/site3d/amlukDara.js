// SPIKE: Amluk-dara stupa, from its drawing: the great stupa on its square
// base with a stair up the front, the drum and the tall dome grassed over at
// the top, a ring of little shrines round it, and the hills' trees behind.
import * as THREE from "three";
import { COLOURS, makeKit } from "./kit.js";

export function buildAmlukDara(ink) {
  const kit = makeKit(ink);
  const site = new THREE.Group();
  kit.ground(site, [20, 20]);
  // the path down past it
  const path = kit.box(site, [1.2, 0.04, 12], [-7.4, 0, -1], COLOURS.path);
  path.rotation.y = 0.35;

  // the base, the stair, the drum, the dome
  const top = kit.steps(site, [0, 0, 0], { size: 8.4, tiers: 2, rise: 0.6, inset: 0.4 });
  kit.stairs(site, [0, 0, 4.9], { w: 1.6, rise: 1.2, run: 1.6, n: 6 });
  const drum = kit.add(site, new THREE.CylinderGeometry(3.4, 3.5, 1.2, 48), COLOURS.stone, { curved: true, crease: 80 });
  drum.position.y = top + 0.6;
  const ledge = kit.add(site, new THREE.CylinderGeometry(3.25, 3.25, 0.18, 48), COLOURS.stoneDark, { curved: true, crease: 80 });
  ledge.position.y = top + 1.29;
  kit.dome(site, 3.2, [0, top + 1.38, 0], { squash: 0.85, colour: COLOURS.stoneDark });
  // the grass grown over its top
  const grass = kit.add(site, new THREE.SphereGeometry(3.22, 40, 10, 0, Math.PI * 2, 0, 0.75), COLOURS.ruin, { curved: true, crease: 80 });
  grass.scale.y = 0.85;
  grass.position.y = top + 1.38;

  // the ring of little shrines
  for (let i = 0; i < 22; i++) {
    const a = (i / 22) * Math.PI * 2;
    if (Math.abs(a) < 0.2 || Math.abs(a - Math.PI * 2) < 0.2) continue;
    kit.cell(site, [1.1, 0.5, 1.1], [Math.sin(a) * 6.6, Math.cos(a) * 6.6], -a, 0.15);
  }
  kit.cell(site, [1.4, 0.4, 1], [3.6, -8.6], 0.2);
  kit.cell(site, [1.2, 0.4, 1], [6.4, -8.0], -0.1);

  [[-6.4, -8.6, 1.0], [-3.0, -9.0, 1.1], [0.6, -9.2, 1.0], [8.8, -6.4, 1.05], [-9.0, -4.4, 0.95], [-8.8, 7.6, 1.0], [8.6, 7.8, 1.0], [9.2, 2.0, 0.9]].forEach(
    ([x, z, s], i) => kit.tree(site, [x, z], s, i),
  );
  return site;
}
