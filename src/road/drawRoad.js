// Draws one frame of the road as the traveller sees it, far things first.
import { STOP_W, clamp, project, smoothstep, toView } from "./camera.js";
import { blurCopies, inFocus } from "./focus.js";
import { hash, noise } from "./noise.js";
import { PAPER, makePen, rgb } from "./pen.js";
import { brushIn } from "./siteArt.js";

const HALF_ROAD = 1.75;
const SEE_ROAD = 175;
const SEE_THINGS = 190;
const SEE_GRASS = 95;
// how far along the road a stop, milestone or river first shows
const SEE_ALONG = 190;
// the lettering on the road, as in the page's --letter and --title (index.css):
// each face, and how much smaller it's set to stand in for the handwriting
// (Reenie Beanie, at scale 1) it replaced
const LETTER = { face: '"Poppins", sans-serif', scale: 0.75 };
const TITLE = { face: '"Panchang", sans-serif', scale: 0.56 };
const font = ({ face, scale }, size) => `${size * scale}px ${face}`;

// ---------- hills ----------

// height, ruggedness, ink and wash of each ridge, far to near
const RIDGES = [
  [0.2, 4.2, 0.28, 0.1],
  [0.125, 6.5, 0.42, 0.16],
  [0.06, 10, 0.6, 0.2],
];

/** Ridges are drawn by compass angle, so they slide as the road bends. */
function drawHills(pen, cam, w, h, seed) {
  const { ctx } = pen;
  const angle0 = 20 + seed * 7 - cam.yaw;
  RIDGES.forEach(([height, rough, alpha, wash], layer) => {
    const top = (a) =>
      cam.horizon -
      h *
        height *
        (0.62 +
          0.38 * noise(a * rough, layer) +
          0.13 * noise(a * rough * 3.3, layer + 4) +
          0.04 * noise(a * rough * 11, layer + 8));

    const line = [];
    for (let x = -9; x <= w + 9; x += 9)
      line.push([x, top(Math.atan((x - cam.cx) / cam.focal) + angle0)]);
    const shape = [...line, [w + 20, cam.horizon + 2], [-20, cam.horizon + 2]];
    pen.fill(shape, PAPER);
    const fade = ctx.createLinearGradient(0, cam.horizon - h * height, 0, cam.horizon);
    fade.addColorStop(0, `rgba(176,128,70,${wash * 1.6})`);
    fade.addColorStop(1, "rgba(176,128,70,0)");
    pen.fill(shape, fade);
    pen.stroke(line, 1.1 + layer * 0.35, alpha, layer * 500, 0.7);

    // hatching down the shaded side
    const gap = 0.016;
    const left = angle0 - Math.atan(cam.cx / cam.focal) - 0.05;
    const right = angle0 + Math.atan((w - cam.cx) / cam.focal) + 0.05;
    for (let n = Math.ceil(left / gap); n * gap < right; n++) {
      const a = n * gap;
      if (top(a + 0.02) < top(a - 0.02) + 1.5) continue;
      const x = cam.cx + Math.tan(a - angle0) * cam.focal;
      const y = top(a) + 4;
      const len = h * height * (0.16 + 0.3 * hash(n + layer * 77));
      pen.stroke(
        [[x, y], [x + len * 0.3, y + len * 0.5], [x + len * 0.42, y + len]],
        0.9,
        alpha * 0.5,
        n,
        0.6,
        1,
      );
    }
  });
}

// ---------- the road and what it crosses ----------

