import { test } from "node:test";
import assert from "node:assert/strict";
import { ROADS } from "./fixtures.js";
import { LOOK } from "./path.js";
import { buildScenery } from "./scenery.js";

const tall = (t) => ["tree", "poplar", "house"].includes(t.type);
ROADS.forEach(({ route, road }, routeIndex) => {
  const things = buildScenery(road, routeIndex);

  test(`${route.label}: nothing tall stands on any part of the road`, () => {
    for (const t of things.filter(tall))
      for (let s = road.min; s < road.max + 100; s += 2) {
        const [x, z] = road.at(s);
        assert.ok(Math.hypot(t.x - x, t.z - z) >= 6);
      }
  });

  test(`${route.label}: nothing at all grows through the road`, () => {
    for (const t of things.filter((t) => t.type !== "river"))
      for (let s = road.min; s < road.max + 100; s += 1) {
        const [x, z] = road.at(s);
        assert.ok(Math.hypot(t.x - x, t.z - z) >= 2, t.type);
      }
  });

  test(`${route.label}: nothing tall blocks the view of a stop`, () => {
    for (const stop of road.stops)
      for (const back of [0, 15, 30]) {
        const eye = road.at(stop.s - LOOK - back);
        const [dx, dz] = [stop.x - eye[0], stop.z - eye[1]];
        const far = Math.hypot(dx, dz);
        for (const t of things.filter(tall)) {
          const [tx, tz] = [t.x - eye[0], t.z - eye[1]];
          const along = (tx * dx + tz * dz) / far;
          const across = Math.abs(tx * dz - tz * dx) / far;
          assert.ok(
            along < 0 || along > far || across > 9 * (along / far),
            `${t.type} in front of ${stop.id}`,
          );
        }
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
