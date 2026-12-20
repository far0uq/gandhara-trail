import { test } from "node:test";
import assert from "node:assert/strict";
import { ROUTES } from "../data/routes.js";
import { chartPoints, framing, spread } from "./chart.js";
import { LEGS } from "./fixtures.js";
import { LINE, joinRoutes, trace } from "./links.js";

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

for (const page of PAGES) {
  const name = page.join(" ");
  const { shape, left, top, scale } = spread(...page);
  const onPage = ([x, y]) => [(x - left) * scale, (y - top) * scale];
  const lines = ROUTES.map((route) =>
    trace(chartPoints(route, LEGS).map(([x, y]) => [x + route.place[shape][0], y + route.place[shape][1]])),
  );
  const { links, roads } = joinRoutes(ROUTES, LEGS, ...page);

  test(`${name}: the layout agrees with where the artwork is put`, () => {
    ROUTES.forEach((route) => {
      const f = framing(route, ...page);
      const [x, y] = onPage(route.place[shape]);
      assert.ok(Math.hypot(x - f.tx, y - f.ty) < 1e-6);
    });
  });

  test(`${name}: a strand from each route, all meeting at one place`, () => {
    assert.equal(links.length, 3);
    links.forEach(({ line }, i) => {
      assert.ok(lines[i].some((p) => apart(p, line[0]) < 2), `strand ${i} starts on its route`);
      assert.ok(apart(line.at(-1), links[0].line.at(-1)) < 1e-6);
      assert.ok(line.length > LINE, "each is long enough to be seen growing");
    });
  });

  test(`${name}: nothing bends sharply, least of all where it leaves a route`, () => {
    const bend = (line, i, d) => {
      const way = (j) => Math.atan2(line[j + d][1] - line[j][1], line[j + d][0] - line[j][0]);
      const turn = way(i) - way(i - d);
      return Math.abs(turn - Math.round(turn / (Math.PI * 2)) * Math.PI * 2);
    };
    const through = [...links[1].line, ...links[0].line.toReversed().slice(1)];
    for (const line of [through, ...roads.map((road) => road.line)]) {
      for (let i = 10; i < line.length - 10; i++) assert.ok(bend(line, i, 10) < 0.42, `${i}`);
      // straight on until it's out from under the painted end
      assert.ok(bend(line, 8, 7) < 0.03);
    }
  });

  test(`${name}: a road leaves every open end and runs off the page`, () => {
    assert.equal(roads.length, 4);
    for (const { line } of roads) {
      assert.ok(lines.some((l) => apart(l[0], line[0]) < 2 || apart(l.at(-1), line[0]) < 2));
      const [x, y] = onPage(line.at(-1));
      const half = (LINE / 2) * scale;
      assert.ok(x < -half || x > page[1] + half || y < -half || y > page[2] + half);
    }
  });

  test(`${name}: no road runs into a route, or another road`, () => {
    const others = [...lines, ...links.map(({ line }) => line)];
    roads.forEach(({ line }, i) => {
      const away = line.slice(LINE * 2);
      for (const other of [...others, ...roads.filter((_, j) => j !== i).map((r) => r.line)])
        for (const p of away.filter((_, k) => k % 6 === 0))
          for (const q of other) assert.ok(apart(p, q) > LINE * 1.3, `road ${i} at ${onPage(p)}`);
    });
  });

  test(`${name}: the routes never touch, and keep clear of the page's words`, () => {
    for (const [a, b] of [[0, 1], [1, 2], [0, 2]])
      for (const p of lines[a].filter((_, k) => k % 4 === 0))
        for (const q of lines[b]) assert.ok(apart(p, q) > LINE * 1.4, `${a} and ${b}`);
    for (const [x, y] of lines.flat().map(onPage))
      assert.ok(x > 12 && x < page[1] - 12 && y > 85 && y < page[2] - 187, `${x},${y}`);
  });
}
