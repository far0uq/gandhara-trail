// What to draw around the routes, and where, for a page of any size.
import { RIVERS, TOWNS } from "../data/land.js";
import { clamp, smoothstep } from "../road/camera.js";
import { chartPoints, framing } from "../road/chart.js";
import { dotsOn, groundOn } from "./warp.js";
import { smooth } from "./drawLand.js";

// how wide the painted line is on its artwork, from the middle out
const HALF_LINE = 14.6;

const apart = ([a, b], [c, d]) => Math.hypot(a - c, b - d);

/** The end of a line, and the way it was going when it got there. */
const heading = (end, inner) => {
  const len = apart(end, inner) || 1;
  return { at: end, way: [(end[0] - inner[0]) / len, (end[1] - inner[1]) / len] };
};

/** Beside a place rather than on it, where a name is clearest of the routes. */
function beside([x, y], painted, unit, w, h) {
  let best = null;
  for (let k = 0; k < 24; k++)
    for (const far of [0, 34, 50, 66]) {
      const a = (k / 24) * Math.PI * 2;
      const spot = [x + Math.cos(a) * far * unit * 1.25, y + Math.sin(a) * far * unit];
      // a name is wide, so the line has to keep further off sideways
      const gap = Math.min(
        ...painted.map(([p, q]) => Math.hypot((p - spot[0]) / 1.9, q - spot[1] - 6 * unit)),
      );
      const inside = spot[0] > 50 && spot[0] < w - 50 && spot[1] > 130 && spot[1] < h - 150;
      const score = Math.min(gap, 34 * unit) - far * unit * 0.25 - (inside ? 0 : 99);
      if (!best || score > best.score) best = { spot, score };
    }
  return best.spot;
}

/** Where along a river to write its name, and at what slant. */
function along(river, painted, towns, unit, w, h) {
  const line = smooth(river, 10);
  let best = { score: -Infinity };
  for (let i = 4; i < line.length - 4; i += 2) {
    const [x, y] = line[i];
    if (x < 60 || x > w - 60 || y < 40 || y > h - 160) continue;
    if (w > 1024 && x < 420 && y > h - 280) continue; // under the list of routes
    const gap = (list) => Math.min(...list.map(([a, b]) => Math.hypot(a - x, b - y)));
    const centre = Math.hypot(x / w - 0.5, y / h - 0.5);
    const score =
      Math.min(gap(painted), 60 * unit) +
      Math.min(gap(towns.map((town) => town.at)), 90 * unit) -
      centre * 60 * unit;
    if (score > best.score) best = { score, i };
  }
  if (best.i == null) return { label: null };
  const [a, b] = [line[best.i - 4], line[best.i + 4]];
  let tilt = Math.atan2(b[1] - a[1], b[0] - a[0]);
  if (Math.abs(tilt) > Math.PI / 2) tilt -= Math.PI * Math.sign(tilt);
  return { label: line[best.i], tilt };
}

export function layLand(routes, legs, sites, breakpoint, w, h) {
  const at = groundOn(routes, sites, breakpoint, w, h);
  const unit = clamp(w / 1440, 0.62, 1.35);

  // every painted line, as points on the page
  const lines = routes.map((route) => {
    const { scale, tx, ty } = framing(route, breakpoint, w, h);
    return smooth(
      chartPoints(route, legs).map(([x, y]) => [x * scale + tx, y * scale + ty]),
      6,
    );
  });
  const painted = lines.flat().filter((_, i) => i % 2 === 0);
  // the roads that carry on from the routes: to each other, and off the page.
  // Each sets out the way the painted line was already heading
  const [first, second, third] = routes.map((route, i) => ({
    color: route.color,
    start: heading(lines[i][0], lines[i][8]),
    end: heading(lines[i].at(-1), lines[i].at(-9)),
  }));
  /** On a little the way it was heading, unless that's away from `to`. */
  const on = ({ at: [x, y], way }, far, to) =>
    way[0] * (to[0] - x) + way[1] * (to[1] - y) > 0.35 * apart([x, y], to)
      ? [[x + way[0] * far, y + way[1] * far]]
      : [];
  const [hund, khyber, taxila, hasanAbdal, swat] = [
    second.start, second.end, first.start, first.end, third.end,
  ];
  // Route 3 is met wherever it comes nearest
  const junction = lines[2].reduce((a, b) => (apart(b, hund.at) < apart(a, hund.at) ? b : a));
  const short = apart(hund.at, hasanAbdal.at) * 0.35;
  const far = 0.05 * w;
  const north = {
    desktop: [swat.at[0] - 0.035 * w, -60],
    tablet: [swat.at[0] + 0.01 * w, -60],
    mobile: [w + 60, swat.at[1] - 0.05 * h],
  }[breakpoint];
  const west = [-60, khyber.at[1] - 0.02 * h];
  // straight on over the compass where there's room, or else off south, short of it
  const low = w > 1024 && taxila.at[1] > h - 190;
  const east = low
    ? [Math.min(taxila.at[0] + 0.07 * w, w - 172), h + 60]
    : [w + 60, taxila.at[1] - 0.01 * h];
  const bend = low
    ? [[(taxila.at[0] + east[0] * 2) / 3, taxila.at[1] + 0.022 * w]]
    : on(taxila, far, east);
  const roads = [
    [[hund.at, junction], second, third],
    [
      [
        hund.at,
        ...on(hund, short, hasanAbdal.at),
        ...on(hasanAbdal, short, hund.at),
        hasanAbdal.at,
      ],
      second,
      first,
    ],
    [[khyber.at, ...on(khyber, far * 0.7, west), west], second],
    [[taxila.at, ...bend, east], first],
    [[swat.at, ...on(swat, far * 0.8, north), north], third],
  ].map(([line, from, to], i) => ({ line, from: from.color, to: to?.color, seed: i * 7 + 2 }));

  const taken = [...painted, ...roads.flatMap(({ line }) => smooth(line, 14))];
  /** How open a place is: 0 on a route, 1 well away from all of them. */
  const clear = (x, y, size) => {
    const gap = Math.min(...taken.map(([a, b]) => Math.hypot(a - x, b - y)));
    return smoothstep(size * 0.8, size * 1.8, gap);
  };
  const towns = TOWNS.map((town) => ({
    ...town,
    at: beside(at(town.at), taken, unit, w, h),
  }));
  const rivers = RIVERS.map((river, i) => {
    const line = river.line.map(at);
    return { ...river, line, ...along(line, painted, towns, unit, w, h), seed: i * 11 + 3 };
  });
  const dots = routes.flatMap((route) => dotsOn(route, breakpoint, w, h));
  // the roads are as wide as the painted lines, so it's all one network
  const half = framing(routes[0], breakpoint, w, h).scale * HALF_LINE;
  return { rivers, roads, towns, clear, unit, half, painted: lines, dots };
}
