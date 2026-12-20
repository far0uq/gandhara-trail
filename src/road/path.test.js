import { test } from "node:test";
import assert from "node:assert/strict";
import { ROADS } from "./fixtures.js";
import { LOOK, milestoneStep } from "./path.js";

for (const { route, road } of ROADS) {
  test(`${route.label}: one stop per site, in order, sides alternating`, () => {
    assert.deepEqual(road.stops.map((s) => s.id), route.sites.map((s) => s.id));
    road.stops.forEach((s, i) => assert.equal(s.side, i % 2 ? 1 : -1));
    assert.equal(road.stops[0].s, LOOK);
  });

  test(`${route.label}: never turns faster than MAX_TURN`, () => {
    for (let s = road.min; s < road.max + 100; s++)
      assert.ok(Math.abs(road.heading(s + 1) - road.heading(s)) <= 0.0201);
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
