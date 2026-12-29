// SPIKE: the Khyber Pass gate at Jamrud, from its drawing: two tall round
// towers coursed in stone, open at the top inside their battlements, each
// with a door at its foot; a high arched bridge between them, battlemented
// both sides over a walk, with its plaque and two round windows; the flag
// flying over it; the road running under, and walls and a hut about it.
import * as THREE from "three";
import { COLOURS, makeKit } from "./kit.js";

const A = [-3.7, -1.7];
const B = [3.7, 1.7];
const TOWER_H = 7.4;
const R_FOOT = 1.42;
const R_TOP = 1.22;

export function buildKhyberPass(ink) {
  const kit = makeKit(ink);
  const site = new THREE.Group();
  const line = new THREE.LineBasicMaterial({ color: ink });
  const lines = (pts) => {
    const g = new THREE.BufferGeometry().setFromPoints(pts.map(([x, y, z]) => new THREE.Vector3(x, y, z)));
    site.add(new THREE.LineSegments(g, line));
  };

  kit.ground(site, [18, 14]);
  // the road, running under the bridge and on past the gate
  const road = kit.box(site, [3.4, 0.04, 13.6], [0, 0, 0], COLOURS.path);
  road.rotation.y = -Math.atan2(B[1] - A[1], B[0] - A[0]) + 0.12;

  // a tower: coursed stone, a dark plinth, a door, a ring of merlons with
  // its open top dark inside
  const tower = ([x, z], face) => {
    const radius = (y) => R_FOOT + (R_TOP - R_FOOT) * (y / TOWER_H);
    const plinth = kit.add(site, new THREE.CylinderGeometry(R_FOOT + 0.32, R_FOOT + 0.42, 0.5, 40), COLOURS.ruin, { curved: true, crease: 80 });
    plinth.position.set(x, 0.25, z);
    const body = kit.add(site, new THREE.CylinderGeometry(R_TOP, R_FOOT, TOWER_H, 40), COLOURS.pale, { curved: true, crease: 80 });
    body.position.set(x, TOWER_H / 2, z);
    // the courses: a ring every 0.7, the joints staggered between
    const segs = [];
    for (let i = 1, y = 0.7; y < TOWER_H - 0.4; i++, y += 0.7) {
      const r = radius(y) + 0.015;
      for (let k = 0; k < 40; k++) {
        const a0 = (k / 40) * Math.PI * 2;
        const a1 = ((k + 1) / 40) * Math.PI * 2;
        segs.push([x + Math.cos(a0) * r, y, z + Math.sin(a0) * r], [x + Math.cos(a1) * r, y, z + Math.sin(a1) * r]);
      }
      const r2 = radius(y + 0.35) + 0.015;
      for (let k = 0; k < 7; k++) {
        const a = ((k + (i % 2) * 0.5) / 7) * Math.PI * 2;
        segs.push([x + Math.cos(a) * r2, y, z + Math.sin(a) * r2], [x + Math.cos(a) * r2, y + 0.7, z + Math.sin(a) * r2]);
      }
    }
    lines(segs);
    // the battlemented top: a ring wall a little wider than the tower, its
    // merlons round the rim, its floor dark inside
    const rim = kit.add(site, new THREE.CylinderGeometry(R_TOP + 0.14, R_TOP + 0.08, 0.55, 40, 1, true), COLOURS.stoneDark, { curved: true, crease: 80 });
    rim.position.set(x, TOWER_H + 0.27, z);
    rim.material.side = THREE.DoubleSide;
    const floor = kit.add(site, new THREE.CircleGeometry(R_TOP + 0.05, 40), COLOURS.opening, { crease: 80 });
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(x, TOWER_H + 0.2, z);
    kit.battlements(site, [x, TOWER_H + 0.54, z], R_TOP + 0.02, 10, 0.42);
    // its door at the foot, and a slit window up it, both toward the road
    const out = [Math.sin(face), Math.cos(face)];
    kit.opening(site, [0.62, 1.3], [x + out[0] * (R_FOOT + 0.01), 0.5, z + out[1] * (R_FOOT + 0.01)], face);
    kit.opening(site, [0.22, 0.62], [x + out[0] * (radius(4.6) + 0.02), 4.6, z + out[1] * (radius(4.6) + 0.02)], face);
  };
  tower(A, 0.25);
  tower(B, 0.25);

  // the bridge between them: flat along its top, arched beneath, the road
  // under its arch
  const turn = -Math.atan2(B[1] - A[1], B[0] - A[0]);
  const span = Math.hypot(B[0] - A[0], B[1] - A[1]) - 2 * R_TOP + 0.3;
  const half = span / 2;
  const TOP = 5.4;
  const DEPTH = 1.3;
  const shape = new THREE.Shape();
  shape.moveTo(-half, TOP);
  shape.lineTo(half, TOP);
  shape.lineTo(half, 2.6);
  // the arch's underside: one wide curve from tower to tower
  shape.quadraticCurveTo(0, 5.0, -half, 2.6);
  shape.lineTo(-half, TOP);
  const geo = new THREE.ExtrudeGeometry(shape, { depth: DEPTH, bevelEnabled: false, curveSegments: 24 });
  geo.translate(0, 0, -DEPTH / 2);
  const bridge = new THREE.Group();
  bridge.rotation.y = turn;
  site.add(bridge);
  kit.add(bridge, geo, COLOURS.pale, { crease: 20 });
  // the walk along its top, dark between the parapets
  kit.box(bridge, [span, 0.06, DEPTH - 0.3], [0, TOP, 0], COLOURS.opening);
  // the parapets each side, battlemented
  for (const side of [-1, 1]) {
    kit.box(bridge, [span, 0.42, 0.18], [0, TOP, side * (DEPTH / 2 - 0.09)]);
    for (let i = 0; i < 8; i++) {
      const at = -half + 0.35 + (i * (span - 0.7)) / 7;
      kit.box(bridge, [0.32, 0.34, 0.2], [at, TOP + 0.42, side * (DEPTH / 2 - 0.09)]);
    }
  }
  // on its face: the plaque, two round windows, and its courses
  const front = DEPTH / 2 + 0.012;
  kit.box(bridge, [1.3, 0.5, 0.05], [0.3, 4.55, front], COLOURS.stoneDark);
  for (const at of [-half + 0.75, half - 0.75]) {
    const eye = kit.add(bridge, new THREE.CircleGeometry(0.2, 20), COLOURS.opening, { crease: 80 });
    eye.position.set(at, 4.35, front + 0.01);
  }
  const courses = [];
  for (const y of [3.4, 3.9, 4.4, 4.9]) {
    // the courses run only where the face is, above the arch
    const k = Math.sqrt(Math.max(0, 1 - (y - 2.6) / 2.4));
    const reach = y >= 5.0 ? half : half * (1 - k * 0.05);
    for (const s of [-1, 1]) {
      const from = s * Math.max(0.3, half * Math.sqrt(Math.max(0, (y - 2.6) / 2.4)) * 0.98);
      if (Math.abs(from) < reach) courses.push([from, y, front], [s * reach, y, front]);
    }
  }
  const course = new THREE.LineSegments(
    new THREE.BufferGeometry().setFromPoints(courses.map(([x, y, z]) => new THREE.Vector3(x, y, z))),
    line,
  );
  bridge.add(course);

  // the flag, over the middle of the walk
  const mid = [(A[0] + B[0]) / 2, (A[1] + B[1]) / 2];
  const pole = kit.add(site, new THREE.CylinderGeometry(0.04, 0.05, 2.8, 8), COLOURS.trunk, { crease: 80 });
  pole.position.set(mid[0] - 0.6, TOP + 1.4, mid[1] - 0.2);
  const flag = new THREE.Group();
  flag.position.set(mid[0] - 0.6, TOP + 2.25, mid[1] - 0.2);
  flag.rotation.y = turn;
  site.add(flag);
  const cloth = kit.add(flag, new THREE.PlaneGeometry(1.5, 1), COLOURS.flag, { crease: 80 });
  cloth.position.x = 0.75;
  cloth.material.side = THREE.DoubleSide;
  const band = kit.add(flag, new THREE.PlaneGeometry(0.38, 1), COLOURS.white, { crease: 80 });
  band.position.set(0.19, 0, 0.005);
  band.material.side = THREE.DoubleSide;
  // its crescent and star
  const moon = new THREE.Shape();
  moon.absarc(0, 0, 0.28, 0, Math.PI * 2, false);
  moon.holes.push(new THREE.Path().absarc(0.1, 0.07, 0.24, 0, Math.PI * 2, true));
  const crescent = kit.add(flag, new THREE.ShapeGeometry(moon, 20), COLOURS.white, { crease: 80 });
  crescent.position.set(0.9, -0.02, 0.01);
  crescent.material.side = THREE.DoubleSide;
  const star = kit.add(flag, new THREE.CircleGeometry(0.07, 5), COLOURS.white, { crease: 80 });
  star.position.set(1.08, 0.12, 0.01);
  star.material.side = THREE.DoubleSide;

  // low walls by the road, and a hut beyond
  kit.wall(site, [[-8.4, 2.2], [-5.0, 4.2], [-4.6, 5.8]], 0.7, 0.35);
  kit.wall(site, [[4.6, -6.2], [8.2, -4.2]], 0.6, 0.35);
  kit.room(site, [2.2, 1.2, 1.6], [6.4, -4.6], -0.45, COLOURS.stoneDark);
  const roof = kit.add(site, new THREE.CylinderGeometry(0.9, 0.9, 2.4, 3, 1), COLOURS.roof, { crease: 20 });
  roof.rotation.set(0, -0.45, Math.PI / 2);
  roof.scale.set(0.5, 1, 1);
  roof.position.set(6.4, 1.42, -4.6);

  [[-7.4, -1.6, 1.0], [-6.4, -4.4, 0.9], [7.6, 2.8, 1.05], [6.2, 5.4, 0.95], [-7.8, 5.6, 0.9], [2.4, 5.8, 0.85], [-2.4, -5.8, 0.95], [1.2, -6.0, 0.8]].forEach(
    ([x, z, s], i) => kit.tree(site, [x, z], s, i),
  );
  return site;
}
