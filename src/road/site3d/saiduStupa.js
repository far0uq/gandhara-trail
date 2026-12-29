// SPIKE: Saidu Sharif stupa, from its drawing: the great square podium with
// its stair up the front, the round drum and low broken dome on it, and rows
// of small stupa bases and cells round the court.
import * as THREE from "three";
import { COLOURS, makeKit } from "./kit.js";

export function buildSaiduStupa(ink) {
  const kit = makeKit(ink);
  const site = new THREE.Group();
  kit.ground(site, [20, 18]);

  // the podium and its stair
  kit.box(site, [8, 1.4, 8], [0, 0, -0.6], COLOURS.stoneDark);
  kit.box(site, [7.2, 0.3, 7.2], [0, 1.4, -0.6]);
  kit.stairs(site, [0, 0, 4.6], { w: 2.2, rise: 1.4, run: 2.2, n: 7 });
  // the drum and the dome, its top a broken floor
  const drum = kit.add(site, new THREE.CylinderGeometry(2.9, 3, 0.9, 48), COLOURS.stone, { curved: true, crease: 80 });
  drum.position.set(0, 1.7 + 0.45, -0.6);
  kit.dome(site, 2.8, [0, 2.6, -0.6], { squash: 0.45, cut: 0.8 });
  const cap = kit.add(site, new THREE.CylinderGeometry(2.8 * Math.sin(0.8), 2.8 * Math.sin(0.8), 0.08, 32), COLOURS.ruin, { crease: 80 });
  cap.position.set(0, 2.6 + 2.8 * Math.cos(0.8) * 0.45, -0.6);

  // the court's small stupa bases and cells, in rows
  for (let i = 0; i < 6; i++) {
    kit.box(site, [0.9, 0.35, 0.9], [-8.4 + (i % 2) * 1.2, 0, 0.6 + Math.floor(i / 2) * 1.6], COLOURS.stoneDark);
    kit.cell(site, [1.4, 0.5, 1.2], [6.6, -1 + i * 1.5], 0, 0.14);
    kit.cell(site, [1.4, 0.5, 1.2], [8.2, -1 + i * 1.5], 0, 0.14);
  }
  for (let i = 0; i < 4; i++) kit.box(site, [1, 0.4, 1], [-5.6 + i * 1.3, 0, 7], i % 2 ? COLOURS.stone : COLOURS.stoneDark);
  kit.wall(site, [[-9, -5.4], [-4.4, -5.4]], 0.4, 0.2);
  kit.cell(site, [2.4, 0.5, 1.6], [6.6, -6.8], 0, 0.16);

  [[-8.4, -7.2, 1.0], [-5.2, -7.6, 0.95], [-1.6, -7.8, 0.9], [2.2, -7.6, 0.95], [-9.0, -3.0, 0.9], [3.4, 7.6, 0.8]].forEach(([x, z, s], i) =>
    kit.tree(site, [x, z], s, i),
  );
  return site;
}
