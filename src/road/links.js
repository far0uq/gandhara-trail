// The roads on the full map that aren't part of the painted artwork: the
// strands that join the three routes, and the grey roads that carry on from
// their open ends. Everything is in artwork pixels, as laid out by `spread`.
import { chartPoints, spread } from "./chart.js";
import { hash } from "./noise.js";

/** How wide the painted line is. */
export const LINE = 29.5;

// how far its edge strays, from pixel to pixel
const ROUGH = 1.45;
// the painted lines run on this far past their last dot, in a round end
const PAST = 24;

const GREY = "128,120,108";
const GREY_SHOWS = 0.42;
// how far a route's colour runs on into a grey road, and how much of a short one
const RUN_OUT = 150;
const RUN_SHARE = 0.5;

const apart = ([a, b], [c, d]) => Math.hypot(a - c, b - d);
const on = ([x, y], [dx, dy], far) => [x + dx * far, y + dy * far];

/** Points one pixel apart along a line. */
export function trace(line) {
  const out = [line[0]];
  let carried = 0;
  for (let i = 1; i < line.length; i++) {
    const [a, b] = [line[i - 1], line[i]];
    const len = apart(a, b);
    let d = 1 - carried;
    for (; d <= len; d++) out.push([a[0] + ((b[0] - a[0]) * d) / len, a[1] + ((b[1] - a[1]) * d) / len]);
    carried = len - (d - 1);
  }
  return out;
}

function curve(a, b, c, d) {
  const points = Array.from({ length: 81 }, (_, i) => {
    const t = i / 80;
    const u = 1 - t;
    return a.map((v, k) => u * u * u * v + 3 * u * u * t * b[k] + 3 * u * t * t * c[k] + t * t * t * d[k]);
  });
  return [...trace(points), d];
}

/** An end of a traced line, and the way it was going when it got there. */
function ending(line, atStart) {
  const points = atStart ? line : line.toReversed();
  const [at, back] = [points[0], points[14]];
  const len = apart(at, back);
  return { at, way: [(at[0] - back[0]) / len, (at[1] - back[1]) / len] };
}

/**
 * `links` are the strands, one from each route in turn, to where they all
 * meet. `roads` run from the routes' open ends to off the page, `seen` being
 * how much of each is on it, and `run` how much of that has the route's colour.
 */
export function joinRoutes(routes, legs, breakpoint, w, h) {
  const { shape, hub, side, left, right, top } = spread(breakpoint, w, h);
  const lines = routes.map((route) =>
    trace(chartPoints(route, legs).map((p) => on(p, route.place[shape], 1))),
  );
  const [taxila, hund, takht] = lines.map((line) => ending(line, true));
  const [hasanAbdal, shapola, amluk] = lines.map((line) => ending(line, false));
  // Route 3 is joined wherever it comes nearest
  const junction = lines[2].reduce((a, b) => (apart(b, hub) < apart(a, hub) ? b : a));

  const reach = ({ at }) => apart(at, hub) * 0.45;
  const links = [
    curve(hasanAbdal.at, on(hasanAbdal.at, hasanAbdal.way, reach(hasanAbdal)), on(hub, side, 1), hub),
    curve(hund.at, on(hund.at, hund.way, reach(hund)), on(hub, side, shape === "wide" ? -0.6 : -0.1), hub),
    [...trace([junction, hub]), hub],
  ];

  const off = 40;
  const leave = ({ at, way }, to, bend, level) =>
    curve(at, on(at, way, bend), on(to, level, 1), to);
  const roads = [
    [0, leave(taxila, [right + off, taxila.at[1] - 24], 45, [-40, 0])],
    [1, leave(shapola, [left - off, shapola.at[1] + 4], 45, [40, 0])],
    [2, leave(takht, [left - off, takht.at[1] - 50], shape === "wide" ? 130 : 90, [150, 30])],
    [
      2,
      shape === "wide"
        ? leave(amluk, [amluk.at[0] - 40, top - off], 70, [0, 70])
        : leave(amluk, [right + off, amluk.at[1] - 130], 75, [-60, 0]),
    ],
  ];

  return {
    links: links.map((line, i) => ({ line, color: routes[i].color, to: routes[1].color, seed: i + 1 })),
    roads: roads.map(([i, line], k) => {
      const seen = line.filter(([x, y]) => x > left && x < right && y > top).length;
      const run = Math.round(Math.min(RUN_OUT, Math.max(PAST * 2, seen * RUN_SHARE)));
      return { line, run, seen, color: routes[i].color, seed: k + 5 };
    }),
  };
}

