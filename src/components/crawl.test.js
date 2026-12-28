import assert from "node:assert/strict";
import test from "node:test";
import { crawlAt, crawlMs, MS_PER_LINE } from "./crawl.js";

// a window four lines tall: a faded line at top and foot, two clear between
const LH = 27;
const H = LH * 4;

test("a passage starts just below its window, so its first line fades in from the foot", () => {
  assert.equal(crawlAt(0, H, LH * 5), H);
});

test("it rises at one steady speed: equal time, equal distance", () => {
  const T = LH * 5;
  const a = crawlAt(0.1, H, T) - crawlAt(0.2, H, T);
  const b = crawlAt(0.8, H, T) - crawlAt(0.9, H, T);
  assert.ok(a > 0);
  assert.ok(Math.abs(a - b) < 1e-6, `${a} vs ${b}`);
});

test("it never stops, right to the end of its time", () => {
  const T = LH * 4;
  for (let r = 0; r < 1; r += 0.01) assert.ok(crawlAt(Math.min(1, r + 0.01), H, T) < crawlAt(r, H, T), `${r}`);
});

test("it ends with the last line just gone out of the top", () => {
  const T = LH * 5;
  assert.equal(crawlAt(1, H, T) + T, 0);
});

test("its time is set so every passage rises at the same steady pace", () => {
  assert.equal(crawlMs(H, LH * 3, LH), 7 * MS_PER_LINE);
  assert.equal(crawlMs(H, LH * 6, LH), 10 * MS_PER_LINE);
});
