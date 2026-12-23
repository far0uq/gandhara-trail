import { test } from "node:test";
import assert from "node:assert/strict";
import { parseColor, flattenQuad, triangulate, strokeTriangles, bandTriangles } from "./tess.js";

const area = (tris) => {
  let a = 0;
  for (let i = 0; i < tris.length; i += 6) {
    const [x0, y0, x1, y1, x2, y2] = tris.slice(i, i + 6);
    a += Math.abs((x1 - x0) * (y2 - y0) - (x2 - x0) * (y1 - y0)) / 2;
  }
  return a;
};

test("reads the colours the road is painted in", () => {
  assert.deepEqual(parseColor("rgba(206,168,72,.42)"), [206, 168, 72, 0.42]);
  assert.deepEqual(parseColor("rgb(57, 23, 1)"), [57, 23, 1, 1]);
  assert.deepEqual(parseColor("#fffdf3"), [255, 253, 243, 1]);
});

test("a curve becomes enough short straight pieces to look round", () => {
  const out = [];
  flattenQuad(out, 0, 0, 50, 100, 100, 0);
  assert.ok(out.length / 2 >= 6, `${out.length / 2} points`);
  assert.deepEqual(out.slice(-2), [100, 0]);
  const tiny = [];
  flattenQuad(tiny, 0, 0, 0.5, 1, 1, 0);
  assert.ok(tiny.length / 2 <= 2, "a tiny curve needs no more than a line");
});

test("a concave shape is covered exactly, without spilling", () => {
  // an L: 2x2 square minus its top-right 1x1
  const L = [0, 0, 2, 0, 2, 1, 1, 1, 1, 2, 0, 2];
  assert.ok(Math.abs(area(triangulate(L)) - 3) < 1e-9);
  // the same, wound the other way
  const back = [];
  for (let i = L.length - 2; i >= 0; i -= 2) back.push(L[i], L[i + 1]);
  assert.ok(Math.abs(area(triangulate(back)) - 3) < 1e-9);
});

test("a line is drawn as wide as asked, end to end", () => {
  const tris = strokeTriangles([0, 0, 10, 0], 2, false);
  // a 10 x 2 band, plus the two round ends
  const a = area(tris);
  assert.ok(a > 20 && a < 20 + Math.PI + 0.01, `${a}`);
});

test("a gently bending line doesn't overlap itself, so its ink doesn't pool", () => {
  const pts = [];
  for (let i = 0; i <= 20; i++) pts.push(i * 5, Math.sin(i / 4) * 6);
  const tris = strokeTriangles(pts, 2, false);
  let len = 0;
  for (let i = 2; i < pts.length; i += 2) len += Math.hypot(pts[i] - pts[i - 2], pts[i + 1] - pts[i - 1]);
  const a = area(tris);
  assert.ok(Math.abs(a - (len * 2 + Math.PI)) < len * 0.04, `${a} vs ${len * 2 + Math.PI}`);
});

test("a band between two edges is covered exactly", () => {
  // the road's washes: one edge out, the other back
  const left = [0, 0, 1, 10, 3, 20];
  const right = [4, 0, 5, 10, 7, 20];
  const band = [...left];
  for (let i = right.length - 2; i >= 0; i -= 2) band.push(right[i], right[i + 1]);
  assert.ok(Math.abs(area(bandTriangles(band)) - 80) < 1e-9);
});

test("a bumpy round shape, like a tree's crown, is covered exactly", () => {
  const blob = [];
  for (let i = 0; i < 60; i++) {
    const a = (i / 60) * Math.PI * 2;
    const r = 10 + Math.abs(Math.sin(a * 2.5)) * 2;
    blob.push(Math.cos(a) * r, Math.sin(a) * r);
  }
  // the shoelace area of the outline itself
  let want = 0;
  for (let i = 0; i < 60; i++) {
    const j = (i + 1) % 60;
    want += blob[i * 2] * blob[j * 2 + 1] - blob[j * 2] * blob[i * 2 + 1];
  }
  assert.ok(Math.abs(area(triangulate(blob)) - Math.abs(want) / 2) < 1e-3);
});

test("a skyline over a flat foot, like the hills, is covered exactly", () => {
  const hills = [];
  for (let x = -9; x <= 300; x += 9) hills.push(x, 50 - Math.abs(Math.sin(x / 17)) * 30 - (x % 4));
  hills.push(320, 102, -20, 102);
  let want = 0;
  const n = hills.length / 2;
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    want += hills[i * 2] * hills[j * 2 + 1] - hills[j * 2] * hills[i * 2 + 1];
  }
  assert.ok(Math.abs(area(triangulate(hills)) - Math.abs(want) / 2) < 0.05);
});
