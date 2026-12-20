import { test } from "node:test";
import assert from "node:assert/strict";
import { ROADS } from "./fixtures.js";
import { LOOK } from "./path.js";
import { STOP_W, besidePanel, cameraAt, lookout, panelShift, passThrough, project, spotlight, toView } from "./camera.js";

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

test("the tour's drawing stands mid-screen, clear of the words and controls", () => {
  for (const [w, h, top, bottom] of [
    [1440, 900, 260, 780],
    [1440, 900, 420, 780],
    [820, 1180, 330, 1060],
    [390, 844, 400, 740],
    [1280, 620, 260, 520],
  ])
    for (const aspect of [0.5, 0.8, 1.3]) {
      const box = spotlight({ w, h, top, bottom, aspect });
      assert.ok(Math.abs(box.x + box.w / 2 - w / 2) < 0.01);
      assert.ok(box.y >= top - 0.01 && box.y + box.h <= bottom + 0.01);
      assert.ok(box.x >= 0 && box.h > 60);
      assert.ok(Math.abs(box.h / box.w - aspect) < 0.01);
    }
  const roomy = spotlight({ w: 1440, h: 900, top: 240, bottom: 780, aspect: 0.8 });
  assert.ok(Math.abs(roomy.y + roomy.h / 2 - 450) < 0.01, "dead centre when there's room");
});

test("walking on from a drawing it only grows and fades, and is gone in time", () => {
  assert.deepEqual(passThrough(0), { grow: 1, alpha: 1 });
  let last = passThrough(0);
  for (let d = 1; d <= 45; d++) {
    const now = passThrough(d);
    assert.ok(now.grow >= last.grow && now.alpha <= last.alpha);
    last = now;
  }
  // before the traveller is level with the place it stood
  assert.equal(passThrough(LOOK - 10).alpha, 0);
});
