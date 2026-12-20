import { test } from "node:test";
import assert from "node:assert/strict";
import { ROADS } from "./fixtures.js";
import { buildScenery } from "./scenery.js";

const tall = (t) => ["tree", "poplar", "house"].includes(t.type);
const signedOffset = (road, t) => {
  const [x, z] = road.at(t.s);
  const h = road.heading(t.s);
  return (t.x - x) * Math.sin(h) - (t.z - z) * Math.cos(h);
};

ROADS.forEach(({ route, road }, routeIndex) => {
  const things = buildScenery(road, routeIndex);

  test(`${route.label}: nothing tall stands on any part of the road`, () => {
    for (const t of things.filter(tall))
      for (let s = road.min; s < road.max + 100; s += 2) {
        const [x, z] = road.at(s);
        assert.ok(Math.hypot(t.x - x, t.z - z) >= 6);
      }
  });

  test(`${route.label}: nothing tall blocks the view of a stop`, () => {
    for (const stop of road.stops)
      for (const t of things.filter(tall)) {
        const ahead = t.s > stop.s - 42 && t.s < stop.s + 12;
        const off = signedOffset(road, t);
        assert.ok(!(ahead && Math.sign(off) === stop.side && Math.abs(off) < 34));
      }
  });

  test(`${route.label}: every leg of 28 km or more has something to pass`, () => {
    for (const leg of road.legs.filter((l) => l.km >= 28))
      assert.ok(
        things.some(
          (t) => ["river", "house"].includes(t.type) && t.s > leg.from && t.s < leg.to,
        ),
        leg.key,
      );
  });

  test(`${route.label}: is in travelling order`, () => {
    for (let i = 1; i < things.length; i++) assert.ok(things[i].s >= things[i - 1].s);
  });
});

test("is repeatable", () => {
  const { road } = ROADS[2];
  assert.deepEqual(buildScenery(road, 2), buildScenery(road, 2));
});
