import { test } from "node:test";
import assert from "node:assert/strict";
import { paneFor } from "./pane.js";

test("on a wide screen the panel is a card 1.25/4 wide, set in like a site's card, and the map takes the rest", () => {
  const { panel, map } = paneFor(1600, 900, false);
  assert.deepEqual(panel, { x: 30, y: 26, w: 500, h: 848 });
  assert.equal(map.x, 530);
  assert.equal(map.w, 1070);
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
