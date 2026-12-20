// Lays the real country under the painted routes. They aren't to scale, so the
// ground is stretched to meet them: rivers and towns land where they belong
// beside the stops.
import { artPoint, framing } from "../road/chart.js";

/** Solves a square set of equations, given as rows with their answers last. */
function solve(rows) {
  const n = rows.length;
  const m = rows.map((row) => [...row]);
  for (let i = 0; i < n; i++) {
    const pivot = m.reduce(
      (best, row, r) => (r >= i && Math.abs(row[i]) > Math.abs(m[best][i]) ? r : best),
      i,
    );
    [m[i], m[pivot]] = [m[pivot], m[i]];
    for (let r = 0; r < n; r++) {
      if (r === i) continue;
      const f = m[r][i] / m[i][i];
      for (let c = i; c <= n; c++) m[r][c] -= f * m[i][c];
    }
  }
  return m.map((row, i) => row[n] / row[i]);
}

/**
 * A thin-plate warp: the smoothest bend of a flat sheet that carries each
 * pin's first point to its second. `slack` lets pins give a little, for the
 * sake of a gentler bend.
 */
export function warp(pins, slack = 0) {
  const bend = ([a, b], [c, d]) => {
    const r = (a - c) ** 2 + (b - d) ** 2;
    return r ? r * Math.log(r) : 0;
  };
  const n = pins.length;
  const froms = pins.map(([from]) => from);
  const solved = [0, 1].map((k) =>
    solve([
      ...pins.map(([p, to], i) => [
        ...froms.map((q, j) => bend(p, q) + (i === j ? slack : 0)),
        1, p[0], p[1], to[k],
      ]),
      [...froms.map(() => 1), 0, 0, 0, 0],
      [...froms.map(([a]) => a), 0, 0, 0, 0],
      [...froms.map(([, b]) => b), 0, 0, 0, 0],
    ]),
  );
  return (p) =>
    solved.map(
      (c) =>
        froms.reduce((sum, q, i) => sum + c[i] * bend(p, q), 0) +
        c[n] + c[n + 1] * p[0] + c[n + 2] * p[1],
    );
}

// the stops the ground is pinned to: enough to hold it, and none of the ones
// drawn out of order with their neighbours
const PINNED = [
  "shapola-stupa", "peshawar-museum", "hund-museum", "takht-i-bahi",
  "ashoka-rock-edicts", "ghaznavi-mosque", "swat-museum",
  "gurudwara-sri-panja-sahib", "taxila-museum",
];

/** Where a route's dots fall on a page of this size. */
export const dotsOn = (route, breakpoint, w, h) => {
  const { scale, tx, ty } = framing(route, breakpoint, w, h);
  return route.sites.map(({ pin }) => {
    const [x, y] = artPoint(pin);
    return [x * scale + tx, y * scale + ty];
  });
};

/** Turns [latitude, longitude] into a place on the home map. */
export function groundOn(routes, sites, breakpoint, w, h) {
  const pins = routes.flatMap((route) => {
    const dots = dotsOn(route, breakpoint, w, h);
    return route.sites.flatMap(({ id }, i) =>
      PINNED.includes(id) ? [[sites[id].coords, dots[i]]] : [],
    );
  });
  return warp(pins, 0.05);
}
