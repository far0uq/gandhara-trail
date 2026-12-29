// SPIKE: Sethi House, from its drawing: a merchant's haveli, its ranges
// two storeys high round a square court, parapets along their roofs, rows
// of windows on the lanes; inside, a gallery on posts runs round the court
// at the upper floor behind its rail, carved arches on both storeys, and a
// fountain in the middle. The old town's lanes and houses round it.
import * as THREE from "three";
import { COLOURS, makeKit } from "./kit.js";

const OUT = 6.2; // half the house's side
const IN = 3.5; // half the court's side
const H = 3.8; // the ranges' height

export function buildSethiHouse(ink) {
  const kit = makeKit(ink);
  const site = new THREE.Group();
  kit.ground(site, [19, 17]);
  // the lanes
  kit.box(site, [19, 0.04, 1.6], [0, 0, 7.6], COLOURS.path);
  kit.box(site, [1.6, 0.04, 17], [-8.2, 0, 0], COLOURS.path);

  // the four ranges round the court
  const deep = OUT - IN;
  const mid = (OUT + IN) / 2;
  kit.room(site, [OUT * 2, H, deep], [0, -mid]);
  kit.room(site, [OUT * 2, H, deep], [0, mid]);
  kit.room(site, [deep, H, IN * 2], [-mid, 0]);
  kit.room(site, [deep, H, IN * 2], [mid, 0]);
  // the parapets round the roofs, outside and in
  const rim = (half, t) => {
    for (const s of [-1, 1]) {
      kit.box(site, [half * 2, 0.32, t], [0, H, s * (half - t / 2)], COLOURS.stoneDark);
      kit.box(site, [t, 0.32, half * 2 - 2 * t], [s * (half - t / 2), H, 0], COLOURS.stoneDark);
    }
  };
  rim(OUT, 0.22);
  rim(IN + 0.18, 0.18);
  // a band between the storeys all round the outside
  for (const s of [-1, 1]) {
    kit.box(site, [OUT * 2 + 0.1, 0.14, 0.1], [0, 1.9, s * (OUT + 0.02)], COLOURS.stoneDark);
    kit.box(site, [0.1, 0.14, OUT * 2 + 0.1], [s * (OUT + 0.02), 1.9, 0], COLOURS.stoneDark);
  }
  // the windows all round, both storeys (the gate takes the front's middle)
  for (let i = 0; i < 7; i++) {
    const at = -OUT + 0.95 + i * ((OUT * 2 - 1.9) / 6);
    for (const y of [0.55, 2.35]) {
      if (!(i === 3 && y < 1)) kit.opening(site, [0.46, 0.95], [at, y, OUT + 0.01]);
      kit.opening(site, [0.46, 0.95], [-at, y, -OUT - 0.01], Math.PI);
      kit.opening(site, [0.46, 0.95], [-OUT - 0.01, y, at], -Math.PI / 2);
      kit.opening(site, [0.46, 0.95], [OUT + 0.01, y, -at], Math.PI / 2);
    }
  }
  // the gateway in the middle of the front, under a raised frame
  kit.box(site, [2.0, 2.6, 0.3], [0, 0, OUT + 0.15], COLOURS.stoneDark);
  kit.opening(site, [1.2, 2.1], [0, 0.02, OUT + 0.31]);

  // the court: paved, the fountain in its middle
  kit.box(site, [IN * 2, 0.06, IN * 2], [0, 0, 0], COLOURS.path);
  const pool = kit.add(site, new THREE.CylinderGeometry(0.95, 1.0, 0.32, 8), COLOURS.stoneDark, { crease: 20 });
  pool.position.y = 0.16;
  kit.water(site, [1.3, 1.3], [0, 0.33, 0]);
  const jet = kit.add(site, new THREE.CylinderGeometry(0.06, 0.1, 0.7, 10), COLOURS.stone, { curved: true, crease: 80 });
  jet.position.y = 0.6;

  // the gallery: a floor out from the walls at the upper storey, its rail
  // along the edge, on posts down to the court
  const G = 0.85; // how far it reaches into the court
  const edge = IN - G;
  for (const s of [-1, 1]) {
    kit.box(site, [IN * 2, 0.16, G], [0, 1.78, s * (IN - G / 2)], COLOURS.roof);
    kit.box(site, [G, 0.16, IN * 2 - 2 * G], [s * (IN - G / 2), 1.78, 0], COLOURS.roof);
    kit.box(site, [edge * 2 + 0.1, 0.4, 0.08], [0, 1.94, s * edge], COLOURS.roof);
    kit.box(site, [0.08, 0.4, edge * 2], [s * edge, 1.94, 0], COLOURS.roof);
  }
  for (let i = 0; i <= 5; i++) {
    const at = -edge + (i * edge * 2) / 5;
    for (const [x, z] of [[at, -edge], [at, edge], [-edge, at], [edge, at]]) kit.box(site, [0.14, 1.78, 0.14], [x, 0, z], COLOURS.roof);
  }
  // the carved arches round the court, both storeys
  for (let i = -2; i <= 2; i++) {
    const at = i * 1.25;
    for (const y of [0.15, 2.05]) {
      kit.opening(site, [0.72, 1.4], [at, y, -IN - 0.01]);
      kit.opening(site, [0.72, 1.4], [at, y, IN + 0.01], Math.PI);
      kit.opening(site, [0.72, 1.4], [-IN - 0.01, y, at], Math.PI / 2);
      kit.opening(site, [0.72, 1.4], [IN + 0.01, y, at], -Math.PI / 2);
    }
  }

  // the old town round it
  kit.room(site, [2.6, 2.2, 2.0], [7.8, -5.8], 0, COLOURS.stoneDark);
  kit.room(site, [2.0, 1.6, 2.4], [8.0, -2.6], 0);
  kit.room(site, [2.4, 1.8, 1.8], [-5.0, -7.6], 0);
  kit.room(site, [2.0, 1.2, 1.4], [5.6, 7.7], 0, COLOURS.stoneDark);

  [[-6.6, -7.4, 0.95], [7.9, 1.6, 0.95], [-8.8, 5.8, 0.9], [8.6, 5.4, 0.85], [-3.0, 8.4, 0.8]].forEach(([x, z, s], i) =>
    kit.tree(site, [x, z], s, i),
  );
  return site;
}
