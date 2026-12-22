import { test } from "node:test";
import assert from "node:assert/strict";
import { reach } from "./reach.js";

// a 40×40 alpha map with paint only in a band from x = 20 to 23
const map = () => {
  const width = 40;
  const height = 40;
  const data = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y++)
    for (let x = 20; x < 24; x++) data[(y * width + x) * 4 + 3] = 255;
  return { width, height, data };
};

test("on the paint is no distance at all", () => {
  assert.equal(reach(map(), 21, 10, 8), 0);
});

test("close beside the paint is near, and nearer the closer it is", () => {
  const m = map();
  const far = reach(m, 14, 10, 8);
  const near = reach(m, 17, 10, 8);
  assert.ok(Number.isFinite(far) && Number.isFinite(near));
  assert.ok(near < far, `${near} < ${far}`);
});

test("beyond the reach there's nothing", () => {
  assert.equal(reach(map(), 5, 10, 8), Infinity);
});

test("near the edge of the map it doesn't read outside it", () => {
  assert.equal(reach(map(), 0, 0, 8), Infinity);
  assert.equal(reach(map(), 39, 39, 8), Infinity);
});
