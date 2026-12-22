// How near a point is to a painted line, read from the artwork's alpha: the
// pointer needn't be right on a route to find it, only close.

// rings of samples out from the point, eight to a ring
const RINGS = 4;
const AROUND = 8;

const painted = ({ width, height, data }, x, y) => {
  const [i, j] = [Math.round(x), Math.round(y)];
  if (i < 0 || j < 0 || i >= width || j >= height) return false;
  return data[(j * width + i) * 4 + 3] > 10;
};

/**
 * The distance from (x, y) to the nearest paint within `r` (all in the
 * alpha map's pixels): 0 on it, Infinity if none is that close.
 */
export function reach(alpha, x, y, r) {
  if (painted(alpha, x, y)) return 0;
  for (let ring = 1; ring <= RINGS; ring++) {
    const d = (r * ring) / RINGS;
    for (let k = 0; k < AROUND; k++) {
      // each ring turned half a step on from the last, so they cover the gaps
      const a = ((k + (ring % 2) / 2) / AROUND) * Math.PI * 2;
      if (painted(alpha, x + Math.cos(a) * d, y + Math.sin(a) * d)) return d;
    }
  }
  return Infinity;
}
