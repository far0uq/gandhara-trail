import { test } from "node:test";
import assert from "node:assert/strict";
import { ROADS } from "./fixtures.js";
import { LOOK } from "./path.js";
import { clampPos, ease, neighbourStop, tripMs, wheelToUnits } from "./travel.js";

const { road } = ROADS[2];

test("wheel lines and pixels travel alike", () => {
  const px = wheelToUnits({ deltaY: 100, deltaMode: 0 }, 900);
  const lines = wheelToUnits({ deltaY: 3, deltaMode: 1 }, 900);
  assert.equal(px, 12.5);
  assert.ok(lines / px > 0.4 && lines / px < 1.5);
});

test("a 30 second frame settles without overshooting", () => {
  assert.ok(Math.abs(ease(0, 100, 30) - 100) < 0.01);
  assert.ok(ease(0, 100, 30) <= 100);
});

test("flicking past the end clamps", () => {
  assert.equal(clampPos(road, 1e6), road.max);
  assert.equal(clampPos(road, -1e6), road.min);
});

test("trips to far stops stay short", () => {
  assert.ok(tripMs(1200) <= 2400 && tripMs(90) >= 600);
});

test("neighbouring stops step one at a time and hold at the ends", () => {
  const halt = (i) => road.stops[i].s - LOOK;
  assert.equal(neighbourStop(road, halt(2), 1), 3);
  assert.equal(neighbourStop(road, halt(2), -1), 1);
  assert.equal(neighbourStop(road, halt(2) + 30, -1), 2);
  assert.equal(neighbourStop(road, road.min, -1), 0);
  assert.equal(neighbourStop(road, road.max, 1), road.stops.length - 1);
});
