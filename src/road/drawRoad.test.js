import { test } from "node:test";
import assert from "node:assert/strict";
import { ROADS } from "./fixtures.js";
import { shownAt } from "./drawRoad.js";

test("the road starts underfoot, fading in, and fades away after the last stop", () => {
  for (const { road } of ROADS) {
    // a route opens with the traveller standing at road.min
    assert.equal(shownAt(road, road.min), 0);
    assert.ok(shownAt(road, road.min + 8) > 0.5);
    for (let s = road.min + 14; s <= road.length - 10; s += 5) assert.equal(shownAt(road, s), 1);
    assert.ok(shownAt(road, road.length) > 0.8);
    assert.equal(shownAt(road, road.length + 60), 0);
  }
});
