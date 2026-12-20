import { test } from "node:test";
import assert from "node:assert/strict";
import { ROUTES } from "../data/routes.js";
import { LEGS, ROADS } from "./fixtures.js";
import { artPoint, chartPoints, fitChart, framing, pickOnChart } from "./chart.js";
import { LOOK } from "./path.js";

const apply = (f, [x, y]) => [x * f.scale + f.tx, y * f.scale + f.ty];

test("the artwork's framing matches where the page puts it", () => {
  // translate(18%, 15%) scale(0.6) about the centre of a 1440x900 box
  const [x, y] = apply(framing({ offset: "translate(18%, 15%) scale(0.60)" }, "desktop", 1440, 900), artPoint([0.1902, 0.4704]));
  assert.ok(Math.abs(x - 711) < 3 && Math.abs(y - 585) < 3);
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
