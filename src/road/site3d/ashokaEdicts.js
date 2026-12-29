// SPIKE: Ashoka's Rock Edicts at Shahbaz Garhi, from its drawing: the great
// faceted boulder, the edict cut in rows across its face and cracks running
// through it, on its wide paved ground inside a low stepped kerb, open at
// the front, with trees round about.
import * as THREE from "three";
import { COLOURS, makeKit } from "./kit.js";

/** A faceted boulder: a lumpy, flat-topped stone, its facets left sharp. */
function boulder(kit, group, [x, y, z], [w, h, d], seed) {
  const g = new THREE.IcosahedronGeometry(1, 1).toNonIndexed();
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const [px, py, pz] = [p.getX(i), p.getY(i), p.getZ(i)];
    const k = 1 + 0.16 * Math.sin(px * 2.3 + seed) * Math.cos(pz * 2.9 + seed * 1.7) + 0.08 * Math.sin(py * 3.1 + seed);
    // flattened on top, as the stone sits, and squared at its foot
    p.setXYZ(i, px * k, Math.min(py * k, 0.42), pz * k);
  }
  g.computeVertexNormals();
  const m = kit.add(group, g, COLOURS.brick, { crease: 12 });
  m.scale.set(w, h, d);
  m.position.set(x, y + 0.35 * h, z);
  return m;
}

export function buildAshokaEdicts(ink) {
  const kit = makeKit(ink);
  const site = new THREE.Group();
  kit.ground(site, [16, 15]);
  // the wide paved ground, many-sided, and its low stepped kerb, open at
  // the front where the path comes in
  const pave = kit.add(site, new THREE.CylinderGeometry(6.5, 6.7, 0.16, 8), COLOURS.path, { crease: 20 });
  pave.position.y = 0.08;
  pave.rotation.y = Math.PI / 8;
  for (let i = 0; i < 8; i++) {
    if (i === 0) continue;
    const a = (i / 8) * Math.PI * 2 + Math.PI / 8 + Math.PI / 8;
    const kerb = kit.box(site, [4.8, 0.55, 0.4], [0, 0, 0], COLOURS.stoneDark);
    kerb.position.set(Math.sin(a) * 6.2, 0.16, Math.cos(a) * 6.2);
    kerb.rotation.y = a;
    // a step up at each corner
    const post = kit.box(site, [0.6, 0.85, 0.6], [0, 0, 0]);
    const c = a + Math.PI / 8;
    post.position.set(Math.sin(c) * 6.65, 0.16, Math.cos(c) * 6.65);
    post.rotation.y = c;
  }

  // the boulder: light on its flat top, where the edict is cut, its
  // faceted sides darker as they turn from the sky
  const rock = boulder(kit, site, [0, 0, 0], [5.0, 6.6, 4.1], 2);
  rock.updateMatrixWorld(true);

  // the edict: rows of short carved strokes across its face, and cracks,
  // each point found on the stone itself, looking down onto it
  const line = new THREE.LineBasicMaterial({ color: ink });
  const ray = new THREE.Raycaster();
  const down = new THREE.Vector3(0, -1, 0);
  const from = new THREE.Vector3();
  const onStone = (x, z) => {
    ray.set(from.set(x, 20, z), down);
    const hit = ray.intersectObject(rock, false)[0];
    return hit ? hit.point.clone().add(new THREE.Vector3(0, 0.03, 0)) : null;
  };
  const strokes = [];
  for (let r = 0; r < 9; r++) {
    const z = -1.9 + r * 0.42;
    for (let k = 0; k < 4; k++) {
      const x0 = -2.4 + k * 1.25 + ((r * 3) % 4) * 0.12;
      const len = 0.75 + ((r + k) % 3) * 0.12;
      const a = onStone(x0, z);
      const b = onStone(x0 + len, z + 0.05);
      if (a && b && Math.abs(a.y - b.y) < 0.4) strokes.push(a, b);
    }
  }
  site.add(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(strokes), line));
  // the cracks: wandering lines across the stone
  [
    [[-0.2, -2.4], [0.1, -1.2], [-0.3, 0.1], [0.4, 1.0], [0.2, 2.2]],
    [[-2.6, 0.4], [-1.4, 0.2], [-0.3, 0.1]],
    [[0.4, 1.0], [1.5, 0.6], [2.6, 1.0]],
    [[1.2, -2.2], [1.6, -1.1], [2.5, -0.6]],
  ].forEach((crack) => {
    const pts = crack.map(([x, z]) => onStone(x, z)).filter(Boolean);
    if (pts.length > 1) site.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), line));
  });

  // a block fallen by it, and stones about
  kit.box(site, [1.2, 0.7, 0.9], [3.6, 0.16, 3.2], COLOURS.stone).rotation.y = 0.4;
  kit.rock(site, [-4.2, 0.16, -2.8], [0.7, 0.5, 0.6], 9);
  kit.rock(site, [4.6, 0.16, -2.2], [0.6, 0.45, 0.5], 4);

  [[-7.2, -5.4, 1.0, true], [-7.4, 3.6, 1.0, true], [7.4, -4.4, 1.05, true], [7.2, 6.0, 1.0, false], [-4.4, 7.0, 0.9, true], [3.6, -6.8, 0.9, false]].forEach(
    ([x, z, s, tall], i) => kit.tree(site, [x, z], s, i, tall),
  );
  return site;
}
