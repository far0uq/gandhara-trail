import assert from "node:assert/strict";
import test from "node:test";
import { crawlAt } from "./crawl.js";

const H = 200;

test("a passage starts low in the window, where the words are faint", () => {
  assert.ok(crawlAt(0, H, 120) > H * 0.5);
});

test("a short passage ends with its first line at the top", () => {
  assert.equal(crawlAt(1, H, 60), 0);
});

test("a long passage ends with its last line still well up the window", () => {
  const T = 400;
  const y = crawlAt(1, H, T);
  assert.ok(Math.abs(y + T - H * 0.55) < 1, `${y}`);
});

test("it keeps rising, and is done before the passage's time is up", () => {
  let was = Infinity;
  for (let r = 0; r <= 1; r += 0.01) {
    const y = crawlAt(r, H, 300);
    assert.ok(y <= was + 1e-9);
    was = y;
  }
  assert.equal(crawlAt(0.85, H, 300), crawlAt(1, H, 300));
});
