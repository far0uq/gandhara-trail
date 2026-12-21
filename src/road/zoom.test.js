import { test } from "node:test";
import assert from "node:assert/strict";
import { MAX_ZOOM, anchorPan, clampPan, glide, spring, stretch, wheelZoom, zoomAbout } from "./zoom.js";

const SIZE = { w: 1400, h: 900 };

test("zooming keeps the middle of the screen where it was", () => {
  const pan = zoomAbout({ x: 0, y: 0 }, 1, 2, SIZE);
  // the point under the middle before is under it after
  const before = [(700 - 0) / 1, (450 - 0) / 1];
  const after = [(700 - pan.x) / 2, (450 - pan.y) / 2];
  assert.deepEqual(after, before);
});

test("the map can't be dragged off past its edges", () => {
  assert.deepEqual(clampPan({ x: 200, y: 50 }, 2, SIZE), { x: 0, y: 0 });
  assert.deepEqual(clampPan({ x: -5000, y: -5000 }, 2, SIZE), { x: -1400, y: -900 });
  assert.deepEqual(clampPan({ x: -300, y: -100 }, 1.5, SIZE), { x: -300, y: -100 });
  // back at full size there's nowhere to drag to
  assert.deepEqual(clampPan({ x: -300, y: -100 }, 1, SIZE), { x: 0, y: 0 });
});

test("zooming out from a corner lands within the edges", () => {
  const pan = zoomAbout({ x: -1400, y: -900 }, 2, 1.5, SIZE);
  assert.deepEqual(pan, clampPan(pan, 1.5, SIZE));
});

test("a glide arrives on time, and a new target carries on from where it is", () => {
  let g = glide(null, 0, 0, 500);
  assert.equal(g.value, 0);
  g = glide(g, 100, 0, 500);
  assert.equal(g.value, 0);
  g = glide(g, 100, 250, 500);
  assert.ok(g.value > 50 && g.value < 100, `${g.value}`);
  const midway = g.value;
  // turned round halfway: no jump
  g = glide(g, 0, 250, 500);
  assert.equal(g.value, midway);
  g = glide(g, 0, 750, 500);
  assert.equal(g.value, 0);
  // and it slows into its stop
  const near = glide(glide(glide(null, 0, 0, 500), 100, 0, 500), 100, 480, 500).value;
  assert.ok(100 - near < 1, `${near}`);
});

test("the wheel zooms anywhere from all the way out to close in", () => {
  assert.equal(wheelZoom(1, 500), 1);
  assert.equal(wheelZoom(MAX_ZOOM, -5000), MAX_ZOOM);
  const z = wheelZoom(1, -100);
  assert.ok(z > 1.05 && z < 1.4, `${z}`);
  // in and back out by the same turn lands where it began
  assert.ok(Math.abs(wheelZoom(wheelZoom(1.5, -120), 120) - 1.5) < 1e-9);
});

test("zooming by the wheel keeps the place under the pointer still", () => {
  const at = { x: 300, y: 200 };
  const pan = anchorPan(at, { x: 0, y: 0 }, 1, 2, SIZE);
  // what was under the pointer at 1 is under it at 2
  assert.deepEqual([(at.x - pan.x) / 2, (at.y - pan.y) / 2], [300, 200]);
});

test("past an edge the map gives a little, harder the further it's pushed", () => {
  assert.equal(stretch(0, 900), 0);
  const a = stretch(100, 900);
  const b = stretch(400, 900);
  const c = stretch(4000, 900);
  assert.ok(a > 0 && a < 100);
  assert.ok(b > a && b - a < a, "each push gives less");
  assert.ok(c < 110, `${c}`);
  assert.equal(stretch(-100, 900), -a);
});

test("let go past an edge, it springs back with a jiggle and settles", () => {
  let s = { x: 60, v: 0 };
  let crossed = false;
  for (let t = 0; t < 1200; t += 16) {
    s = spring(s, 16);
    if (s.x < -0.5) crossed = true;
  }
  assert.ok(crossed, "it wobbles past where it rests");
  assert.ok(Math.abs(s.x) < 0.5 && Math.abs(s.v) < 5, `${s.x} ${s.v}`);
});
