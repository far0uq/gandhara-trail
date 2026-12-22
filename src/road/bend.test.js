import { test } from "node:test";
import assert from "node:assert/strict";
import { bendSource, bendPlace } from "./bend.js";

const near = (a, b, eps = 1e-6) => Math.abs(a - b) < eps;

test("the middle of the screen shows the middle of the map", () => {
  assert.deepEqual(bendSource([0, 0]), [0, 0]);
});

test("the middle of each side still shows that side's edge", () => {
  const [x] = bendSource([1, 0]);
  const [, y] = bendSource([0, -1]);
  assert.ok(near(x, 1), `${x}`);
  assert.ok(near(y, -1), `${y}`);
});

test("the corners curve away past the map", () => {
  const [x, y] = bendSource([1, 1]);
  assert.ok(x > 1 && y > 1, `${x}, ${y}`);
});

test("the centre comes a little closer and the edges crowd", () => {
  const [inner] = bendSource([0.1, 0]);
  assert.ok(inner < 0.1, `${inner}`);
  const step = (x) => bendSource([x, 0])[0];
  assert.ok(step(1) - step(0.95) > step(0.05) - step(0), "more map per pixel at the edge");
});

test("never folds back on itself along a side", () => {
  let last = -Infinity;
  for (let i = -20; i <= 20; i++) {
    const [x] = bendSource([i / 20, 0.7]);
    assert.ok(x > last, `at ${i}`);
    last = x;
  }
});

test("flat when it's turned off", () => {
  assert.deepEqual(bendSource([0.6, -0.4], 0), [0.6, -0.4]);
});

test("placing undoes the bend, so a pin sits on its own spot", () => {
  for (const k of [1, 0.4]) {
    for (let i = -4; i <= 4; i++) {
      for (let j = -4; j <= 4; j++) {
        const p = [i / 4.2, j / 4.2];
        const [x, y] = bendSource(bendPlace(p, k), k);
        assert.ok(near(x, p[0], 1e-5) && near(y, p[1], 1e-5), `${p} at ${k}`);
      }
    }
  }
});
