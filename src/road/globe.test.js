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

test("toward the sides the ground falls away: it drops, a little", () => {
  const [, dropped] = g.place([1100, cy]);
  assert.ok(dropped > cy + 10 && dropped < cy + 40, `${dropped}`);
  assert.equal(g.place([100, cy])[1], dropped);
  // it doesn't move sideways, so it still reaches the edge of the page
  assert.equal(g.place([1100, cy])[0], 1100);
});

test("the further out, the more it drops", () => {
  const drop = (x) => g.place([x, cy])[1] - cy;
  assert.ok(drop(850) < drop(950) && drop(950) < drop(1050));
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
  for (let i = 1; i < bent.points.length; i++)
    assert.ok(Math.abs(bent.points[i][1] - bent.points[i - 1][1]) < 0.5);
});
