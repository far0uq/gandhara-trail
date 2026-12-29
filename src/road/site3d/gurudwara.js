// Gurudwara Sri Panja Sahib, from its photos: the hall on its platform, two
// storeys of arched openings, a ribbed dome with a gold finial and little
// domed kiosks all round its roof; the pool in front, with its walk out to
// the hall, and the long arcades round the court.
import * as THREE from "three";
import { COLOURS, makeKit } from "./kit.js";

export function buildGurudwara(ink) {
  const kit = makeKit(ink);
  const site = new THREE.Group();

  // the paved court, and the pool sunk in it with a rim and a walk across
  kit.box(site, [17, 0.3, 15], [0, -0.3, 0.5], COLOURS.earth);
  kit.box(site, [9.4, 0.25, 6.4], [0, 0, 4.2], COLOURS.stoneDark);
  kit.water(site, [9, 6], [0, 0.26, 4.2]);
  kit.box(site, [1.1, 0.3, 6.6], [0, 0, 4.2], COLOURS.stone);

  // the hall's platform and its two storeys
  kit.box(site, [6.4, 0.5, 6.4], [0, 0, -2.2], COLOURS.stoneDark);
  kit.box(site, [5, 1.9, 5], [0, 0.5, -2.2]);
  kit.box(site, [5.6, 0.18, 5.6], [0, 2.4, -2.2], COLOURS.stoneDark);
  kit.box(site, [4.2, 1.5, 4.2], [0, 2.58, -2.2]);
  kit.box(site, [4.6, 0.16, 4.6], [0, 4.08, -2.2], COLOURS.stoneDark);
  // arched openings on all four sides, on both storeys
  for (let side = 0; side < 4; side++) {
    const turn = (side * Math.PI) / 2;
    const face = new THREE.Group();
    face.rotation.y = turn;
    face.position.set(0, 0, -2.2);
    for (const x of [-1.5, -0.5, 0.5, 1.5]) kit.opening(face, [0.6, 1.2], [x, 0.85, 2.51]);
    for (const x of [-1.2, 0, 1.2]) kit.opening(face, [0.55, 1.0], [x, 2.85, 2.11]);
    site.add(face);
  }

  // the roof: a drum, the great ribbed dome and its finial, kiosks round it
  const roofY = 4.24;
  const drum = kit.add(site, new THREE.CylinderGeometry(1.45, 1.5, 0.55, 32), COLOURS.stone, { curved: true, crease: 80 });
  drum.position.set(0, roofY + 0.27, -2.2);
  kit.dome(site, 1.45, [0, roofY + 0.55, -2.2], { squash: 1.2, ribs: 16 });
  kit.finial(site, [0, roofY + 0.55 + 1.45 * 1.2 - 0.05, -2.2], 1.1);
  for (const [x, z] of [[-1.85, -1.85], [1.85, -1.85], [1.85, 1.85], [-1.85, 1.85], [0, -1.95], [1.95, 0], [0, 1.95], [-1.95, 0]])
    kit.chhatri(site, [x, roofY, z - 2.2], x && z ? 1.1 : 0.85);

  // the arcades round the back and sides of the court
  kit.box(site, [16, 2.2, 1.6], [0, 0, -6.6]);
  for (let i = 0; i < 12; i++) kit.opening(site, [0.6, 1.3], [-6.9 + i * 1.25, 0.3, -5.79]);
  for (const sx of [-7.6, 7.6]) {
    kit.box(site, [1.6, 1.8, 8], [sx, 0, -1.8]);
    for (let i = 0; i < 5; i++) kit.opening(site, [0.6, 1.1], [sx - Math.sign(sx) * 0.81, 0.3, -4.8 + i * 1.5], -Math.sign(sx) * Math.PI / 2);
  }

  [[-6.8, 5.4, 0.9], [6.9, 5.2, 0.95], [-7.4, -5.4, 0.8], [7.4, -5.6, 0.85]].forEach(([x, z, s], i) => kit.tree(site, [x, z], s, i + 40));

  return site;
}
