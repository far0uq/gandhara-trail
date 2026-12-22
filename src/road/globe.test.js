import { test } from "node:test";
import assert from "node:assert/strict";
import { globe } from "./globe.js";

const view = { left: 100, right: 1100, top: 50, bottom: 650 };
const g = globe(view);
const [cx, cy] = [600, 350];

test("the middle of the map is flat: nothing moves or shrinks", () => {
  assert.deepEqual(g.place([cx, cy]), [cx, cy]);
  assert.equal(g.size([cx, cy]), 1);
  // nor anywhere near it, where the painted routes are
  assert.deepEqual(g.place([cx + 150, cy - 100]), [cx + 150, cy - 100]);
  assert.equal(g.size([cx + 150, cy - 100]), 1);
});

test("toward the sides the ground falls away: it drops, clearly", () => {
  const [, dropped] = g.place([1100, cy]);
  // a gentle fall: about a sixth of half the page at the edge
  assert.ok(dropped > cy + 40 && dropped < cy + 60, `${dropped}`);
  assert.equal(g.place([100, cy])[1], dropped);
  // it doesn't move sideways, so it still reaches the edge of the page
  assert.equal(g.place([1100, cy])[0], 1100);
});

test("the further out, the more it drops, and the steeper", () => {
  const drop = (x) => g.place([x, cy])[1] - cy;
  assert.ok(drop(850) < drop(950) && drop(950) < drop(1050));
  // like the edge of a globe: it keeps steepening right out to the edge
  const slope = (x) => drop(x + 5) - drop(x);
  assert.ok(slope(900) < slope(1000) && slope(1000) < slope(1090));
  // it starts in from the edges, where the grey roads leave the painted ones
  assert.ok(drop(860) > 0, `${drop(860)}`);
});

test("toward every edge things get thinner and smaller", () => {
  for (const p of [[1100, cy], [100, cy], [cx, 50], [cx, 650], [1100, 650]]) {
    const s = g.size(p);
    assert.ok(s < 0.8 && s > 0.5, `${p} → ${s}`);
  }
  assert.ok(g.size([1100, 650]) <= g.size([1100, cy]));
});

test("along a road leaving a painted end, the bend comes in gently", () => {
  const line = Array.from({ length: 400 }, (_, i) => [700 + i, cy]);
  const bent = g.road(line);
  assert.deepEqual(bent.points[0], line[0]);
  assert.equal(bent.widths[0], 1);
  assert.ok(bent.points.at(-1)[1] > cy + 10);
  // no kinks: from one pixel to the next the bend only ever changes a little
  const step = (i) => bent.points[i][1] - bent.points[i - 1][1];
  for (let i = 2; i < bent.points.length; i++)
    assert.ok(Math.abs(step(i) - step(i - 1)) < 0.008, `at ${i}`);
});

test("a road thins toward the edge, but never below 95% of its width", () => {
  const line = Array.from({ length: 600 }, (_, i) => [600 + i, 650]);
  const { widths } = g.road(line);
  const least = Math.min(...widths);
  assert.ok(least >= 0.95 - 1e-9, `${least}`);
  assert.ok(least < 0.97, `it still thins: ${least}`);
});
