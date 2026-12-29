// SPIKE: Dharmarajika Stupa & Monastery, from its aerial photos: the great
// stupa's ruined dome on a terraced drum, the paved walk round it, a ring of
// small chapels, a monastery's cells off to one side, and trees.
import * as THREE from "three";
import { COLOURS, makeKit } from "./kit.js";

export function buildDharmarajika(ink) {
  const kit = makeKit(ink);
  const site = new THREE.Group();

  // the ground: a patch of earth, the walk round the stupa a shade darker
  const ground = kit.add(site, new THREE.CylinderGeometry(13.2, 13.2, 0.3, 64), COLOURS.earth, { crease: 80 });
  ground.position.y = -0.15;
  ground.userData.ground = true;
  const walk = kit.add(site, new THREE.RingGeometry(4.4, 6.2, 64), COLOURS.path, { crease: 80 });
  walk.rotation.x = -Math.PI / 2;
  walk.position.y = 0.01;

  // the great stupa: two terraces, then the dome, its top broken off
  const lower = kit.add(site, new THREE.CylinderGeometry(4.3, 4.4, 0.8, 48), COLOURS.stoneDark, { curved: true, crease: 80 });
  lower.position.y = 0.4;
  const upper = kit.add(site, new THREE.CylinderGeometry(3.75, 3.85, 0.7, 48), COLOURS.stone, { curved: true, crease: 80 });
  upper.position.y = 1.15;
  const cut = 0.5;
  const domeGeo = new THREE.SphereGeometry(3.6, 48, 20, 0, Math.PI * 2, cut, Math.PI / 2 - cut);
  const dome = kit.add(site, domeGeo, COLOURS.stone, { curved: true, crease: 80 });
  dome.scale.y = 0.7;
  dome.position.y = 1.5;
  // the broken top: rubble and grass
  const topR = 3.6 * Math.sin(cut);
  const top = kit.add(site, new THREE.CylinderGeometry(topR, topR, 0.12, 32), COLOURS.ruin, { crease: 80 });
  top.position.y = 1.5 + 3.6 * Math.cos(cut) * 0.7;

  // stairs up the drum, on the four sides
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2;
    const stairs = new THREE.Group();
    for (let s = 0; s < 4; s++) kit.box(stairs, [1.2, 0.38 * (s + 1), 0.4], [0, 0, 5.15 - s * 0.36]);
    stairs.rotation.y = a;
    site.add(stairs);
  }

  // the ring of small chapels round the walk, open where the stairs come down
  const chapels = 28;
  for (let i = 0; i < chapels; i++) {
    const a = (i / chapels) * Math.PI * 2;
    const nearStairs = Math.min(...[0, 1, 2, 3, 4].map((k) => Math.abs(a - (k * Math.PI) / 2)));
    if (nearStairs < 0.12) continue;
    kit.cell(site, [1.0, 0.45, 1.0], [Math.sin(a) * 7, Math.cos(a) * 7], -a);
  }

  // the monastery: a courtyard ringed with cells, off to the back left
  const mx = -7.2;
  const mz = -6.6;
  for (let i = 0; i < 4; i++) kit.cell(site, [1.1, 0.55, 1.1], [mx - 1.65 + i * 1.1, mz - 1.65]);
  for (let i = 0; i < 4; i++) kit.cell(site, [1.1, 0.55, 1.1], [mx - 1.65 + i * 1.1, mz + 1.65]);
  for (let i = 1; i < 3; i++) {
    kit.cell(site, [1.1, 0.55, 1.1], [mx - 1.65, mz - 1.65 + i * 1.1]);
    kit.cell(site, [1.1, 0.55, 1.1], [mx + 1.65, mz - 1.65 + i * 1.1]);
  }
  // and the outlines of rooms beyond the ring, on the right
  kit.cell(site, [2.6, 0.4, 1.8], [8.4, -3.2], 0.15);
  kit.cell(site, [1.8, 0.4, 1.8], [7.2, 4.8], -0.3);

  // trees round the edge
  [
    [-9.2, 2.5, 1.15], [-8.4, 5.6, 0.95], [-5.6, 8.6, 1.1], [3.8, 9.3, 1.0],
    [9.4, 1.2, 1.2], [8.6, -6.4, 1.0], [2.6, -9.6, 1.15], [-2.4, -9.8, 0.9],
  ].forEach(([x, z, s], i) => kit.tree(site, [x, z], s, i));

  return site;
}
