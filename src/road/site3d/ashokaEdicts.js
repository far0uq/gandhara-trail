// SPIKE: Ashoka's Rock Edicts at Shahbaz Garhi, from its drawing: the great
// boulder, the edict cut in lines across its face, on its paved ground
// inside a low railing, with trees round about.
import * as THREE from "three";
import { COLOURS, makeKit } from "./kit.js";

export function buildAshokaEdicts(ink) {
  const kit = makeKit(ink);
  const site = new THREE.Group();
  kit.ground(site, [18, 16]);
  // the paved ground and the low railing round it, open at the front
  kit.box(site, [13, 0.12, 11], [0, 0, 0], COLOURS.path);
  kit.wall(site, [[-2, 5.5], [-6.5, 5.5], [-6.5, -5.5], [6.5, -5.5], [6.5, 5.5], [2, 5.5]], 0.45, 0.22);

  // the boulder
  const rock = kit.rock(site, [0, 0, 0], [4.6, 3.4, 3.8], 2);
  rock.updateMatrixWorld(true);
  // the edict: rows of carved lines across the face toward the front, each
  // point found on the rock's own surface
  const line = new THREE.LineBasicMaterial({ color: ink });
  const rows = new THREE.Group();
  const ray = new THREE.Raycaster();
  const from = new THREE.Vector3();
  const toward = new THREE.Vector3(0, 0, -1);
  for (let r = 0; r < 7; r++) {
    for (let k = 0; k < 3; k++) {
      const y = 1.0 + r * 0.36;
      const x0 = -2.3 + k * 1.55 + (r % 2) * 0.2;
      const pts = [];
      for (let j = 0; j <= 6; j++) {
        ray.set(from.set(x0 + j * 0.19, y, 20), toward);
        const hit = ray.intersectObject(rock, false)[0];
        if (hit) pts.push(hit.point.add(hit.face.normal.clone().transformDirection(rock.matrixWorld).multiplyScalar(0.03)));
      }
      if (pts.length > 1) rows.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), line));
    }
  }
  site.add(rows);
  // a few fallen stones by it
  kit.rock(site, [4.6, 0, 2.6], [0.9, 0.6, 0.7], 5);
  kit.rock(site, [-4.4, 0, -2.8], [0.7, 0.5, 0.6], 9);

  [[-8.0, -5.6, 1.0, true], [-7.6, 3.6, 1.0, true], [8.0, -4.4, 1.05, true], [7.8, 6.6, 1.0, false], [-4.4, 7.4, 0.9, false], [4.0, -7.2, 0.9, false]].forEach(
    ([x, z, s, tall], i) => kit.tree(site, [x, z], s, i, tall),
  );
  return site;
}
