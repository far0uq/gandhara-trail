// SPIKE: Takht-i-Bahi, from its drawing: the court of stupas, the main stupa
// on its stepped base ringed by votive ones, chapels all round the court,
// the tall roofless assembly hall behind, and stairs down the terraces.
import * as THREE from "three";
import { COLOURS, makeKit } from "./kit.js";

export function buildTakhtIBahi(ink) {
  const kit = makeKit(ink);
  const site = new THREE.Group();
  kit.ground(site, [20, 18]);
  // the terrace the court stands on
  kit.box(site, [12, 0.8, 11], [-0.6, 0, 0.6], COLOURS.stoneDark);
  const deck = new THREE.Group();
  deck.position.y = 0.8;
  site.add(deck);

  // the main stupa: square base in steps, drum, dome, umbrellas
  const top = kit.steps(deck, [0, 0, 0.6], { size: 3, tiers: 2, rise: 0.4, inset: 0.35 });
  const drum = kit.add(deck, new THREE.CylinderGeometry(0.85, 0.9, 0.7, 32), COLOURS.stone, { curved: true, crease: 80 });
  drum.position.set(0, top + 0.35, 0.6);
  kit.dome(deck, 0.85, [0, top + 0.7, 0.6]);
  kit.box(deck, [0.4, 0.25, 0.4], [0, top + 1.55, 0.6]);
  for (let i = 0; i < 3; i++) {
    const u = kit.add(deck, new THREE.CylinderGeometry(0.42 - i * 0.1, 0.42 - i * 0.1, 0.06, 16), COLOURS.stone, { crease: 80 });
    u.position.set(0, top + 1.95 + i * 0.3, 0.6);
  }
  const mast = kit.add(deck, new THREE.CylinderGeometry(0.04, 0.04, 1, 8), COLOURS.stone, { crease: 80 });
  mast.position.set(0, top + 2.2, 0.6);
  // the votive stupas round it
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    kit.votive(deck, [Math.sin(a) * 2.6, 0.6 + Math.cos(a) * 2.6], 0.9);
  }
  // the chapels round the court, roofed
  const ring = [];
  for (let i = -2; i <= 2; i++) ring.push([i * 1.5, -3.6], [i * 1.5, 4.8]);
  for (let i = -1; i <= 2; i++) ring.push([-4.4, -0.6 + i * 1.4]);
  for (let i = -1; i <= 2; i++) ring.push([4.4, -0.6 + i * 1.4]);
  ring.forEach(([x, z]) => {
    if (Math.abs(x) < 0.5 && z > 0) return;
    kit.room(deck, [1.2, 1.3, 1.2], [x, z]);
    kit.opening(deck, [0.45, 0.8], [x, 0.01, z + (z > 4 ? -0.61 : z < -3 ? 0.61 : 0)], z > 4 ? Math.PI : 0);
  });
  // the assembly hall behind: tall, roofless
  kit.cell(site, [3, 3.4, 3], [5.6, -6.2], 0, 0.3);
  // the monastery cells on the left
  kit.cell(site, [3.4, 1.6, 3.4], [-8, -4.8], 0, 0.28);
  kit.cell(site, [2.4, 1.2, 2.4], [-8.4, -1], 0, 0.24);
  // stairs up to the terrace
  kit.stairs(site, [0, 0, 7.4], { w: 1.8, rise: 0.8, run: 1.6, n: 5 });
  kit.stairs(site, [-6.9, 0, 3.6], { w: 1.4, rise: 0.8, run: 1.4, n: 5, turn: -Math.PI / 2 });
  kit.box(site, [1.4, 0.04, 3.8], [-8, 0, 7.05], COLOURS.path);

  [[8.4, 4.2, 1.0], [8.6, 0.4, 0.9], [-1.6, -8.4, 0.85], [-9.0, 7.6, 0.9], [8.4, 8.2, 0.85]].forEach(([x, z, s], i) =>
    kit.tree(site, [x, z], s, i),
  );
  return site;
}