function drawRiver(pen, cam, road, river) {
  const edge = (along) => {
    const pts = [];
    for (let off = -110; off <= 110; off += 5) {
      const s = river.s + along + noise(off * 0.06, river.seed) * 6;
      const [x, z] = road.beside(river.s, off);
      const h = road.heading(river.s);
      const [X, Z] = toView(
        cam,
        x + Math.cos(h) * (s - river.s),
        z + Math.sin(h) * (s - river.s),
      );
      if (Z > 1.6) pts.push(project(cam, X, 0, Z));
    }
    return pts;
  };
  const far = edge(4.5);
  const near = edge(-4.5);
  if (far.length < 3 || near.length < 3) return;
  const z = toView(cam, river.x, river.z)[1];
  const seen = clamp(1.2 - z / 130) * river.shown;
  if (seen <= 0) return;
  pen.fill([...far, ...near.reverse()], `rgba(92,138,140,${0.3 * seen})`);
  pen.stroke(far, clamp(18 / z, 0.8, 2.4), 0.7 * seen, river.seed, 0.8);
  pen.stroke(near, clamp(18 / z, 0.8, 2.8), 0.8 * seen, river.seed + 9, 0.8);
  for (const along of [-2, 0.4, 2.4]) {
    const ripple = edge(along);
    for (let i = 1; i < ripple.length - 3; i += 4)
      if (hash(i + along * 9) > 0.35)
        pen.stroke(ripple.slice(i, i + 3), 1, 0.35 * seen, i, 0.6, 1);
  }
}

function drawBridge(pen, cam, road, river) {
  for (let d = -6.5; d <= 6.5; d += 1.1) {
    const ends = [-HALF_ROAD - 0.2, HALF_ROAD + 0.2].map((off) =>
      toView(cam, ...road.beside(river.s + d, off)),
    );
    if (ends.some(([, Z]) => Z < 2)) continue;
    const z = ends[0][1];
    if (z > 110) continue;
    pen.stroke(ends.map(([X, Z]) => project(cam, X, 0, Z)), clamp(14 / z, 0.6, 2), 0.5, d * 9, 0.6, 1);
  }
  for (const off of [-HALF_ROAD - 0.25, HALF_ROAD + 0.25]) {
    const posts = [];
    for (let d = -7; d <= 7; d += 2.8) {
      const [X, Z] = toView(cam, ...road.beside(river.s + d, off));
      if (Z > 2 && Z < 110) posts.push([X, Z]);
    }
    if (posts.length < 2) continue;
    const width = clamp(22 / posts[0][1], 0.8, 3.2);
    for (const [X, Z] of posts)
      pen.stroke([project(cam, X, 0, Z), project(cam, X, 1.1, Z)], width, 0.85, X * 3, 0.5);
    for (const y of [1.05, 0.55])
      pen.stroke(posts.map(([X, Z]) => project(cam, X, y, Z)), width, 0.85, off + y, 0.6);
  }
}

/** How much of the road shows: it fades in at the feet of a traveller just
 *  setting out, and away past the last stop. */
export const shownAt = (road, s) =>
  smoothstep(road.min + 2, road.min + 12, s) *
  smoothstep(road.length + 46, road.length - 10, s);

/** Fills a stretch of road, thinning it out wherever it fades. */
function fillSurface(pen, road, left, right, widen, tint, alpha) {
  const part = (from, to, style) => {
    // one edge out and the other back: a band, which the graphics card's
    // drawing lays as a strip (a 2D canvas pays this no mind)
    pen.ctx.band = true;
    pen.fill([...widen(left.slice(from, to), -1), ...widen(right.slice(from, to), 1).reverse()], style);
    pen.ctx.band = false;
  };
  const shown = left.map(({ s }) => shownAt(road, s));
  let from = 0;
  while (from < left.length - 1) {
    const whole = shown[from] === 1 && shown[from + 1] === 1;
    let to = from + 1;
    while (
      to < left.length - 1 &&
      (shown[to] === 1 && shown[to + 1] === 1) === whole
    )
      to++;
    if (whole) part(from, to + 1, `rgba(${tint},${alpha})`);
    else if (shown.slice(from, to + 1).some((x) => x > 0)) {
      // both ends of a route run straight, so the fade follows the road
      const [a, b] = [left[from], left[to]];
      const [c, d] = [right[from], right[to]];
      const fade = pen.ctx.createLinearGradient(
        (a.x + c.x) / 2, (a.y + c.y) / 2, (b.x + d.x) / 2, (b.y + d.y) / 2,
      );
      const reach = Math.hypot(b.x + d.x - a.x - c.x, b.y + d.y - a.y - c.y) || 1;
      let t = 0;
      for (let i = from; i <= to; i++) {
        const gone = Math.hypot(left[i].x + right[i].x - a.x - c.x, left[i].y + right[i].y - a.y - c.y);
        t = clamp(Math.max(t, gone / reach));
        fade.addColorStop(t, `rgba(${tint},${alpha * shown[i]})`);
      }
      part(from, to + 1, fade);
    }
    from = to;
  }
}

