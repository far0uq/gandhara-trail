// Shapes and pen lines broken into triangles, for drawing on the graphics
// card. Points are flat lists: x0, y0, x1, y1, ...

const colours = new Map();

/** "rgba(206,168,72,.42)", "rgb(57, 23, 1)" or "#fffdf3" -> [r, g, b, a]. */
export function parseColor(text) {
  let c = colours.get(text);
  if (c) return c;
  const s = String(text).trim();
  if (s[0] === "#") {
    const hex = s.length === 4 ? [...s.slice(1)].map((d) => d + d).join("") : s.slice(1, 7);
    c = [0, 2, 4].map((i) => parseInt(hex.slice(i, i + 2), 16));
    c.push(1);
  } else {
    const parts = s.slice(s.indexOf("(") + 1, s.lastIndexOf(")")).split(/[\s,/]+/).filter(Boolean);
    c = parts.slice(0, 3).map(Number);
    c.push(parts.length > 3 ? Number(parts[3]) : 1);
  }
  if (colours.size > 4000) colours.clear();
  colours.set(text, c);
  return c;
}

/** Adds the points of a quadratic curve after its start, enough to look round. */
export function flattenQuad(out, x0, y0, cx, cy, x1, y1) {
  const len = dist(cx - x0, cy - y0) + dist(x1 - cx, y1 - cy);
  const n = Math.max(1, Math.min(16, Math.ceil(Math.sqrt(len / 2))));
  for (let i = 1; i <= n; i++) {
    const t = i / n;
    const u = 1 - t;
    out.push(u * u * x0 + 2 * u * t * cx + t * t * x1, u * u * y0 + 2 * u * t * cy + t * t * y1);
  }
}

// Math.hypot is slow in Firefox, and this runs for every point of every line
const dist = (x, y) => Math.sqrt(x * x + y * y);

// working space kept between lines, so drawing a frame makes no garbage
const spaces = {};
const scratch = (name, size) => {
  if (!spaces[name] || spaces[name].length < size) spaces[name] = new Float64Array(Math.max(size, 1024) * 2);
  return spaces[name];
};

/** The same points without repeats, and without a last one that closes the loop. */
function clean(pts, closed) {
  const out = [];
  for (let i = 0; i < pts.length; i += 2) {
    const n = out.length;
    if (n && Math.abs(out[n - 2] - pts[i]) < 1e-6 && Math.abs(out[n - 1] - pts[i + 1]) < 1e-6) continue;
    out.push(pts[i], pts[i + 1]);
  }
  if (closed && out.length > 4) {
    const n = out.length;
    if (Math.abs(out[0] - out[n - 2]) < 1e-6 && Math.abs(out[1] - out[n - 1]) < 1e-6) out.length -= 2;
  }
  return out;
}

/**
 * Where triangles go: a flat list of corner x, y that grows as needed, kept
 * from frame to frame so drawing makes no garbage.
 */
export class Sink {
  constructor(size = 1 << 16) {
    this.a = new Float32Array(size);
    this.n = 0;
  }

  room(more) {
    if (this.n + more <= this.a.length) return;
    let size = this.a.length;
    while (this.n + more > size) size *= 2;
    const a = new Float32Array(size);
    a.set(this.a.subarray(0, this.n));
    this.a = a;
  }

  tri(x0, y0, x1, y1, x2, y2) {
    this.room(6);
    const { a } = this;
    let { n } = this;
    a[n++] = x0;
    a[n++] = y0;
    a[n++] = x1;
    a[n++] = y1;
    a[n++] = x2;
    a[n++] = y2;
    this.n = n;
  }
}

const toList = (fill) => {
  const sink = new Sink(64);
  fill(sink);
  return Array.from(sink.a.subarray(0, sink.n));
};

const cross = (ax, ay, bx, by, cx, cy) => (bx - ax) * (cy - ay) - (by - ay) * (cx - ax);

/** A filled outline as triangles, by cutting off ears; any shape, either way round. */
export const triangulate = (input) => toList((sink) => fillInto(sink, input));

