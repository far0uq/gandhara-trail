import { test } from "node:test";
import assert from "node:assert/strict";
import { ROUTES } from "../data/routes.js";
import { chartPoints, framing, spread } from "./chart.js";
import { LEGS } from "./fixtures.js";
import { LINE, joinRoutes, junctionPixels, revealed, trace } from "./links.js";

const PAGES = [
  ["desktop", 1280, 720],
  ["desktop", 1440, 900],
  ["desktop", 1536, 730],
  ["desktop", 1920, 960],
  ["desktop", 2560, 1300],
  ["tablet", 820, 1180],
  ["mobile", 390, 844],
  ["mobile", 375, 667],
  ["mobile", 430, 932],
  // phones on their side
  ["mobile", 844, 390],
  ["mobile", 667, 375],
];
// the page's words above and below the map: the header, and the legend and
// ticket button (on a phone on its side, a slimmer band of each)
const CLEAR = (w, h) => (h < w && h <= 500 ? [64, 74] : [85, 187]);
const apart = ([a, b], [c, d]) => Math.hypot(a - c, b - d);

for (const page of PAGES) {
  const name = page.join(" ");
  const { shape, left, top, scale } = spread(...page);
  const onPage = ([x, y]) => [(x - left) * scale, (y - top) * scale];
  const lines = ROUTES.map((route) =>
    trace(chartPoints(route, LEGS).map(([x, y]) => [x + route.place[shape][0], y + route.place[shape][1]])),
  );
  const joins = joinRoutes(ROUTES, LEGS, ...page);
  const { links, roads } = joins;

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
    const [above, below] = CLEAR(page[1], page[2]);
    for (const [x, y] of lines.flat().map(onPage))
      assert.ok(x > 12 && x < page[1] - 12 && y > above && y < page[2] - below, `${x},${y}`);
  });
}

// on a phone held upright the routes stack, Route 3 at the top and Route 1 at
// the foot, each near the width of the page and centred on it
for (const page of [["mobile", 390, 844], ["mobile", 375, 667], ["mobile", 430, 932]]) {
  test(`${page.join(" ")}: the routes stack across the page, 3 over 2 over 1`, () => {
    const { shape, left, top, scale } = spread(...page);
    const onPage = ([x, y]) => [(x - left) * scale, (y - top) * scale];
    const boxes = ROUTES.map((route) => {
      const pts = chartPoints(route, LEGS).map(([x, y]) => onPage([x + route.place[shape][0], y + route.place[shape][1]]));
      const xs = pts.map(([x]) => x);
      const ys = pts.map(([, y]) => y);
      return { x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys) };
    });
    for (const b of boxes) {
      assert.ok(b.x1 - b.x0 > page[1] * 0.7, `${b.x1 - b.x0} wide`);
      assert.ok(Math.abs((b.x0 + b.x1) / 2 - page[1] / 2) < page[1] * 0.1, "centred");
    }
    const [one, two, three] = boxes;
    assert.ok(three.y1 < two.y0 && two.y1 < one.y0);
  });
}

// on its side the three sit in a row, as on a laptop, as big as the room allows
test("a phone on its side has the routes in a row, filling the room between its bands", () => {
  const { shape, scale } = spread("mobile", 844, 390);
  assert.equal(shape, "wide");
  assert.ok(scale > 0.5, `${scale}`);
});

// the junction is costly to paint, so these check it on two pages
for (const page of [PAGES[1], PAGES[5]]) {
  const name = page.join(" ");
  const joins = joinRoutes(ROUTES, LEGS, ...page);
  const { data, when, wide, x0, y0 } = junctionPixels(joins);
  const at = (x, y) => (y - y0) * wide + (x - x0);
  const alpha = (x, y) => data[at(x, y) * 4 + 3];

  test(`${name}: the junction grows in as itself, with no other picture to swap to`, () => {
    for (let n = 0; n < when.length; n++) {
      if (!data[n * 4 + 3]) continue;
      assert.ok(when[n] >= 0 && when[n] <= 1, `${when[n]}`);
      // all there once grown, and none of it before
      assert.equal(revealed(when[n], 1), 1);
    }
    assert.equal(revealed(0.3, 0), 0);
    // each strand reaches out from its route before it gets near the others
    for (const { line } of joins.links) {
      const out = at(...line[30].map(Math.round));
      const near = at(...line[line.length - 12].map(Math.round));
      assert.ok(data[out * 4 + 3] && data[near * 4 + 3]);
      assert.ok(when[out] < when[near], `${when[out]} ${when[near]}`);
    }
  });

  test(`${name}: where the three meet is solid grey, not see-through`, () => {
    const meet = joins.links[0].line.at(-1).map(Math.round);
    assert.ok(alpha(...meet) > 0.95 * 255, `${alpha(...meet)}`);
    // while each route's own colour still shows as it sets out
    for (const { line } of joins.links) assert.ok(alpha(...line[30].map(Math.round)) > 200);
  });
}