function drawSurface(pen, cam, road, colour) {
  const { ctx } = pen;
  const left = [];
  const right = [];
  for (let d = 0.5; d < SEE_ROAD; d += 0.2 + d * 0.035) {
    const s = cam.pos + d;
    const a = toView(cam, ...road.beside(s, -HALF_ROAD));
    const b = toView(cam, ...road.beside(s, HALF_ROAD));
    if (a[1] < 1.4 || b[1] < 1.4) continue;
    const point = ([X, Z], strand) => {
      const [x, y] = project(cam, X + noise(s * 0.9, strand) * 0.1, 0, Z);
      return { x, y, z: Z, s };
    };
    left.push(point(a, 1));
    right.push(point(b, 2));
  }
  if (left.length < 2) return;

  const lay = (spread, tint, alpha) =>
    fillSurface(
      pen, road, left, right,
      (side, dir) => side.map((p) => [p.x + (dir * cam.focal * spread) / p.z, p.y]),
      tint, alpha,
    );
  const tint = rgb(colour);
  lay(0, rgb(PAPER), 1);
  // watercolour: loose layers that never quite line up with the pen
  ctx.globalCompositeOperation = "multiply";
  lay(0.14, tint, 0.24);
  lay(-0.03, tint, 0.42);
  lay(-0.4, tint, 0.22);

  const pooled = rgb(colour, 0.82);
  for (let n = Math.floor(cam.pos / 1.6); n < (cam.pos + 70) / 1.6; n++) {
    const off = (hash(n) - 0.5) * 2.6;
    const len = 1 + hash(n + 9) * 3;
    const pts = [0, 0.33, 0.66, 1].map((t) =>
      toView(cam, ...road.beside(n * 1.6 + len * t, off)),
    );
    if (pts.some(([, Z]) => Z < 2)) continue;
    const shown = shownAt(road, n * 1.6 + len / 2);
    if (shown <= 0) continue;
    ctx.strokeStyle = `rgba(${pooled},${(0.09 + hash(n + 3) * 0.1) * shown})`;
    ctx.lineCap = "round";
    ctx.lineWidth = (cam.focal * (0.07 + hash(n + 4) * 0.18)) / pts[1][1];
    ctx.beginPath();
    pts.forEach(([X, Z], i) => {
      const [x, y] = project(cam, X, 0, Z);
      if (i) ctx.lineTo(x, y);
      else ctx.moveTo(x, y);
    });
    ctx.stroke();
  }
  ctx.globalCompositeOperation = "source-over";

  [left, right].forEach((side, k) => {
    for (let i = 0; i < side.length - 1; i++) {
      const { x, y, z, s } = side[i];
      if (noise(s * 0.5, 5 + k) > 0.62) continue; // the pen lifts now and then
      pen.stroke(
        [[x, y], [side[i + 1].x, side[i + 1].y]],
        clamp(20 / z, 0.7, 3.4),
        clamp(1.1 - z / 170, 0.15, 0.9) * shownAt(road, s),
        Math.floor(s * 3),
        clamp(5 / z, 0.2, 1),
      );
    }
  });

  for (let n = Math.floor(cam.pos / 5); n < (cam.pos + 110) / 5; n++) {
    const pts = [0, 1.1, 2.2].map((t) => toView(cam, ...road.at(n * 5 + t)));
    if (pts.some(([, Z]) => Z < 2)) continue;
    const z = pts[1][1];
    pen.stroke(
      pts.map(([X, Z]) => project(cam, X, 0, Z)),
      clamp((cam.focal * 0.11) / z, 0.8, 13),
      0.5 * shownAt(road, n * 5 + 1),
      n * 7,
      clamp(8 / z, 0.2, 1.4),
    );
  }
}

// ---------- roadside ----------

