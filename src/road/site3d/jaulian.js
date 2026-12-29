// Jaulian, from its photos: on a hilltop, a court of stupas - the main one on
// a stepped square plinth, small votive stupas crowded round it - beside the
// monastery's quadrangle of cells round a sunken court with its tank.
import * as THREE from "three";
import { COLOURS, makeKit } from "./kit.js";

const HILL = 1.6;

export function buildJaulian(ink) {
  const kit = makeKit(ink);
  const site = new THREE.Group();

  const hill = kit.add(site, new THREE.CylinderGeometry(7.8, 8.8, HILL, 48), COLOURS.hill, { curved: true, crease: 80 });
  hill.position.y = HILL / 2 - 0.2;
  hill.userData.ground = true;
  const top = new THREE.Group();
  top.position.y = HILL - 0.2;
  site.add(top);

  // the stupa court: walled, the main stupa in the middle, votives round it
  const sx = -3.6;
  kit.box(top, [6.6, 0.04, 6.6], [sx, 0, 0], COLOURS.path);
  kit.cell(top, [6.6, 1.0, 6.6], [sx, 0], 0, 0.24);
  const plinth = kit.steps(top, [sx, 0, 0], { size: 3.2, tiers: 3, rise: 0.42, inset: 0.32 });
  const drum = kit.add(top, new THREE.CylinderGeometry(0.85, 0.9, 0.5, 24), COLOURS.stone, { curved: true, crease: 80 });
  drum.position.set(sx, plinth + 0.25, 0);
  kit.dome(top, 0.85, [sx, plinth + 0.5, 0], { squash: 0.8, cut: 0.45 });
  for (const [x, z] of [
    [-2.5, -2.5], [-1.2, -2.6], [0.1, -2.6], [1.4, -2.6], [2.5, -2.5],
    [-2.6, -1.2], [-2.6, 0.1], [-2.6, 1.4], [2.6, -1.2], [2.6, 0.1], [2.6, 1.4],
    [-2.5, 2.5], [-1.1, 2.6], [1.1, 2.6], [2.5, 2.5],
  ])
    kit.votive(top, [sx + x, z], 0.85);

  // the monastery: a quadrangle of cells round a sunken court and its tank
  const mx = 3.9;
  const cells = 5;
  const c = 1.15;
  const edge = ((cells - 1) / 2) * c;
  for (let i = 0; i < cells; i++) {
    const o = -edge + i * c;
    kit.cell(top, [c, 1.3, c], [mx + o, -edge]);
    kit.cell(top, [c, 1.3, c], [mx + o, edge]);
    if (i > 0 && i < cells - 1) {
      kit.cell(top, [c, 1.3, c], [mx - edge, o]);
      kit.cell(top, [c, 1.3, c], [mx + edge, o]);
    }
  }
  kit.box(top, [3.4, 0.03, 3.4], [mx, 0, 0], COLOURS.path);
  kit.box(top, [1.1, 0.12, 1.1], [mx, 0, 0], COLOURS.stoneDark);
  kit.water(top, [0.8, 0.8], [mx, 0.13, 0]);
  // the hall between the two
  kit.cell(top, [1.6, 0.7, 2.4], [0.2, 0.2]);

  // trees on the slopes
  [[-5.6, 5.0, 0.9], [-7.0, 0.6, 1.0], [6.6, 4.6, 0.85], [7.0, -2.4, 0.95], [0.6, -6.2, 0.8], [-5.2, -5.0, 0.9], [1.0, 6.0, 0.8]].forEach(
    ([x, z, s], i) => kit.tree(top, [x, z], s, i, i % 2 === 0),
  );

  return site;
}
