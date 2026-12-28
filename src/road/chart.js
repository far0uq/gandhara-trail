// Where everything sits on the painted map, at full size and in the corner.
import { clampPos } from "./travel.js";
import { LOOK } from "./path.js";

// the route artwork's own pixel size, which pins and traces are fractions of
export const ART_W = 977;
export const ART_H = 648;

// the three routes are laid out together: by which of their `place`s, around
// what point in artwork pixels, how big, and how far down the page. On tall
// screens the road from Route 2 to Route 1 turns back on itself at `corner`
const WIDE = {
  shape: "wide", middle: [865, 226], zoom: 0.54, down: 0.44,
};
const TALL = {
  shape: "tall", middle: [710, 270], zoom: 0.765, down: 0.47,
  corner: [874, 356],
};
const LAYOUT = { desktop: WIDE, tablet: TALL };

// a phone's are fitted, as big as they'll go, into the room between its
// header and the legend and ticket button: `size` is how much artwork that
// is, about `middle`, and `clear` the page's room kept above and below.
// Upright they stack, each across the page, the roads joining them down
// the right; on its side they sit in a row as on a laptop
const PHONE = {
  shape: "phone", middle: [552, 276], size: [770, 660], clear: [85, 187],
  corner: [900, 410], meet: [790, 60],
  through: { way: [-0.5, 0.87], toOne: 100, toTwo: 60 },
};
const PHONE_SIDE = { ...WIDE, size: [1400, 440], clear: [64, 74] };

/** The layout on a page of this size: its scale, and which part of it the page
 *  shows, in artwork pixels. Spacing grows with the routes, so they join up the
 *  same on any screen. */
export function spread(breakpoint, w, h) {
  if (breakpoint === "mobile") {
    const layout = w > h ? PHONE_SIDE : PHONE;
    const { middle, size, clear } = layout;
    const room = h - clear[0] - clear[1];
    const scale = Math.min((w - 24) / size[0], room / size[1]);
    const left = middle[0] - w / 2 / scale;
    const top = middle[1] - (clear[0] + room / 2) / scale;
    return { ...layout, scale, left, top, right: left + w / scale, bottom: top + h / scale };
  }
  const layout = LAYOUT[breakpoint];
  const { middle, zoom, down } = layout;
  // a wide, low window would otherwise run them into the list of sites
  const scale = (Math.min(w, h * 2) / ART_W) * zoom;
  const left = middle[0] - w / 2 / scale;
  const top = middle[1] - (h * down) / scale;
  return { ...layout, scale, left, top, right: left + w / scale, bottom: top + h / scale };
}

export const artPoint = ([u, v]) => [u * ART_W, v * ART_H];

/**
 * The scale and slide that carry a route's artwork onto `frame` (from
 * `framing`). The artwork is laid out at least as tall as the page, keeping
 * its shape, so on a tall screen it starts out wider than the page.
 */
export function artTransform({ scale, tx, ty }, w, h) {
  const laidOut = Math.max(w, (h * ART_W) / ART_H);
  return { scale: (scale * ART_W) / laidOut, tx, ty };
}

/** Where a route's artwork lands on a map of this size, as a scale and slide. */
export function framing(route, breakpoint, w, h) {
  const { shape, scale, left, top } = spread(breakpoint, w, h);
  const [x, y] = route.place[shape];
  return { scale, tx: (x - left) * scale, ty: (y - top) * scale };
}

/** How big the painted dots are, in artwork pixels: level ovals, as if on the ground. */
export const DOT = [21.5, 12];

/** Where each of a route's dots is on the full map, and its size, in page pixels. */
export function dotsOnPage(route, breakpoint, w, h) {
  const { scale, tx, ty } = framing(route, breakpoint, w, h);
  return route.sites.map(({ id, pin }) => {
    const [x, y] = artPoint(pin);
    return { id, x: x * scale + tx, y: y * scale + ty, w: DOT[0] * scale, h: DOT[1] * scale };
  });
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
