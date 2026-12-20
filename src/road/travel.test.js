import { test } from "node:test";
import assert from "node:assert/strict";
import { ROADS } from "./fixtures.js";
import { LOOK } from "./path.js";
import { clampPos, ease, nearestStop, neighbourStop, nudged, planTrip, tripOnMap, wheelToUnits } from "./travel.js";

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

test("neighbouring stops step one at a time and hold at the ends", () => {
  const halt = (i) => road.stops[i].s - LOOK;
  assert.equal(neighbourStop(road, halt(2), 1), 3);
  assert.equal(neighbourStop(road, halt(2), -1), 1);
  assert.equal(neighbourStop(road, halt(2) + 30, -1), 2);
  assert.equal(neighbourStop(road, road.min, -1), 0);
  assert.equal(neighbourStop(road, road.max, 1), road.stops.length - 1);
});

test("nearby stops are walked to, far or backward ones are cut to", () => {
  for (const { road } of ROADS) {
    const halts = road.stops.map((stop) => stop.s - LOOK);
    assert.equal(planTrip(road, halts[0] - 45, halts[0]).cut, false);
    assert.equal(planTrip(road, halts[0], halts.at(-1)).cut, true);
    assert.equal(planTrip(road, halts.at(-1), halts[0]).cut, true);
    assert.equal(planTrip(road, halts[1], halts[0]).cut, true);
  }
});

test("no trip ever rushes or drags", () => {
  for (const { road } of ROADS)
    for (const a of road.stops)
      for (const b of road.stops) {
        const trip = planTrip(road, a.s - LOOK, b.s - LOOK);
        assert.ok(trip.ms <= 3000, `${a.id} to ${b.id}: ${trip.ms}`);
        if (!trip.cut) assert.ok((b.s - a.s) / (trip.ms / 1000) < 100);
      }
});

test("a cut comes out on the road just short of its destination", () => {
  for (const { road } of ROADS) {
    const to = road.stops.at(-1).s - LOOK;
    const trip = planTrip(road, 0, to);
    assert.ok(trip.from < to && to - trip.from < 80);
  }
});

test("scrolling moves by effort, so a tight turn takes more of it", () => {
  for (const { road } of ROADS) {
    const e = (s) => road.effort(s);
    for (let s = 0; s < road.max - 20; s += 25)
      assert.ok(Math.abs(e(nudged(road, s, 12)) - e(s) - 12) < 0.01);
    assert.equal(nudged(road, road.max, 50), road.max);
    assert.equal(nudged(road, road.min, -50), road.min);
  }
});

test("trips picked on the map are quick, however far", () => {
  for (const { road } of ROADS)
    for (const a of road.stops)
      for (const b of road.stops) {
        const from = a.s - LOOK;
        const to = b.s - LOOK;
        const quick = planTrip(road, from, to, { quick: true });
        assert.ok(quick.ms <= 1300, `${a.id} to ${b.id}: ${quick.ms}`);
        assert.ok(quick.ms < planTrip(road, from, to).ms);
      }
});

test("knows which stop the traveller is at", () => {
  for (const { road } of ROADS) {
    road.stops.forEach((stop, i) => {
      assert.equal(nearestStop(road, stop.s - LOOK), i);
      assert.equal(nearestStop(road, stop.s - LOOK + 12), i);
    });
    assert.equal(nearestStop(road, road.min), 0);
  }
});

test("a long journey sets off before it fades, and is still moving after", () => {
  for (const { road } of ROADS)
    for (const leg of road.legs) {
      const [pos, to] = [leg.from - LOOK, leg.to - LOOK];
      const trip = planTrip(road, pos, to);
      if (!trip.cut) continue;
      const leaving = road.effort(trip.leaveTo) - road.effort(pos);
      const arriving = road.effort(to) - road.effort(trip.from);
      assert.ok(leaving > 40 && arriving > 40, leg.key);
      assert.ok(trip.closeMs < trip.leaveMs / 2, "walks in the clear first");
      // speeding up into the fade and slowing down out of it, at one speed
      const ratio = leaving / trip.leaveMs / (arriving / trip.walkMs);
      assert.ok(ratio > 0.8 && ratio < 1.25, `${ratio}`);
    }
});

test("going back sets off backwards", () => {
  for (const { road } of ROADS) {
    const [a, b] = road.stops.map((stop) => stop.s - LOOK);
    const trip = planTrip(road, b, a);
    assert.ok(trip.leaveTo < b && trip.leaveTo >= road.min);
  }
});

test("the map follows a journey all the way, with no leap where the view fades", () => {
  for (const { road } of ROADS)
    for (const leg of road.legs) {
      const [start, to] = [leg.from - LOOK, leg.to - LOOK];
      const trip = planTrip(road, start, to);
      assert.ok(Math.abs(tripOnMap(road, start, trip, 0) - start) < 0.5);
      assert.equal(tripOnMap(road, start, trip, trip.ms), to);
      let last = start;
      for (let ms = 16; ms <= trip.ms; ms += 16) {
        const now = tripOnMap(road, start, trip, ms);
        assert.ok(now >= last - 0.5 && now - last < (to - start) * 0.03 + 1, leg.key);
        last = now;
      }
    }
});
