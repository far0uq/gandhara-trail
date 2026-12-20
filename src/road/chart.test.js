import { test } from "node:test";
import assert from "node:assert/strict";
import { ROUTES } from "../data/routes.js";
import { LEGS } from "./fixtures.js";
import { FRAMES, artPoint, chartPoints, fitChart, framing, mapPoint, placeNames } from "./chart.js";

const NAME_H = 30;
const CHAR_W = 11;
const stopsOf = (route, bp) =>
  route.sites.map((site) => {
    const [x, y] = mapPoint(route, site.pin, bp);
    return { x, y, w: site.name.length * CHAR_W, h: NAME_H };
  });
const apply = (f, [x, y]) => [x * f.scale + f.tx, y * f.scale + f.ty];

test("matches where the painted map puts Taxila Museum", () => {
  const [x, y] = mapPoint(ROUTES[0], ROUTES[0].sites[0].pin, "desktop");
  assert.ok(Math.abs(x - 711) < 3 && Math.abs(y - 585) < 3);
});

test("names never overlap each other, and stay on the map", () => {
  for (const route of ROUTES) {
    const stops = stopsOf(route, "desktop");
    const placed = placeNames(stops, FRAMES.desktop);
    const boxes = placed.map((p, i) => ({ ...p, w: stops[i].w, h: stops[i].h }));
    boxes.forEach((a, i) => {
      assert.ok(a.x - a.w / 2 >= 0 && a.x + a.w / 2 <= FRAMES.desktop[0], route.sites[i].name);
      boxes.slice(i + 1).forEach((b) =>
        assert.ok(
          Math.abs(a.x - b.x) >= (a.w + b.w) / 2 || Math.abs(a.y - b.y) >= (a.h + b.h) / 2,
          `${route.label} ${i}`,
        ),
      );
    });
  }
});

test("every route fits the corner", () => {
  for (const route of ROUTES) {
    const points = chartPoints(route, LEGS);
    const f = fitChart(points, 240, 150, 12);
    for (const [x, y] of points.map((p) => apply(f, p)))
      assert.ok(x >= 11.9 && x <= 228.1 && y >= 11.9 && y <= 138.1);
  }
});

test("the full map's framing and its points agree", () => {
  for (const bp of Object.keys(FRAMES))
    for (const route of ROUTES) {
      const pin = route.sites[1].pin;
      const [x, y] = apply(framing(route, bp), artPoint(pin));
      const [mx, my] = mapPoint(route, pin, bp);
      assert.ok(Math.hypot(x - mx, y - my) < 1e-6);
    }
});
