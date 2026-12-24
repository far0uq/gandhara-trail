import { test } from "node:test";
import assert from "node:assert/strict";
import { ROUTES } from "../data/routes.js";
import { LEGS, ROADS } from "./fixtures.js";
import { ART_H, ART_W, DOT, artPoint, chartPoints, dotsOnPage, fitChart, framing, pickOnChart } from "./chart.js";
import { LOOK } from "./path.js";

const apply = (f, [x, y]) => [x * f.scale + f.tx, y * f.scale + f.ty];

test("the routes keep their spacing, in proportion, on any wide screen", () => {
  const gap = (page) => {
    const [a, b] = ROUTES.map((route) => framing(route, ...page));
    return [(a.tx - b.tx) / a.scale, (a.ty - b.ty) / a.scale];
  };
  const wide = gap(["desktop", 1920, 960]);
  gap(["desktop", 1280, 720]).forEach((x, i) => assert.ok(Math.abs(x - wide[i]) < 1e-6));
});

test("every route fits the corner", () => {
  for (const route of ROUTES) {
    const points = chartPoints(route, LEGS);
    const f = fitChart(points, 240, 150, 12);
    for (const [x, y] of points.map((p) => apply(f, p)))
      assert.ok(x >= 11.9 && x <= 228.1 && y >= 11.9 && y <= 138.1);
  }
});

for (const { route, road } of ROADS) {
  const chart = fitChart(chartPoints(route, LEGS), 240, 150, 16);
  const onChart = (s) => apply(chart, artPoint(road.chartAt(s)));

  test(`${route.label}: a click on the corner map goes to that point of the road`, () => {
    for (let s = LOOK; s < road.length; s += 17) {
      const click = onChart(s);
      const [x, y] = onChart(pickOnChart(road, chart, click, s) + LOOK);
      // anything this near a stop's dot means the stop
      assert.ok(Math.hypot(x - click[0], y - click[1]) < 14, `${s}`);
    }
  });

  test(`${route.label}: a click never leaves you halfway round a hairpin`, () => {
    for (let s = LOOK; s < road.length - 60; s += 5) {
      const pos = pickOnChart(road, chart, onChart(s), s);
      if (road.stops.some((stop) => stop.s - LOOK === pos)) continue;
      assert.ok(Math.abs(road.gaze(pos + 5) - road.gaze(pos - 5)) < 0.45, `${pos}`);
    }
  });

  test(`${route.label}: a click beside a dot means that stop`, () => {
    road.stops.forEach((stop) => {
      const [x, y] = onChart(stop.s);
      assert.equal(pickOnChart(road, chart, [x + 1, y + 1], stop.s), stop.s - LOOK);
    });
  });

  test(`${route.label}: a click off the line still lands on the road`, () => {
    for (const click of [[0, 0], [240, 150], [120, 0]]) {
      const pos = pickOnChart(road, chart, click, 0);
      assert.ok(pos >= road.min && pos <= road.max);
    }
  });
}

test("the dots on the full map sit on each route's painted pins", () => {
  assert.ok(DOT[0] > DOT[1] * 1.5, "wider than tall");
  for (const route of ROUTES) {
    const frame = framing(route, "desktop", 1440, 900);
    const dots = dotsOnPage(route, "desktop", 1440, 900);
    assert.equal(dots.length, route.sites.length);
    dots.forEach((dot, i) => {
      const [u, v] = route.sites[i].pin;
      assert.equal(dot.id, route.sites[i].id);
      assert.ok(Math.abs(dot.x - (u * ART_W * frame.scale + frame.tx)) < 1e-9);
      assert.ok(Math.abs(dot.y - (v * ART_H * frame.scale + frame.ty)) < 1e-9);
      assert.ok(dot.x > 0 && dot.x < 1440 && dot.y > 0 && dot.y < 900, dot.id);
      // as big as the painted dot, a level oval, at this size
      assert.ok(Math.abs(dot.w - DOT[0] * frame.scale) < 1e-9);
      assert.ok(Math.abs(dot.h - DOT[1] * frame.scale) < 1e-9);
    });
  }
});

// a route's artwork is laid out at least as tall as the page, keeping its
// shape, so on a tall phone it starts wider than the page
test("a route's artwork lands where its dots are, even on a tall phone", async () => {
  const { artTransform, framing, ART_W } = await import("./chart.js");
  const { ROUTES } = await import("../data/routes.js");
  for (const [w, h, bp] of [[1440, 900, "desktop"], [380, 834, "mobile"]]) {
    const frame = framing(ROUTES[2], bp, w, h);
    const { scale } = artTransform(frame, w, h);
    const laidOut = Math.max(w, (h * 977) / 648);
    assert.ok(Math.abs(laidOut * scale - frame.scale * ART_W) < 0.5, `${bp}: ${laidOut * scale} vs ${frame.scale * ART_W}`);
  }
});
