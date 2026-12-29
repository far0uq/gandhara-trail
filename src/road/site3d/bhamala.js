// Bhamala Stupa, from its photos: on a spur above the river, a great cross-
// shaped stupa - a stepped square core with a stair out on every side, its
// top worn to a mound - ringed by the bases of votive stupas, and the walls
// of the monastery beside it.
import * as THREE from "three";
import { COLOURS, makeKit } from "./kit.js";

const HILL = 2;

export function buildBhamala(ink) {
  const kit = makeKit(ink);
  const site = new THREE.Group();

  const hill = kit.add(site, new THREE.CylinderGeometry(7.6, 8.8, HILL, 48), COLOURS.hill, { curved: true, crease: 80 });
  hill.position.y = HILL / 2 - 0.2;
  hill.userData.ground = true;
  const top = new THREE.Group();
  top.position.y = HILL - 0.2;
  site.add(top);

  // the cross: a stepped core, a stepped arm out each side, a stair up each arm
  const core = kit.steps(top, [0, 0, 0], { size: 4.6, tiers: 4, rise: 0.55, inset: 0.3 });
  for (let i = 0; i < 4; i++) {
    const arm = new THREE.Group();
    kit.steps(arm, [0, 0, 3.0], { size: 1.9, tiers: 3, rise: 0.5, inset: 0.18 });
    for (let s = 0; s < 6; s++) kit.box(arm, [0.9, 0.26 * (s + 1), 0.3], [0, 0, 4.25 - s * 0.24]);
    arm.rotation.y = (i * Math.PI) / 2;
    top.add(arm);
  }
  // the worn top: a squat broken drum and a mound of rubble and grass
  const drum = kit.add(top, new THREE.CylinderGeometry(1.5, 1.7, 0.6, 32), COLOURS.stoneDark, { curved: true, crease: 80 });
  drum.position.y = core + 0.3;
  kit.dome(top, 1.5, [0, core + 0.6, 0], { squash: 0.55, cut: 0.7, colour: COLOURS.stone });
  const rubble = kit.add(top, new THREE.CylinderGeometry(0.95, 0.95, 0.12, 24), COLOURS.ruin, { crease: 80 });
  rubble.position.y = core + 0.6 + 1.5 * Math.cos(0.7) * 0.55;

  // the votive stupas' bases, round the cross
  for (let i = 0; i < 16; i++) {
    // two left out where the monastery stands
    if (i === 9 || i === 10) continue;
    const a = (i / 16) * Math.PI * 2 + Math.PI / 16;
    kit.box(top, [0.8, 0.35, 0.8], [Math.sin(a) * 6, 0, Math.cos(a) * 6], COLOURS.stoneDark);
  }
  // the monastery's walls, off to one side, on the hilltop with the rest
  kit.cell(top, [2.4, 0.7, 2.0], [-4.0, -4.0], 0.2);

  [[5.4, 4.8, 0.9], [6.8, 0.6, 1.0], [-6.6, 2.8, 0.9], [3.0, -6.4, 0.9], [-1.4, 6.8, 0.85]].forEach(([x, z, s], i) =>
    kit.tree(top, [x, z], s, i + 30),
  );

  return site;
}