/** triangulate, into a sink. */
export function fillInto(out, input) {
  const pts = clean(input, true);
  const n = pts.length / 2;
  if (n < 3) return;
  // most of what's filled has no dents: a fan does
  if (convex(pts)) {
    for (let k = 1; k < n - 1; k++)
      out.tri(pts[0], pts[1], pts[k * 2], pts[k * 2 + 1], pts[k * 2 + 2], pts[k * 2 + 3]);
    return;
  }
  // a skyline over a flat foot (the hills): a strip down from each step
  if (curtain(out, pts)) return;
  // and the bumpy round ones (a tree's crown) can all be seen from their
  // middle: a fan from there
  let cx = 0;
  let cy = 0;
  for (let i = 0; i < n; i++) {
    cx += pts[i * 2];
    cy += pts[i * 2 + 1];
  }
  cx /= n;
  cy /= n;
  if (seenFrom(pts, cx, cy)) {
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      out.tri(cx, cy, pts[i * 2], pts[i * 2 + 1], pts[j * 2], pts[j * 2 + 1]);
    }
    return;
  }
  let area = 0;
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    area += pts[i * 2] * pts[j * 2 + 1] - pts[j * 2] * pts[i * 2 + 1];
  }
  const sign = area >= 0 ? 1 : -1;
  const idx = Array.from({ length: n }, (_, i) => i);
  const X = (i) => pts[i * 2];
  const Y = (i) => pts[i * 2 + 1];
  let guard = n * n + 10;
  let i = 0;
  while (idx.length > 3 && guard-- > 0) {
    const m = idx.length;
    const a = idx[(i + m - 1) % m];
    const b = idx[i % m];
    const c = idx[(i + 1) % m];
    let ear = cross(X(a), Y(a), X(b), Y(b), X(c), Y(c)) * sign > 0;
    for (let k = 0; ear && k < m; k++) {
      const p = idx[k];
      if (p === a || p === b || p === c) continue;
      if (
        cross(X(a), Y(a), X(b), Y(b), X(p), Y(p)) * sign >= 0 &&
        cross(X(b), Y(b), X(c), Y(c), X(p), Y(p)) * sign >= 0 &&
        cross(X(c), Y(c), X(a), Y(a), X(p), Y(p)) * sign >= 0
      )
        ear = false;
    }
    if (ear) {
      out.tri(X(a), Y(a), X(b), Y(b), X(c), Y(c));
      idx.splice(i % m, 1);
      i = Math.max(0, (i % m) - 1);
    } else i++;
    // a shape that crosses itself has no clean ears left: fan what remains
    if (i > idx.length * 2) break;
  }
  for (let k = 1; k < idx.length - 1; k++)
    out.tri(X(idx[0]), Y(idx[0]), X(idx[k]), Y(idx[k]), X(idx[k + 1]), Y(idx[k + 1]));
}

/**
 * Fills a skyline over a flat foot: points running one way across, then the
 * foot's two corners, below them all. Returns whether it was one.
 */
function curtain(out, pts) {
  const n = pts.length / 2;
  if (n < 5) return false;
  const foot = pts[n * 2 - 1];
  if (Math.abs(pts[n * 2 - 3] - foot) > 1e-6) return false;
  const tops = n - 2;
  const way = Math.sign(pts[2] - pts[0]);
  if (!way || Math.sign(pts[n * 2 - 4] - pts[n * 2 - 2]) !== way) return false;
  for (let i = 0; i < tops; i++) {
    if (pts[i * 2 + 1] > foot) return false;
    if (i && Math.sign(pts[i * 2] - pts[i * 2 - 2]) !== way) return false;
  }
  // the foot reaches past both ends of the skyline
  const [first, last] = [pts[0], pts[(tops - 1) * 2]];
  const [footA, footB] = [pts[n * 2 - 4], pts[n * 2 - 2]];
  if ((footA - last) * way < 0 || (first - footB) * way < 0) return false;
  for (let i = 0; i < tops - 1; i++) {
    const [x0, y0, x1, y1] = [pts[i * 2], pts[i * 2 + 1], pts[i * 2 + 2], pts[i * 2 + 3]];
    out.tri(x0, y0, x1, y1, x1, foot);
    out.tri(x0, y0, x1, foot, x0, foot);
  }
  out.tri(last, pts[(tops - 1) * 2 + 1], footA, foot, last, foot);
  out.tri(first, pts[1], first, foot, footB, foot);
  return true;
}

/** Whether every edge of the outline faces the same way round from (cx, cy). */
function seenFrom(pts, cx, cy) {
  const n = pts.length / 2;
  let sign = 0;
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    const z = cross(cx, cy, pts[i * 2], pts[i * 2 + 1], pts[j * 2], pts[j * 2 + 1]);
    if (Math.abs(z) < 1e-9) return false;
    if (!sign) sign = Math.sign(z);
    else if (Math.sign(z) !== sign) return false;
  }
  return true;
}

/** Whether every turn of the outline goes the same way. */
function convex(pts) {
  const n = pts.length / 2;
  let sign = 0;
  for (let i = 0; i < n; i++) {
    const a = i * 2;
    const b = ((i + 1) % n) * 2;
    const c = ((i + 2) % n) * 2;
    const z = cross(pts[a], pts[a + 1], pts[b], pts[b + 1], pts[c], pts[c + 1]);
    if (Math.abs(z) < 1e-9) continue;
    if (!sign) sign = Math.sign(z);
    else if (Math.sign(z) !== sign) return false;
  }
  return true;
}

