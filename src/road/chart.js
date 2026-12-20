// Where everything sits on the painted map, at full size and in the corner.
import { clampPos } from "./travel.js";
import { LOOK } from "./path.js";

// the route artwork's own pixel size, which pins and traces are fractions of
export const ART_W = 977;
export const ART_H = 648;

const OFFSET_KEY = {
  desktop: "offset",
  tablet: "offsetTablet",
  mobile: "offsetMobile",
};

export const artPoint = ([u, v]) => [u * ART_W, v * ART_H];

/** Where a route's artwork lands on a map of this size, as a scale and slide.
 *  The page itself places it with the same CSS transform, about the centre. */
export function framing(route, breakpoint, w, h) {
  const [, dx, dy, zoom] = route[OFFSET_KEY[breakpoint]]
    .match(/translate\((-?[\d.]+)%,\s*(-?[\d.]+)%\)\s*scale\(([\d.]+)\)/)
    .map(Number);
  return {
    scale: (w / ART_W) * zoom,
    tx: (w / 2) * (1 - zoom) + (dx / 100) * w,
    ty: (h / 2) * (1 - zoom) + (dy / 100) * h,
  };
}

/** A route's whole line, in artwork pixels. */
export const chartPoints = (route, legs) =>
  route.sites.slice(0, -1).flatMap((site, i) => {
    const next = route.sites[i + 1];
    return (legs[`${site.id}--${next.id}`] ?? [site.pin, next.pin]).map(artPoint);
  });

/** The scale and slide that centre a line in a box. */
export function fitChart(points, w, h, pad) {
  const xs = points.map(([x]) => x);
  const ys = points.map(([, y]) => y);
  const [x0, x1] = [Math.min(...xs), Math.max(...xs)];
  const [y0, y1] = [Math.min(...ys), Math.max(...ys)];
  const scale = Math.min(
    (w - pad * 2) / (x1 - x0 || 1),
    (h - pad * 2) / (y1 - y0 || 1),
  );
  return {
    scale,
    tx: w / 2 - ((x0 + x1) / 2) * scale,
    ty: h / 2 - ((y0 + y1) / 2) * scale,
  };
}

// a click this near a stop's dot, in px, means the stop
const DOT_REACH = 9;

/**
 * Where on the road a click on a fitted chart leads. `near` is the
 * traveller's own place on the road, which settles it where the line runs
 * back over itself.
 */
export function pickOnChart(road, { scale, tx, ty }, [x, y], near) {
  const onChart = ([u, v]) => [u * ART_W * scale + tx, v * ART_H * scale + ty];
  const gap = (s) => {
    const [a, b] = onChart(road.chartAt(s));
    return Math.hypot(a - x, b - y);
  };
  const stop = road.stops.reduce((a, b) => (gap(b.s) < gap(a.s) ? b : a));
  if (gap(stop.s) < DOT_REACH) return stop.s - LOOK;
  const point = [(x - tx) / scale / ART_W, (y - ty) / scale / ART_H];
  let pos = road.nearest(point, near) - LOOK;
  // walk on out of a hairpin rather than stop partway round it
  while (pos < road.max && Math.abs(road.gaze(pos + 5) - road.gaze(pos - 5)) > 0.4) pos += 1;
  return clampPos(road, pos);
}
