// SPIKE: Jamal Garhi, from its drawing: on the hilltop, the round stupa
// court ringed with chapels, and below it the monastery's square of cells,
// stairs between, and rooms scattered down the slope.
import * as THREE from "three";
import { COLOURS, makeKit } from "./kit.js";

export function buildJamalGarhi(ink) {
  const kit = makeKit(ink);
  const site = new THREE.Group();
  kit.ground(site, [20, 18]);
  // the hill at the back, the round court on it
  const hill = kit.add(site, new THREE.CylinderGeometry(5.2, 6.6, 1.6, 40), COLOURS.hill, { curved: true, crease: 80 });
  hill.position.set(1.4, 0.8, -3.6);
  const top = new THREE.Group();
  top.position.set(1.4, 1.6, -3.6);
  site.add(top);
  const base = kit.add(top, new THREE.CylinderGeometry(1.8, 1.9, 0.6, 40), COLOURS.stoneDark, { curved: true, crease: 80 });
  base.position.y = 0.3;
  const drum = kit.add(top, new THREE.CylinderGeometry(1.2, 1.25, 0.5, 40), COLOURS.stone, { curved: true, crease: 80 });
  drum.position.y = 0.85;
  for (let i = 0; i < 18; i++) {
    const a = (i / 18) * Math.PI * 2;
    if (Math.abs(a - Math.PI * 0.12) < 0.2) continue;
    kit.cell(top, [0.9, 0.6, 0.9], [Math.sin(a) * 3.8, Math.cos(a) * 3.8], -a, 0.14);
  }
  // stairs down the hill to the monastery
  kit.stairs(site, [1.8, 0, 2.6], { w: 1.1, rise: 1.6, run: 2, n: 6 });

  // the monastery: a square of cells round a court, in front
  const mx = -2.6;
  const mz = 4.4;
  kit.box(site, [7, 0.5, 6], [mx, 0, mz], COLOURS.stoneDark);
  const deck = new THREE.Group();
  deck.position.set(mx, 0.5, mz);
  site.add(deck);
  for (let i = 0; i < 5; i++) {
    kit.cell(deck, [1.2, 0.9, 1.2], [-2.6 + i * 1.3, -2.3], 0, 0.16);
    kit.cell(deck, [1.2, 0.9, 1.2], [-2.6 + i * 1.3, 2.3], 0, 0.16);
  }
  for (let i = 0; i < 3; i++) {
    kit.cell(deck, [1.2, 0.9, 1.2], [-2.9, -1.1 + i * 1.1], 0, 0.16);
    kit.cell(deck, [1.2, 0.9, 1.2], [2.9, -1.1 + i * 1.1], 0, 0.16);
  }
  kit.stairs(site, [mx, 0, mz + 3.6], { w: 1.2, rise: 0.5, run: 1.2, n: 4 });

  // rooms scattered round
  kit.cell(site, [1.6, 0.6, 1.2], [-7.8, -1.6], 0.2);
  kit.cell(site, [1.2, 0.6, 1.6], [7.6, 3.0], -0.1);
  kit.cell(site, [1.4, 0.6, 1.0], [5.4, 6.6], 0);
  kit.cell(site, [1.0, 0.5, 1.0], [-8, 6.8], 0);
  kit.wall(site, [[3.4, 5], [6.4, 5], [6.4, 4]], 0.5, 0.26);

  [[-8.6, -6.6, 1.0], [-7.4, 2.4, 0.95], [8.6, -6.8, 1.0], [8.6, -1.6, 0.9], [8.0, 8.0, 0.85], [-4.6, -7.4, 0.9]].forEach(([x, z, s], i) =>
    kit.tree(site, [x, z], s, i),
  );
  return site;
}
