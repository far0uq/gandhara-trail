// The map seen on a curved screen, like an old television's: the middle
// comes a touch closer, the map crowds toward the sides, every side bows
// out, and the corners curve away to bare paper. Points are in the
// screen's own terms, -1 to 1 across and down, 0 in the middle.

/** How strong each part of the curve is at full bend. */
export const BEND = {
  // the sides bow: across, more the further up or down
  across: 0.08,
  // and down, more the further to either side
  down: 0.14,
  // the map crowding toward the edge
  crowd: 0.06,
};

/**
 * Which point of the flat map shows at a point of the screen. `k` is how
 * far bent, 0 flat to 1 full. Outside -1 to 1 it lies past the map's edge.
 */
export function bendSource([x, y], k = 1) {
  const a = BEND.across * k;
  const b = BEND.down * k;
  const e = BEND.crowd * k;
  return [
    (x * (1 + e * x * x + a * y * y)) / (1 + e),
    (y * (1 + e * y * y + b * x * x)) / (1 + e),
  ];
}

/** Where a point of the flat map shows on the screen: bendSource undone. */
export function bendPlace([sx, sy], k = 1) {
  const a = BEND.across * k;
  const b = BEND.down * k;
  const e = BEND.crowd * k;
  let [x, y] = [sx, sy];
  // Newton's method from the flat spot; the curve is gentle, so a few do
  for (let i = 0; i < 12; i++) {
    const [fx, fy] = bendSource([x, y], k);
    const [rx, ry] = [fx - sx, fy - sy];
    if (Math.abs(rx) + Math.abs(ry) < 1e-12) break;
    const xx = (1 + 3 * e * x * x + a * y * y) / (1 + e);
    const xy = (2 * a * x * y) / (1 + e);
    const yx = (2 * b * x * y) / (1 + e);
    const yy = (1 + 3 * e * y * y + b * x * x) / (1 + e);
    const det = xx * yy - xy * yx;
    x -= (rx * yy - ry * xy) / det;
    y -= (ry * xx - rx * yx) / det;
  }
  return [x, y];
}
