import { test } from "node:test";
import assert from "node:assert/strict";
import { ROADS } from "./fixtures.js";
import { LOOK, milestoneStep } from "./path.js";

for (const { route, road } of ROADS) {
  test(`${route.label}: one stop per site, in order`, () => {
    assert.deepEqual(road.stops.map((s) => s.id), route.sites.map((s) => s.id));
    assert.equal(road.stops[0].s, LOOK);
  });

  test(`${route.label}: every stop stands clear of the road it's seen from`, () => {
    for (const stop of road.stops)
      for (let s = stop.s - LOOK; s < stop.s + 12; s++) {
        const [x, z] = road.at(s);
        assert.ok(Math.hypot(stop.x - x, stop.z - z) > 9, stop.id);
      }
  });

  // the road must be the map's own line, only bigger: same corners, same
  // proportions, nothing invented
  test(`${route.label}: the road has the map's exact shape`, () => {
    const [ox, oz] = road.at(LOOK);
    const origin = road.chartAt(LOOK);
    for (let s = LOOK; s <= road.length; s += 2) {
      const [x, z] = road.at(s);
      const [u, v] = road.chartAt(s);
      const mx = (u - origin[0]) * 977 * road.scale;
      const mz = -(v - origin[1]) * 648 * road.scale;
      const off = Math.hypot(x - ox - mx, z - oz - mz);
      assert.ok(off < 20, `${off.toFixed(1)} units off at ${s}`);
    }
  });

  test(`${route.label}: the view never whips round`, () => {
    for (let s = road.min; s < road.max; s++)
      assert.ok(Math.abs(road.gaze(s + 1) - road.gaze(s)) < 0.14);
  });

  test(`${route.label}: stops are far enough apart to leave one for the next`, () => {
    road.legs.forEach((leg) => assert.ok(leg.to - leg.from >= 84, leg.key));
  });

  test(`${route.label}: effort rises all the way and inverts`, () => {
    for (let s = road.min; s < road.max; s += 7) {
      assert.ok(road.effort(s + 1) > road.effort(s));
      assert.ok(Math.abs(road.atEffort(road.effort(s)) - s) < 0.01);
    }
  });

  test(`${route.label}: no milestone stands on the road`, () => {
    for (const stone of road.milestones)
      for (let s = stone.s - 80; s < stone.s + 80; s++) {
        const [x, z] = road.at(s);
        assert.ok(Math.hypot(x - stone.x, z - stone.z) > 2.6, `${stone.km} km`);
      }
  });

  test(`${route.label}: picking a point on the map lands on it`, () => {
    for (let s = LOOK; s < road.length; s += 11) {
      const point = road.chartAt(s);
      const [u, v] = road.chartAt(road.nearest(point, s));
      assert.ok(Math.hypot(u - point[0], v - point[1]) < 0.003);
    }
  });

  test(`${route.label}: is continuous and unit speed`, () => {
    for (let s = road.min; s < road.max; s++) {
      const [a, b] = [road.at(s), road.at(s + 1)];
      assert.ok(Math.abs(Math.hypot(b[0] - a[0], b[1] - a[1]) - 1) < 0.05);
    }
  });

  test(`${route.label}: the chart lands on each stop's pin`, () => {
    road.stops.forEach((stop, i) => {
      const [u, v] = road.chartAt(stop.s);
      const [pu, pv] = route.sites[i].pin;
      assert.ok(Math.hypot(u - pu, v - pv) < 0.02, `${stop.id}: ${u},${v} vs ${pu},${pv}`);
    });
  });

  test(`${route.label}: milestones are real km, at most 12 a leg`, () => {
    road.legs.forEach((leg) => {
      const own = road.milestones.filter((m) => m.leg === leg.index);
      assert.ok(own.length >= 1 && own.length <= 12);
      own.forEach((m) =>
        assert.ok(m.km > 0 && m.km < leg.km && m.s > leg.from && m.s < leg.to),
      );
    });
  });
}

test("milestone spacing", () => {
  assert.deepEqual([2, 10, 13, 16, 42, 113].map(milestoneStep), [1, 1, 1, 5, 5, 10]);
});

// a panel opens over the right of the screen, so every drawing stands on the
// left of the road, where opening one needn't slide the view far
for (const { route, road } of ROADS)
  test(`${route.label}: every stop stands on the left of the road`, async () => {
    const { cameraAt, toView } = await import("./camera.js");
    for (const stop of road.stops) {
      const cam = cameraAt(road, stop.s - LOOK, { w: 1440, h: 900, aside: 0 });
      assert.ok(toView(cam, stop.x, stop.z)[0] < 0, stop.id);
    }
  });

// one that stands nearer, to keep clear of a bend, is drawn smaller, so every
// drawing looks the same size from where the traveller halts
for (const { route, road } of ROADS)
  test(`${route.label}: every stop looks the same size from its halt`, () => {
    const seen = road.stops.map((stop) => {
      const [x, z] = road.at(stop.s - LOOK);
      return (stop.scale ?? 1) / Math.hypot(stop.x - x, stop.z - z);
    });
    const typical = 1 / Math.hypot(LOOK, 13.7);
    for (const [i, size] of seen.entries())
      assert.ok(Math.abs(size / typical - 1) < 0.12, `${road.stops[i].id}: ${size / typical}`);
  });
