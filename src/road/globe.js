// The full map is drawn as if on the curve of the earth: flat in the middle,
// where the painted routes are, and falling away toward the edges of the page.
// Out there the ground drops a little at the sides and what's on it comes out
// thinner and smaller, the way a globe's edge does. Nothing moves sideways, so
// everything still reaches the edge of the page.
import { smoothstep } from "./camera.js";

// how far the sides drop, as a share of half the page's height
const DROP = 0.08;
// how much thinner and smaller things are at the edge
const THIN = 0.38;
// how far a road runs out from under a painted end before it bends
const EASE_IN = 120;

/** The curve over a `view` ({ left, right, top, bottom }, artwork pixels). */
export function globe({ left, right, top, bottom }) {
  const [cx, cy] = [(left + right) / 2, (top + bottom) / 2];
  const [hw, hh] = [(right - left) / 2, (bottom - top) / 2];
  const across = ([x, y]) => [(x - cx) / hw, (y - cy) / hh];

  /** Where a point on the ground is drawn. */
  const place = (p) => {
    const side = smoothstep(0.45, 1.1, Math.abs(across(p)[0]));
    return [p[0], p[1] + DROP * hh * side * side];
  };
  /** How big what's drawn at a point is, against the middle of the map. */
  const size = (p) => {
    const [nx, ny] = across(p);
    return 1 - THIN * smoothstep(0.55, 1.1, Math.hypot(nx, ny));
  };
  /** A road leaving a painted end (one point a pixel), bent as it goes: its
   *  `points`, and its `widths` along the way. */
  const road = (line) => {
    const points = [];
    const widths = [];
    line.forEach((p, i) => {
      const k = smoothstep(0, EASE_IN, i);
      const q = place(p);
      points.push([p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k]);
      widths.push(1 - k * (1 - size(p)));
    });
    return { points, widths };
  };
  return { place, size, road };
}