const blob = (n, rx, ry, cy, seed) =>
  Array.from({ length: n + 1 }, (_, i) => {
    const a = (i / n) * Math.PI * 2;
    const bump =
      0.94 + Math.abs(Math.sin(a * 2.5 + seed)) * 0.2 + (hash(seed + (i % n)) - 0.5) * 0.08;
    return [Math.cos(a) * rx * bump, cy + Math.sin(a) * ry * bump];
  });

const DRAW = {
  tuft(p) {
    for (let j = -1; j <= 1; j++)
      p.line([[j * 0.12, 0], [j * 0.2, 0.35], [j * 0.34, 0.6 + 0.2 * hash(p.seed + j)]], 0.8, 0.75, j, 1);
  },
  stone(p) {
    const shape = [[-0.6, 0], [-0.45, 0.36], [0, 0.5], [0.4, 0.34], [0.62, 0]];
    p.fill(shape, PAPER);
    p.line(shape, 1, 1);
    p.line([[0.1, 0.4], [0.25, 0.1]], 0.7, 0.6, 1, 1);
  },
  tree: (p) => crown(p, blob(20, 1.55, 1.45, 3.1, p.seed), 2.1, 3.1, 0.35, 0.75),
  poplar: (p) => crown(p, blob(16, 0.75, 2.9, 3.9, p.seed), 1.4, 3.9, 0.12, 0.4),
  // a flat-roofed mud-brick house, seen at a corner
  house(p) {
    const w = 3 + hash(p.seed) * 1.4;
    const t = 2.2 + hash(p.seed + 1) * 0.9;
    const front = [[-w / 2, 0], [-w / 2, t], [w / 2, t], [w / 2, 0], [-w / 2, 0]];
    const side = [[w / 2, 0], [w / 2 + 1.2, 0.4], [w / 2 + 1.2, t + 0.3], [w / 2, t], [w / 2, 0]];
    const roof = [[-w / 2, t], [-w / 2 + 1.1, t + 0.35], [w / 2 + 1.2, t + 0.3], [w / 2, t], [-w / 2, t]];
    for (const face of [front, side, roof]) p.fill(face, PAPER);
    p.fill(front, "rgba(206,168,110,.2)");
    p.fill(side, "rgba(120,74,44,.42)");
    for (const face of [front, side, roof])
      for (let i = 0; i < 4; i++) p.line([face[i], face[i + 1]], 1, 1, i);
    const door = -w / 2 + w * (0.25 + hash(p.seed + 2) * 0.4);
    const arch = [[door, 0], [door, 1.05], [door + 0.32, 1.3], [door + 0.64, 1.05], [door + 0.64, 0]];
    p.fill(arch, "rgba(90,45,25,.55)");
    p.line(arch, 0.8, 0.9, 6);
    for (let i = 0; i < 3; i++)
      p.line([[-w / 2 + 0.3 + i * w * 0.3, t - 0.28], [-w / 2 + 0.55 + i * w * 0.3, t - 0.28]], 0.8, 0.7, i + 9, 1);
  },
};

function crown(p, shape, trunk, middle, x, reach) {
  p.line([[0, 0], [0.04, 0.9], [0, trunk]], 1.4, 1);
  p.fill(shape, PAPER, true);
  p.fill(shape.map(([a, b]) => [a + 0.1, b - 0.08]), "rgba(206,168,72,.42)", true);
  p.line(shape, 1, 1);
  for (let j = 0; j < 4; j++) {
    const y = middle - 0.9 + j * 0.45;
    p.line([[x, y], [x + reach, y + 0.3]], 0.7, 0.55, j, 1);
  }
}

function drawThing(pen, cam, thing, X, Z) {
  const near = smoothstep(3, 7, Z);
  const range = thing.type === "tuft" ? smoothstep(SEE_GRASS, 60, Z) : 1;
  const alpha = near * range * clamp(1.05 - Z / 135, 0, 0.85);
  if (alpha < 0.03) return;
  const { ctx } = pen;
  const k = (cam.focal / Z) * thing.size;
  const [ox, oy] = project(cam, X, 0, Z);
  const place = (pts) => pts.map(([x, y]) => [ox + x * k, oy - y * k]);
  const width = clamp(17 / Z, 0.6, 2.6);
  const wobble = clamp(7 / Z, 0.15, 0.9);
  DRAW[thing.type]({
    seed: thing.seed,
    line: (pts, w, a, n = 0, passes = 2) =>
      pen.stroke(place(pts), width * w, alpha * a, thing.seed + n, wobble, passes),
    fill: (pts, style, curvy) => {
      // paper hides what's behind, so it only thins out at the very ends
      ctx.globalAlpha = style === PAPER ? near * smoothstep(138, 110, Z) : alpha;
      pen.fill(place(pts), style, curvy);
      ctx.globalAlpha = 1;
    },
  });
}

