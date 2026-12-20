import { test } from "node:test";
import assert from "node:assert/strict";
import { ROUTES } from "../data/routes.js";
import { LEGS, ROADS } from "./fixtures.js";
import { artPoint, chartPoints, fitChart, framing, pickOnChart } from "./chart.js";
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
