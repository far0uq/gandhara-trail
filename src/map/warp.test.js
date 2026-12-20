import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { RIVERS } from "../data/land.js";
import { ROUTES } from "../data/routes.js";
import { groundOn, warp } from "./warp.js";

const SITES = JSON.parse(readFileSync(new URL("../data/sites.json", import.meta.url)));

test("a warp carries its pins where they belong, and moves evenly between them", () => {
  const pins = [[[0, 0], [10, 20]], [[0, 1], [110, 20]], [[1, 0], [10, 120]], [[1, 1], [110, 120]]];
  const to = warp(pins);
  for (const [from, [x, y]] of pins) {
    const [a, b] = to(from);
    assert.ok(Math.hypot(a - x, b - y) < 1);
  }
  const [x, y] = to([0.5, 0.5]);
  assert.ok(Math.hypot(x - 60, y - 70) < 1);
});

for (const [breakpoint, w, h] of [["desktop", 1440, 900], ["desktop", 1920, 1080], ["tablet", 820, 1180], ["mobile", 390, 844]]) {
  test(`${breakpoint} ${w}x${h}: north is up and west is left`, () => {
    const at = groundOn(ROUTES, SITES, breakpoint, w, h);
    const [khyber, hund, taxila, swat] = [[34.1, 71.2], [34.01, 72.43], [33.75, 72.82], [34.75, 72.36]].map(at);
    assert.ok(khyber[0] < hund[0] && swat[1] < hund[1] && taxila[1] > hund[1]);
  });

  test(`${breakpoint} ${w}x${h}: the Indus runs north to south, right off the page`, () => {
    const at = groundOn(ROUTES, SITES, breakpoint, w, h);
    const line = RIVERS[0].line.map(at);
    const outside = ([x, y]) => x < 0 || x > w || y < 0 || y > h;
    assert.ok(outside(line[0]) && outside(line.at(-1)));
    assert.ok(line[0][1] < line.at(-1)[1]);
  });
}