function drawMilestone(pen, cam, stone, X, Z, lift, shown) {
  const alpha = shown * smoothstep(3, 6, Z) * smoothstep(120, 70, Z);
  if (alpha <= 0) return null;
  const { ctx, ink } = pen;
  const k = cam.focal / Z;
  const [ox, ground] = project(cam, X, 0, Z);
  // a soft shadow at its foot, as a button has: pointed at, the stone lifts
  // off it, so it reads as something to press
  const shadow = Array.from({ length: 18 }, (_, i) => {
    const a = (i / 18) * Math.PI * 2;
    return [ox + Math.cos(a) * k * 0.66, ground + Math.sin(a) * k * 0.16];
  });
  ctx.globalAlpha = alpha * (0.1 + 0.06 * lift);
  pen.fill(shadow, `rgb(${ink})`, true);
  const oy = ground - k * 0.22 * lift;
  const shape = [[-0.55, 0], [-0.55, 1.1], [-0.3, 1.45], [0.3, 1.45], [0.55, 1.1], [0.55, 0], [-0.55, 0]]
    .map(([x, y]) => [ox + x * k, oy - y * k]);
  ctx.globalAlpha = alpha;
  pen.fill(shape, PAPER);
  ctx.globalAlpha = 1;
  pen.stroke(shape, clamp(22 / Z, 0.8, 3) * (1 + 0.6 * lift), alpha, stone.s, clamp(6 / Z, 0.15, 0.7));
  // its words come up out of a blur as it nears, rather than all at once
  const { clear, blur } = inFocus(Z);
  if (clear > 0) {
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    for (const { dx, dy, alpha: a } of blurCopies(alpha * clear, blur * k)) {
      ctx.fillStyle = `rgba(${ink},${a})`;
      ctx.font = font(LETTER, k * 0.95);
      ctx.fillText(String(stone.km), ox + dx, oy - k * 0.85 + dy);
      ctx.font = font(LETTER, k * 0.5);
      ctx.fillText("km", ox + dx, oy - k * 0.35 + dy);
    }
  }
  // the button over it stays put whether or not it's lifted, so pointing
  // at its foot can't make it flicker
  return Z < 60
    ? { x: ox - k * 0.66, y: ground - k * 1.72, w: k * 1.32, h: k * 1.72 + k * 0.16, z: Z }
    : null;
}

/** Splits a long name at the space nearest its middle. */
function linesFor(ctx, name, room) {
  if (ctx.measureText(name).width <= room) return [name];
  const spaces = [...name.matchAll(/ /g)].map((m) => m.index);
  if (!spaces.length) return [name];
  const middle = name.length / 2;
  const cut = spaces.reduce((a, b) => (Math.abs(b - middle) < Math.abs(a - middle) ? b : a));
  return [name.slice(0, cut), name.slice(cut + 1)];
}

/** Lays a stop's drawing into a box: paper, then pencil, then so much ink. */
function drawArt(ctx, art, { x, y, w, h }, { alpha, faint = 1, inked, glow = 0 }) {
  const [bx, by, bw, bh] = art.box;
  ctx.imageSmoothingQuality = "high";
  const put = (layer, amount) => {
    ctx.globalAlpha = amount * alpha;
    ctx.drawImage(layer, bx, by, bw, bh, x, y, w, h);
  };
  put(art.paper, faint);
  put(art.pencil, faint);
  if (inked > 0) {
    const layer = brushIn(art, inked);
    put(layer, 1);
    if (glow > 0) {
      // being pointed at presses the ink in a little darker
      ctx.globalCompositeOperation = "multiply";
      put(layer, glow * 0.45);
      ctx.globalCompositeOperation = "source-over";
    }
  }
  ctx.globalAlpha = 1;
}

