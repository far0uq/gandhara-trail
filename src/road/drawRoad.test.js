import { test } from "node:test";
import assert from "node:assert/strict";
import { ROADS } from "./fixtures.js";
import { LOOK } from "./path.js";
import { shownAt } from "./drawRoad.js";

test("the road fades in before the first stop and away after the last", () => {
  for (const { road } of ROADS) {
    // underfoot at the first stop there's nothing yet; at the stop it's all there
    assert.equal(shownAt(road, 0), 0);
    assert.equal(shownAt(road, LOOK), 1);
    for (let s = LOOK; s <= road.length - 10; s += 5) assert.equal(shownAt(road, s), 1);
    assert.ok(shownAt(road, road.length) > 0.8);
    assert.equal(shownAt(road, road.length + 60), 0);
    let last = 0;
    for (let s = 0; s < LOOK; s++) {
      assert.ok(shownAt(road, s) >= last);
      last = shownAt(road, s);
    }
  }
});
