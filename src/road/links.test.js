import { test } from "node:test";
import assert from "node:assert/strict";
import { ROUTES } from "../data/routes.js";
import { chartPoints, framing } from "./chart.js";
import { LEGS } from "./fixtures.js";
import { LINE, linkRoutes } from "./links.js";

const PAGES = [
  ["desktop", 1280, 720],
  ["desktop", 1440, 900],
  ["desktop", 1536, 730],
  ["desktop", 1920, 960],
  ["desktop", 2560, 1300],
  ["tablet", 820, 1180],
  ["mobile", 390, 844],
];
const apart = ([a, b], [c, d]) => Math.hypot(a - c, b - d);

/** A route's line on the page, with no long gaps between points. */
const drawn = (route, page) => {
  const { scale, tx, ty } = framing(route, ...page);
  const line = chartPoints(route, LEGS).map(([x, y]) => [x * scale + tx, y * scale + ty]);
  return line.flatMap((p, i) =>
    i ? [0.25, 0.5, 0.75, 1].map((t) => p.map((v, k) => line[i - 1][k] + (v - line[i - 1][k]) * t)) : [p],
  );
};

for (const page of PAGES) {
  const name = page.join(" ");
  const lines = ROUTES.map((route) => drawn(route, page));
  const width = framing(ROUTES[0], ...page).scale * LINE;

  test(`${name}: the links join all three routes into one`, () => {
    const links = linkRoutes(ROUTES, LEGS, ...page);
    const on = (p) => lines.findIndex((line) => line.some((q) => apart(p, q) < width / 2));
    const joined = links.map(({ points }) => [on(points[0]), on(points.at(-1))].sort().join());
    assert.deepEqual(joined.sort(), ["0,1", "1,2"]);
    for (const { points } of links)
      assert.ok(apart(points[0], points.at(-1)) < width * 9, "a link is only short");
  });

  test(`${name}: the routes themselves never touch, and stay on the page`, () => {
    for (const [a, b] of [[0, 1], [1, 2], [0, 2]])
      for (const p of lines[a])
        for (const q of lines[b]) assert.ok(apart(p, q) > width * 1.4, `${a} and ${b}`);
    for (const [x, y] of lines.flat())
      assert.ok(x > width && x < page[1] - width && y > 85 && y < page[2] - 187, `${x},${y}`);
  });
}