/** The tour's drawing, held in the middle of the page over its words: small,
 *  and only its pencil lines, a sketch of the place the words tell of. */
function drawMiddle(ctx, stop) {
  const { art, middle, hover } = stop;
  const { grow, alpha } = middle;
  const box = stop.spotAt(art.box[3] / art.box[2]);
  const w = box.w * grow;
  const h = box.h * grow;
  const placed = {
    x: box.x - (w - box.w) / 2,
    y: box.y - (h - box.h) / 2 + hover,
    w,
    h,
  };
  const [bx, by, bw, bh] = art.box;
  ctx.imageSmoothingQuality = "high";
  // three times over, so the graphite reads as lines rather than a haze
  ctx.globalAlpha = alpha;
  for (let i = 0; i < 3; i++) ctx.drawImage(art.pencil, bx, by, bw, bh, placed.x, placed.y, w, h);
  ctx.globalAlpha = 1;
  return { ...placed, z: 1, inked: true };
}

function drawStop(pen, cam, stop, X, Z, room, along, later) {
  const gone = along * smoothstep(9, 17, Z);
  if (gone <= 0 || Z > SEE_THINGS) return null;
  const { ctx, ink } = pen;
  const { art, name, age, glow } = stop;
  const [x, y] = project(cam, X, 0, Z);
  const w = (STOP_W * stop.scale * cam.focal) / Z;
  const inked = smoothstep(74, 42, Z);
  let h = w * 0.8;
  if (art) h = (w * art.box[3]) / art.box[2];
  // SPIKE: a site with a 3D model has it painted here instead, in its turn,
  // so whatever stands nearer is drawn over it
  // as its drawing is: in pencil from afar, then brushed in with colour
  if (art && stop.model) {
    const shot = stop.model.paint({ x: x - w / 2, y: y - h * 0.93, w, h }, pen.density, inked);
    const put = (layer, amount) => {
      ctx.globalAlpha = amount;
      ctx.drawImage(layer, shot.x, shot.y, shot.size, shot.size);
    };
    if (shot.pencil) put(shot.pencil, gone * smoothstep(SEE_THINGS, 120, Z));
    if (shot.ink) {
      put(shot.ink, gone);
      if (glow > 0) {
        ctx.globalCompositeOperation = "multiply";
        put(shot.ink, gone * glow * 0.45);
        ctx.globalCompositeOperation = "source-over";
      }
    }
    ctx.globalAlpha = 1;
  } else if (art) {
    drawArt(
      ctx,
      art,
      { x: x - w / 2, y: y - h * 0.93, w, h },
      { alpha: gone, faint: smoothstep(SEE_THINGS, 120, Z), inked, glow },
    );
  }

  const shown = smoothstep(0.5, 0.95, inked) * gone;
  let bottom = y;
  if (shown > 0) {
    const size = clamp(room * 0.039, 29, 50);
    ctx.font = font(TITLE, size);
    ctx.textAlign = "center";
    ctx.textBaseline = "alphabetic";
    const lines = linesFor(ctx, name, Math.min(room - 48, 520));
    const tw = Math.max(...lines.map((l) => ctx.measureText(l).width));
    const tx = clamp(x, tw / 2 + 24, Math.max(tw / 2 + 24, room - tw / 2 - 24));
    const top = y + h * 0.07 + size * 0.85;
    const ty = top + (lines.length - 1) * size * 0.8;
    bottom = ty + size * 0.85;
    // the words go on after everything else, so no tree or tuft standing
    // nearer can cover them
    later.push(() => {
      ctx.font = font(TITLE, size);
      ctx.textAlign = "center";
      ctx.textBaseline = "alphabetic";
      ctx.globalAlpha = shown;
      ctx.lineWidth = 8;
      ctx.lineJoin = "round";
      ctx.strokeStyle = PAPER;
      ctx.fillStyle = `rgb(${ink})`;
      const write = (text, py) => {
        ctx.strokeText(text, tx, py);
        ctx.fillText(text, tx, py);
      };
      lines.forEach((line, i) => write(line, top + i * size * 0.8));
      if (age) {
        ctx.font = font(LETTER, size * 0.56);
        write(age, ty + size * 0.66);
      }
      ctx.globalAlpha = 1;
      // the underline is drawn as the name lands, and again when pointed at
      const underline = (amount, offset, alpha) =>
        pen.stroke(
          Array.from({ length: 9 }, (_, i) => [
            tx - tw / 2 + (tw * amount * i) / 8,
            ty + size * 0.15 + offset + Math.sin(i * 1.3 + offset) * 2,
          ]),
          1.9,
          alpha,
          70 + offset,
          0.6,
        );
      underline(shown, 0, shown);
      if (glow > 0) underline(glow, 4, shown);
    });
  }

  const top = y - h * 0.93;
  return { x: x - w / 2, y: top, w, h: bottom - top, z: Z, inked: inked > 0.6 };
}