const MITER_LIMIT = 3;

/** A pen line `width` wide through the points, with round ends, as triangles. */
export const strokeTriangles = (input, width, closed) =>
  toList((sink) => strokeInto(sink, input, width, closed));

/** strokeTriangles, into a sink. */
export function strokeInto(out, input, width, closed) {
  const pts = clean(input, closed);
  const n = pts.length / 2;
  const hw = width / 2;
  if (n < 2) {
    if (n === 1) disc(out, pts[0], pts[1], hw);
    return;
  }
  // the unit direction of each piece
  const segs = closed ? n : n - 1;
  const dir = scratch("dir", segs * 2);
  for (let i = 0; i < segs; i++) {
    const j = (i + 1) % n;
    const dx = pts[j * 2] - pts[i * 2];
    const dy = pts[j * 2 + 1] - pts[i * 2 + 1];
    const l = dist(dx, dy) || 1;
    dir[i * 2] = dx / l;
    dir[i * 2 + 1] = dy / l;
  }
  // each point pushed out either side, along the mitre of its two pieces
  const side = scratch("side", n * 4);
  for (let i = 0; i < n; i++) {
    const prev = closed ? (i + segs - 1) % segs : Math.max(0, i - 1);
    const next = closed ? i % segs : Math.min(segs - 1, i);
    let nx = -(dir[prev * 2 + 1] + dir[next * 2 + 1]);
    let ny = dir[prev * 2] + dir[next * 2];
    let l = dist(nx, ny);
    if (l < 1e-6) {
      nx = -dir[next * 2 + 1];
      ny = dir[next * 2];
      l = 1;
    }
    nx /= l;
    ny /= l;
    const along = nx * -dir[next * 2 + 1] + ny * dir[next * 2];
    const reach = Math.min(hw / Math.max(along, 1e-6), hw * MITER_LIMIT);
    const x = pts[i * 2];
    const y = pts[i * 2 + 1];
    side[i * 4] = x + nx * reach;
    side[i * 4 + 1] = y + ny * reach;
    side[i * 4 + 2] = x - nx * reach;
    side[i * 4 + 3] = y - ny * reach;
  }
  for (let i = 0; i < segs; i++) {
    const a = i * 4;
    const b = ((i + 1) % n) * 4;
    out.tri(side[a], side[a + 1], side[a + 2], side[a + 3], side[b], side[b + 1]);
    out.tri(side[a + 2], side[a + 3], side[b + 2], side[b + 3], side[b], side[b + 1]);
  }
  if (!closed) {
    cap(out, pts[0], pts[1], -dir[0], -dir[1], hw);
    const e = (n - 1) * 2;
    cap(out, pts[e], pts[e + 1], dir[(segs - 1) * 2], dir[(segs - 1) * 2 + 1], hw);
  }
}

/** A half disc on the end of a line, facing (dx, dy): as many slices as its
 *  size needs to look round, a line a pixel or two wide only a couple. */
function cap(out, x, y, dx, dy, r) {
  const steps = Math.max(2, Math.min(8, Math.ceil(r * 1.6)));
  const a0 = Math.atan2(dy, dx) - Math.PI / 2;
  let px = x + Math.cos(a0) * r;
  let py = y + Math.sin(a0) * r;
  for (let k = 1; k <= steps; k++) {
    const a = a0 + (Math.PI * k) / steps;
    const qx = x + Math.cos(a) * r;
    const qy = y + Math.sin(a) * r;
    out.tri(x, y, px, py, qx, qy);
    px = qx;
    py = qy;
  }
}

function disc(out, x, y, r) {
  cap(out, x, y, 1, 0, r);
  cap(out, x, y, -1, 0, r);
}

/**
 * A band: one edge out and the other back, as the road's washes are drawn.
 * Laid as a strip, a pair of points across at a time, which a general cut
 * into ears takes far longer to find.
 */
export const bandTriangles = (input) => toList((sink) => bandInto(sink, input));

/** bandTriangles, into a sink. */
export function bandInto(out, pts) {
  const n = pts.length / 2;
  if (n < 4 || n % 2) return fillInto(out, pts);
  for (let i = 0; i < n / 2 - 1; i++) {
    const a = i * 2;
    const b = (i + 1) * 2;
    const c = (n - 2 - i) * 2;
    const d = (n - 1 - i) * 2;
    out.tri(pts[a], pts[a + 1], pts[b], pts[b + 1], pts[d], pts[d + 1]);
    out.tri(pts[b], pts[b + 1], pts[c], pts[c + 1], pts[d], pts[d + 1]);
  }
}
