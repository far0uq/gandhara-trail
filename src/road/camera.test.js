import { test } from "node:test";
import assert from "node:assert/strict";
import { ROADS } from "./fixtures.js";
import { LOOK } from "./path.js";
import { STOP_W, besidePanel, cameraAt, lookout, panelShift, project, toView } from "./camera.js";

for (const { route, road } of ROADS) {
  test(`${route.label}: a halted traveller sees the stop in front, on its own side`, () => {
    road.stops.forEach((stop) => {
      const cam = cameraAt(road, stop.s - LOOK, { w: 1440, h: 900, bob: false });
      const [X, Z] = toView(cam, stop.x, stop.z);
      assert.ok(Z > 20 && Z < 50, `${stop.id} is ${Z} ahead`);
      assert.equal(Math.sign(X), stop.side, stop.id);
      assert.equal(lookout(road, stop.s - LOOK), 1);
    });
  });

  test(`${route.label}: phones centre the stop`, () => {
    road.stops.forEach((stop) => {
      const cam = cameraAt(road, stop.s - LOOK, { w: 390, h: 844, bob: false });
      const [X, Z] = toView(cam, stop.x, stop.z);
      assert.ok(Math.abs(project(cam, X, 0, Z)[0] - 195) < 12, stop.id);
    });
  });
}

test("the lookout is down again midway along a leg", () => {
  const { road } = ROADS[2];
  const leg = road.legs[2];
  assert.equal(lookout(road, (leg.from + leg.to) / 2 - LOOK), 0);
});

test("an open panel leaves the stop centred in the space beside it", () => {
  for (const [w, left] of [[1440, 890], [1100, 630], [800, 310]])
    assert.ok(Math.abs(w * 0.7 + panelShift(w * 0.7, w, left) - left / 2) < 1);
});

test("the whole drawing fits beside an open panel, at any width", () => {
  for (const { road } of ROADS)
    for (const [w, h, left] of [[1440, 900, 890], [1100, 800, 630], [800, 900, 302]])
      road.stops.forEach((stop, i) => {
        const { shift, zoom } = besidePanel(road, i, { w, h, left });
        const cam = cameraAt(road, stop.s - LOOK, { w, h, shift, zoom, bob: false });
        const [X, Z] = toView(cam, stop.x, stop.z);
        const x = project(cam, X, 0, Z)[0];
        const half = (STOP_W * cam.focal) / Z / 2;
        assert.ok(x - half >= 0 && x + half <= left, `${stop.id} at ${w}`);
      });
});

test("the whole drawing is in view at every stop, at any width", () => {
  for (const { road } of ROADS)
    for (const [w, h] of [[1440, 900], [1024, 768], [800, 1000], [390, 844], [320, 568]])
      road.stops.forEach((stop) => {
        const cam = cameraAt(road, stop.s - LOOK, { w, h, bob: false });
        const [X, Z] = toView(cam, stop.x, stop.z);
        const x = project(cam, X, 0, Z)[0];
        const half = (STOP_W * cam.focal) / Z / 2;
        assert.ok(x - half >= 0 && x + half <= w, `${stop.id} at ${w}: ${x - half}`);
      });
});
