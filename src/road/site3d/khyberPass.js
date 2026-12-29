// SPIKE: the Khyber Pass gate at Jamrud, from its drawing: two round towers
// with battlements, the arched wall between them carrying a walk across the
// road, and the flag flying over it.
import * as THREE from "three";
import { COLOURS, makeKit } from "./kit.js";

export function buildKhyberPass(ink) {
  const kit = makeKit(ink);
  const site = new THREE.Group();
  kit.ground(site, [20, 15]);
  // the road through the gate
  const road = kit.box(site, [3.2, 0.04, 18], [0, 0, 0], COLOURS.path);
  road.rotation.y = 0.5;

  // the towers
  const tower = (x, z, h) => {
    const t = kit.add(site, new THREE.CylinderGeometry(1.5, 1.85, h, 32), COLOURS.stone, { curved: true, crease: 80 });
    t.position.set(x, h / 2, z);
    const lip = kit.add(site, new THREE.CylinderGeometry(1.7, 1.6, 0.3, 32), COLOURS.stoneDark, { curved: true, crease: 80 });
    lip.position.set(x, h + 0.15, z);
    kit.battlements(site, [x, h + 0.3, z], 1.52, 14, 0.38);
    // its narrow windows
    for (const y of [1.6, 3.6]) kit.opening(site, [0.3, 0.7], [x + Math.sin(0.5) * 1.62, y, z + Math.cos(0.5) * 1.62], 0.5);
    const foot = kit.add(site, new THREE.CylinderGeometry(2.2, 2.3, 0.4, 32), COLOURS.stoneDark, { curved: true, crease: 80 });
    foot.position.set(x, 0.2, z);
  };
  const a = [-3.6, -2.0];
  const b = [3.6, 2.0];
  tower(...a, 5.4);
  tower(...b, 5.4);

  // the arched wall between them
  const span = Math.hypot(b[0] - a[0], b[1] - a[1]) - 2.6;
  const shape = new THREE.Shape();
  const half = span / 2;
  shape.moveTo(-half, 0);
  shape.lineTo(-half, 4.2);
  shape.lineTo(half, 4.2);
  shape.lineTo(half, 0);
  shape.lineTo(1.5, 0);
  shape.lineTo(1.5, 1.9);
  shape.absarc(0, 1.9, 1.5, 0, Math.PI, false);
  shape.lineTo(-1.5, 0);
  shape.lineTo(-half, 0);
  const geo = new THREE.ExtrudeGeometry(shape, { depth: 1.2, bevelEnabled: false });
  geo.translate(0, 0, -0.6);
  const arch = kit.add(site, geo, COLOURS.stone, { crease: 20 });
  arch.rotation.y = -Math.atan2(b[1] - a[1], b[0] - a[0]);
  // battlements along the walk
  for (let i = 0; i < 7; i++) {
    const t = (i + 0.5) / 7 - 0.5;
    const along = [Math.cos(arch.rotation.y), -Math.sin(arch.rotation.y)];
    for (const side of [-0.5, 0.5]) {
      const n = [Math.sin(arch.rotation.y) * side, Math.cos(arch.rotation.y) * side];
      kit.box(site, [0.32, 0.32, 0.32], [along[0] * t * span + n[0], 4.2, along[1] * t * span + n[1]]);
    }
  }

  // the flag
  const pole = kit.add(site, new THREE.CylinderGeometry(0.04, 0.05, 2.6, 8), COLOURS.trunk, { crease: 80 });
  pole.position.set(0.4, 5.5, -0.6);
  const flag = kit.add(site, new THREE.PlaneGeometry(1.5, 1), COLOURS.flag, { crease: 80 });
  flag.position.set(1.15, 6.3, -0.6);
  flag.material.side = THREE.DoubleSide;
  const band = kit.add(site, new THREE.PlaneGeometry(0.38, 1), COLOURS.white, { crease: 80 });
  band.position.set(0.59, 6.3, -0.59);
  band.material.side = THREE.DoubleSide;

  [[-7.6, 3.4, 1.0], [-6.4, 6.4, 0.9], [7.4, -3.6, 1.05], [7.6, 4.6, 0.95], [-8.4, -5.4, 0.9], [4.4, 6.6, 0.85], [-2.6, -6.4, 0.9]].forEach(
    ([x, z, s], i) => kit.tree(site, [x, z], s, i),
  );
  return site;
}
