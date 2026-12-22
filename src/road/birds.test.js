import { test } from "node:test";
import assert from "node:assert/strict";
import { SHOULDER, WINGBEAT, flightTime, nextFlightIn, planFlight, stillFlying, wingPath } from "./birds.js";

// a fixed run of "random" numbers, so a flight can be checked
const seeded = (seed) => () => {
  seed = (seed * 16807) % 2147483647;
  return (seed - 1) / 2147483646;
};

test("a flock is one to three birds", () => {
  for (let s = 1; s < 60; s++) {
    const n = planFlight(seeded(s), 1400, 900).length;
    assert.ok(n >= 1 && n <= 3, `${n}`);
  }
});

test("they come in off one side and leave off the other", () => {
  for (let s = 1; s < 60; s++) {
    for (const b of planFlight(seeded(s), 1400, 900)) {
      const offLeft = (x) => x < -20;
      const offRight = (x) => x > 1420;
      assert.ok((offLeft(b.x0) && offRight(b.x1)) || (offRight(b.x0) && offLeft(b.x1)));
      assert.equal(b.facing, b.x1 > b.x0 ? 1 : -1);
    }
  }
});

test("they keep to the sky over the map, and fly together", () => {
  for (let s = 1; s < 60; s++) {
    const flock = planFlight(seeded(s), 1400, 900);
    for (const b of flock) {
      assert.ok(b.y0 > 40 && b.y0 < 900 * 0.75 && b.y1 > 0 && b.y1 < 900 * 0.8);
      assert.ok(b.ms >= 14000 && b.ms <= 26000);
    }
    assert.ok(new Set(flock.map((b) => b.facing)).size === 1);
  }
});

test("flights are occasional", () => {
  for (let s = 1; s < 60; s++) {
    const ms = nextFlightIn(seeded(s));
    assert.ok(ms >= 18000 && ms <= 40000);
  }
});

test("every pose of the wingbeat is drawn the same way, so one can melt into the next", () => {
  const shapes = WINGBEAT.map((pose) => wingPath(pose).replace(/[-\d.]+/g, "#"));
  assert.ok(WINGBEAT.length >= 4);
  assert.equal(new Set(shapes).size, 1);
  // it comes back round to where it started
  assert.deepEqual(WINGBEAT.at(-1), WINGBEAT[0]);
});

test("both wings meet at the shoulder, and the right is the left in a mirror", () => {
  for (const pose of WINGBEAT) {
    assert.deepEqual(pose.at(-1), SHOULDER);
    const left = wingPath(pose).match(/[-\d.]+/g).map(Number);
    const right = wingPath(pose, true).match(/[-\d.]+/g).map(Number);
    left.forEach((v, i) => assert.equal(right[i], i % 2 ? v : 2 * SHOULDER[0] - v));
  }
});

test("the beat goes up, then down below the shoulder", () => {
  const tipY = WINGBEAT.map((pose) => pose[0][1]);
  assert.ok(Math.min(...tipY) < SHOULDER[1] - 12);
  assert.ok(Math.max(...tipY) > SHOULDER[1] + 4);
});

test("a flock is gone once its slowest bird's crossing is over", () => {
  const birds = [{ delay: 0, ms: 16000 }, { delay: 600, ms: 18000 }];
  assert.equal(flightTime(birds), 18600);
  const flocks = [
    { id: 1, ends: 10000 },
    { id: 2, ends: 30000 },
  ];
  assert.deepEqual(stillFlying(flocks, 20000).map((f) => f.id), [2]);
  // nothing landed: the same list back, so nothing redraws
  assert.equal(stillFlying(flocks, 5000), flocks);
});
