import { test } from "node:test";
import assert from "node:assert/strict";
import { paneFor } from "./pane.js";

test("on a wide screen the panel is a card 1.25/4 wide down the right, set in like a site's card, and the map takes the rest", () => {
  const { panel, map } = paneFor(1600, 900, false);
  assert.deepEqual(panel, { x: 1070, y: 26, w: 500, h: 848 });
  assert.equal(map.x, 0);
  assert.equal(map.w, 1070);
});
test("on a wide screen the map stops short of the ticket button on its band at the foot", () => {
  const { map } = paneFor(1600, 900, false);
  assert.equal(map.y + map.h, 900 - 84);
});
test("the panel never gets narrower than 360px", () => {
  assert.equal(paneFor(1100, 700, false).panel.w, 360);
});
test("on a phone the panel is a sheet along the bottom, the map above", () => {
  const { panel, map } = paneFor(390, 844, true);
  assert.equal(panel.w, 390);
  assert.ok(panel.y > 400 && panel.y + panel.h === 844);
  assert.ok(map.y + map.h <= panel.y);
});
test("on a phone on its side the panel is a card down the right, the map beside it clear of the ticket button", () => {
  const { panel, map } = paneFor(844, 390, true);
  assert.equal(panel.x + panel.w, 844 - 10);
  assert.equal(panel.y, 10);
  assert.ok(panel.w >= 300 && panel.w <= 844 - 260);
  assert.equal(map.x, 0);
  assert.equal(map.w, panel.x);
  assert.ok(map.y + map.h <= 390 - 56);
});
