// The little drawings scattered over the full map, between its roads: trees,
// grass, flowers and the odd monument. All in artwork pixels, as laid out by
// `spread`, so they stay put on the ground however big the page is.
import { DOT, chartPoints, spread } from "./chart.js";
import { LINE, joinRoutes, trace } from "./links.js";
import { hash } from "./noise.js";

// the ground is laid out in squares this big, each with something on it
const CELL = 130;
// how big the drawings are against the routes, and how flat they lie: seen
// from the same slant as the dots
const SIZE = 1.05;
const FLAT = DOT[1] / DOT[0];
// space kept between a drawing and a road's edge, and between two drawings
const CLEAR = 10;
const APART = 4;

/** Every line on the full map that's road: the routes, and the roads joining
 *  them and running on from them. */
export function allRoads(routes, legs, breakpoint, w, h) {
  const { shape } = spread(breakpoint, w, h);
  const own = routes.map((route) =>
    trace(chartPoints(route, legs).map(([x, y]) => [x + route.place[shape][0], y + route.place[shape][1]])),
  );
  const { links, roads } = joinRoutes(routes, legs, breakpoint, w, h);
  return [...own, ...links.map(({ line }) => line), ...roads.map(({ line }) => line)];
}

/** What a square of ground has on it, about its middle: kinds, with offsets. */
function patch(seed) {
  const r = hash(seed);
  const n = (k) => hash(seed + k * 7.31);
  const around = (k, reach) => [(n(k) - 0.5) * reach, (n(k + 50) - 0.5) * reach * 0.7];
  const some = (kind, count, reach, from = 0) =>
    Array.from({ length: count }, (_, i) => ({ kind, at: around(from + i, reach) }));
  if (r < 0.46) return some("tree", 2 + Math.floor(n(90) * 3), 64);
  if (r < 0.52) return [{ kind: "trees", at: [0, 0] }, ...some("grass", 1, 60, 10)];
  if (r < 0.74) return some("grass", 1 + Math.floor(n(91) * 3), 70);
  if (r < 0.86) return [...some("flower", 1 + Math.floor(n(92) * 2), 50), ...some("grass", 1, 60, 20)];
  if (r < 0.9) return [{ kind: n(93) < 0.5 ? "stupa" : "buddha", at: [0, 0] }];
  return some("grass", 1, 60);
}

/**
 * Where each drawing goes on ground the page shows: `view` from `spread`,
 * kept clear of every line in `roads` and out of every box in `keepOut`.
 * Each is { piece, kind, x, y, w, h }: which of `pieces`, centred at x, y.
 */
export function placeDrawings(pieces, { view, roads, keepOut }) {
  const byKind = {};
  pieces.forEach((piece, i) => (byKind[piece.kind] ??= []).push(i));
  // the roads, a point every few pixels, in squares for finding them quickly
  const near = new Map();
  const square = (x, y) => `${Math.floor(x / CELL)},${Math.floor(y / CELL)}`;
  for (const line of roads)
    for (let i = 0; i < line.length; i += 3) {
      const key = square(...line[i]);
      if (!near.has(key)) near.set(key, []);
      near.get(key).push(line[i]);
    }
  const roadWithin = (x, y, reach) => {
    const [cx, cy] = [Math.floor(x / CELL), Math.floor(y / CELL)];
    for (let i = cx - 1; i <= cx + 1; i++)
      for (let j = cy - 1; j <= cy + 1; j++)
        for (const [px, py] of near.get(`${i},${j}`) ?? [])
          if (Math.hypot(px - x, py - y) < reach) return true;
    return false;
  };

  const placed = [];
  const first = (v) => Math.floor(v / CELL);
  for (let cy = first(view.top) - 1; cy <= first(view.bottom); cy++)
    for (let cx = first(view.left) - 1; cx <= first(view.right); cx++) {
      const seed = cx * 91.7 + cy * 13.3;
      const middle = [(cx + 0.2 + hash(seed + 3) * 0.6) * CELL, (cy + 0.2 + hash(seed + 4) * 0.6) * CELL];
      patch(seed).forEach(({ kind, at }, k) => {
        const choices = byKind[kind];
        if (!choices) return;
        const index = choices[Math.floor(hash(seed + k * 3.7 + 9) * choices.length)];
        const piece = pieces[index];
        const w = piece.w * SIZE;
        const h = piece.h * SIZE * FLAT;
        const [x, y] = [middle[0] + at[0], middle[1] + at[1]];
        if (x + w / 2 < view.left || x - w / 2 > view.right) return;
        if (y + h / 2 < view.top || y - h / 2 > view.bottom) return;
        if (roadWithin(x, y, LINE / 2 + Math.max(w, h) / 2 + CLEAR)) return;
        const covered = (r) => x + w / 2 > r.x0 && x - w / 2 < r.x1 && y + h / 2 > r.y0 && y - h / 2 < r.y1;
        if (keepOut.some(covered)) return;
        const crowded = placed.some(
          (o) => Math.abs(o.x - x) < (o.w + w) / 2 + APART && Math.abs(o.y - y) < (o.h + h) / 2 + APART,
        );
        if (crowded) return;
        placed.push({ piece: index, kind, x, y, w, h });
      });
    }
  return placed;
}
