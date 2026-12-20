// The short stretches of road that join the three painted routes into one.
import { chartPoints, framing } from "./chart.js";

/** How wide the painted line is, in artwork pixels. */
export const LINE = 29;

const apart = ([a, b], [c, d]) => Math.hypot(a - c, b - d);

/** The place on a line nearest a point. */
function nearestOn(line, p) {
  let best = line[0];
  for (let i = 1; i < line.length; i++) {
    const [a, b] = [line[i - 1], line[i]];
    const [dx, dy] = [b[0] - a[0], b[1] - a[1]];
    const t = ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (dx * dx + dy * dy || 1);
    const k = Math.max(0, Math.min(1, t));
    const spot = [a[0] + dx * k, a[1] + dy * k];
    if (apart(spot, p) < apart(best, p)) best = spot;
  }
  return best;
}

/**
 * Route 2's Hund end leads on to Route 1, and up to wherever Route 3 comes
 * nearest. Each link is a curve of four `points` on the page, from one
 * route's line to another's.
 */
export function linkRoutes(routes, legs, breakpoint, w, h) {
  const [first, second, third] = routes.map((route) => {
    const { scale, tx, ty } = framing(route, breakpoint, w, h);
    return chartPoints(route, legs).map(([x, y]) => [x * scale + tx, y * scale + ty]);
  });
  const hund = second[0];
  const hasanAbdal = first.at(-1);
  const junction = nearestOn(third, hund);

  // sets out the way each painted line was heading when it stopped
  const lead = (line, end, inner) => {
    const reach = apart(hund, hasanAbdal) * 0.55;
    const len = apart(line.at(end), line.at(inner)) || 1;
    return line.at(end).map((v, k) => v + ((v - line.at(inner)[k]) / len) * reach);
  };
  const between = (a, b, t) => a.map((v, k) => v + (b[k] - v) * t);
  return [
    {
      from: routes[1].color,
      to: routes[0].color,
      points: [hund, lead(second, 0, 2), lead(first, -1, -3), hasanAbdal],
    },
    {
      from: routes[1].color,
      to: routes[2].color,
      points: [hund, between(hund, junction, 1 / 3), between(hund, junction, 2 / 3), junction],
    },
  ];
}