/**
 * Draws the frame and reports where every stop and milestone landed, so the
 * page can lay real buttons over them.
 */
export function drawRoad(ctx, frame) {
  const { cam, road, scenery, stops, litStone, stoneLift, colour, ink, boil, w, h, seed } = frame;
  const room = frame.room ?? w;
  const pen = makePen(ctx, rgb(ink), boil);
  pen.density = frame.density ?? 1;
  ctx.clearRect(0, 0, w, h);
  drawHills(pen, cam, w, h, seed);
  pen.fill([[0, cam.horizon], [w, cam.horizon], [w, h], [0, h]], PAPER);

  // the road can loop back near itself, so what belongs to a stretch of it
  // only shows while travelling that stretch. Trees and grass just stand
  // where they stand
  const along = (s) =>
    smoothstep(SEE_ALONG, SEE_ALONG - 45, s - cam.pos) * smoothstep(-8, 3, s - cam.pos);
  const rivers = scenery
    .filter((t) => t.type === "river")
    .map((r) => ({ ...r, shown: along(r.s) }))
    .filter((r) => r.shown > 0);
  rivers.forEach((r) => drawRiver(pen, cam, road, r));
  drawSurface(pen, cam, road, colour);
  rivers.forEach((r) => drawBridge(pen, cam, road, r));

  const queue = [];
  const enqueue = (item, range, draw) => {
    const [X, Z] = toView(cam, item.x, item.z);
    if (Z < 2.5 || Z > range) return;
    const halfView = (Math.max(cam.cx, w - cam.cx) / cam.focal) * Z;
    if (Math.abs(X) > halfView + 14) return;
    queue.push({ Z, draw: () => draw(X, Z) });
  };
  for (const t of scenery)
    if (t.type !== "river")
      enqueue(t, t.type === "tuft" ? SEE_GRASS : SEE_THINGS, (X, Z) =>
        drawThing(pen, cam, t, X, Z),
      );

  const placed = { stops: [], milestones: [] };
  // what has to be on top of everything: the sites' names
  const later = [];
  road.milestones.forEach((stone, i) => {
    const shown = along(stone.s);
    if (shown > 0)
      enqueue(stone, 120, (X, Z) => {
        placed.milestones[i] = drawMilestone(pen, cam, stone, X, Z, stoneLift?.[i] ?? (litStone === i ? 1 : 0), shown);
      });
  });
  stops.forEach((stop, i) => {
    const shown = along(stop.s) * (frame.roadside ?? 1);
    if (shown > 0)
      enqueue(
        stop,
        SEE_THINGS,
        (X, Z) => {
          placed.stops[i] = drawStop(pen, cam, stop, X, Z, room, shown, later);
        },
      );
  });

  queue.sort((a, b) => b.Z - a.Z).forEach((item) => item.draw());
  later.forEach((write) => write());
  stops.forEach((stop, i) => {
    if (stop.art && stop.middle?.alpha > 0)
      placed.stops[i] = drawMiddle(ctx, stop);
  });
  if (frame.veil > 0) {
    ctx.globalAlpha = smoothstep(0, 1, frame.veil);
    ctx.fillStyle = PAPER;
    ctx.fillRect(0, 0, w, h);
    ctx.globalAlpha = 1;
  }
  return placed;
}