/**
 * The outline of a stretch of road, as ragged as the artwork's own: there,
 * every pixel along the edge strays a little.
 */
function outline(line, count, seed) {
  const points = line.slice(0, count);
  const sides = [[], []];
  points.forEach((p, i) => {
    const a = points[Math.max(0, i - 4)];
    const b = points[Math.min(points.length - 1, i + 4)];
    const len = apart(a, b) || 1;
    const across = [(a[1] - b[1]) / len, (b[0] - a[0]) / len];
    [1, -1].forEach((dir, k) =>
      sides[k].push(on(p, across, dir * (LINE / 2 + (hash(i * 2 + k + seed * 977) - 0.5) * ROUGH))),
    );
  });
  // a round end, as the painted ones have
  const tip = points.at(-1);
  const from = Math.atan2(sides[0].at(-1)[1] - tip[1], sides[0].at(-1)[0] - tip[0]);
  const cap = Array.from({ length: 45 }, (_, i) => {
    const a = from - ((i + 1) / 46) * Math.PI;
    return on(tip, [Math.cos(a), Math.sin(a)], LINE / 2 + (hash(i + seed * 31) - 0.5) * ROUGH);
  });
  return [...sides[0], ...cap, ...sides[1].reverse()];
}

function fill(ctx, shape, style) {
  ctx.beginPath();
  shape.forEach(([x, y]) => ctx.lineTo(x, y));
  ctx.closePath();
  ctx.fillStyle = style;
  ctx.fill();
}

/** Dashes like the artwork's: a darker shade of whatever they're on. */
function dashes(ctx, line, count, from, style = "rgba(0,0,0,0.3)") {
  if (count <= from + 2) return;
  ctx.beginPath();
  line.slice(from, count).forEach(([x, y]) => ctx.lineTo(x, y));
  ctx.setLineDash([20, 19]);
  ctx.lineWidth = 5;
  ctx.strokeStyle = style;
  ctx.stroke();
  ctx.setLineDash([]);
}

const faint = (hex, alpha) => `${hex}${Math.round(alpha * 255).toString(16).padStart(2, "0")}`;

/** Draws as much of it all as has grown so far, each from 0 to 1. */
export function drawJoins(ctx, { links, roads }, grownLinks, grownRoads) {
  if (grownRoads > 0)
    for (const { line, run, seen, color, seed } of roads) {
      // it's fainter the further it goes, and gone by the edge of the page
      const fading = (tint, alpha) => {
        const fade = ctx.createLinearGradient(...line[0], ...line[seen - 1]);
        fade.addColorStop(Math.min(0.5, PAST / seen), `rgba(${tint},${alpha})`);
        fade.addColorStop(1, `rgba(${tint},0)`);
        return fade;
      };
      const count = Math.max(2, Math.round(line.length * grownRoads));
      const shape = outline(line, count, seed);
      fill(ctx, shape, fading(GREY, GREY_SHOWS));
      // the paint thins out along the road until only the grey is left
      const end = line[Math.min(line.length - 1, run)];
      const paint = ctx.createLinearGradient(...line[0], ...end);
      const solid = PAST / run;
      for (const [t, alpha] of [[0, 1], [0.25, 0.84], [0.5, 0.5], [0.75, 0.16], [1, 0]])
        paint.addColorStop(solid + (1 - solid) * t, faint(color, alpha));
      fill(ctx, outline(line, Math.min(count, run), seed), paint);
      dashes(ctx, line, count, PAST, fading("0,0,0", 0.3));
    }
  if (grownLinks > 0) {
    const parts = links.map((link) => ({
      ...link,
      count: Math.max(2, Math.round(link.line.length * grownLinks)),
    }));
    for (const { line, color, to, seed, count } of parts) {
      const paint = ctx.createLinearGradient(...line[0], ...line.at(-1));
      // each is all one colour by the time it meets the others
      paint.addColorStop(Math.min(0.45, PAST / line.length), color);
      paint.addColorStop(Math.max(0.55, 1 - LINE / 2 / line.length), to);
      fill(ctx, outline(line, count, seed), paint);
    }
    for (const { line, count } of parts) dashes(ctx, line, Math.min(count, line.length - 14), PAST);
  }
}
