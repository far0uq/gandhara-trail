import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { ROUTES } from "../data/routes.js";
import { DOT, spread } from "./chart.js";
import { LEGS } from "./fixtures.js";
import { LINE } from "./links.js";
import { allRoads, placeDrawings } from "./meadow.js";

const { pieces: PIECES } = JSON.parse(readFileSync(new URL("../data/drawings.json", import.meta.url)));
const PAGES = [
  ["desktop", 1440, 900],
  ["desktop", 1920, 960],
  ["tablet", 820, 1180],
  ["mobile", 390, 844],
];
const apart = ([a, b], [c, d]) => Math.hypot(a - c, b - d);
const nearestRoad = (roads, p) => Math.min(...roads.flatMap((line) => line.map((q) => apart(p, q))));

for (const page of PAGES) {
  const name = page.join(" ");
  const view = spread(...page);
  const roads = allRoads(ROUTES, LEGS, ...page);
  // a block of words in the top left, as the title is
  const keepOut = [{ x0: view.left, y0: view.top, x1: view.left + 200, y1: view.top + 60 }];
  const drawings = placeDrawings(PIECES, { view, roads, keepOut });

  test(`${name}: the drawings are put down the same every time`, () => {
    assert.deepEqual(placeDrawings(PIECES, { view, roads, keepOut }), drawings);
    assert.ok(drawings.length > 10, `${drawings.length}`);
  });

  test(`${name}: none is on a road, or beside one`, () => {
    for (const d of drawings) {
      const room = LINE / 2 + Math.max(d.w, d.h) / 2;
      assert.ok(nearestRoad(roads, [d.x, d.y]) > room, `${d.kind} at ${d.x | 0},${d.y | 0}`);
    }
  });

  test(`${name}: none is under the page's words`, () => {
    for (const { x, y, w, h } of drawings)
      for (const r of keepOut)
        assert.ok(x + w / 2 < r.x0 || x - w / 2 > r.x1 || y + h / 2 < r.y0 || y - h / 2 > r.y1);
  });

  test(`${name}: lying flat, as the dots do`, () => {
    for (const d of drawings) {
      const piece = PIECES[d.piece];
      const flat = d.h / d.w / (piece.h / piece.w);
      assert.ok(Math.abs(flat - DOT[1] / DOT[0]) < 1e-9);
    }
  });

  test(`${name}: no bare stretches of open ground`, () => {
    const step = 60;
    for (let x = view.left + 90; x < view.right - 90; x += step)
      for (let y = view.top + 90; y < view.bottom - 90; y += step) {
        if (nearestRoad(roads, [x, y]) < 170) continue;
        if (keepOut.some((r) => x > r.x0 - 170 && x < r.x1 + 170 && y > r.y0 - 170 && y < r.y1 + 170))
          continue;
        const near = Math.min(...drawings.map((d) => apart([d.x, d.y], [x, y])));
        assert.ok(near < 190, `nothing near ${x | 0},${y | 0}: ${near | 0}`);
      }
  });
}

test("a drawing that's on screen at two sizes is in the same place in both", () => {
  const at = (page) => {
    const view = spread(...page);
    return placeDrawings(PIECES, { view, roads: allRoads(ROUTES, LEGS, ...page), keepOut: [] });
  };
  const a = at(["desktop", 1440, 900]);
  const b = at(["desktop", 1920, 960]);
  const key = (d) => `${d.piece}@${d.x.toFixed(2)},${d.y.toFixed(2)}`;
  const shared = a.filter((d) => b.some((e) => key(e) === key(d)));
  assert.ok(shared.length > a.length * 0.5, `${shared.length} of ${a.length}`);
});
