// Draws the country around the routes, in the same hand as the road.
import { clamp, smoothstep } from "../road/camera.js";
import { hash, noise } from "../road/noise.js";
import { PAPER, makePen, rgb } from "../road/pen.js";

const PENCIL = "104,72,34";
const WATER = "92,138,140";
const HAND = '"Reenie Beanie", cursive';

/** How far the drawing runs past each edge, so it can drift. */
export const BLEED = 28;

/** Points every few pixels along a line, curving through its corners. */
export function smooth(line, step = 7) {
  const out = [];
  for (let i = 0; i < line.length - 1; i++) {
    const [a, b, c, d] = [line[i - 1] ?? line[i], line[i], line[i + 1], line[i + 2] ?? line[i + 1]];
    const n = Math.max(1, Math.ceil(Math.hypot(c[0] - b[0], c[1] - b[1]) / step));
    for (let k = 0; k < n; k++) {
      const t = k / n;
      out.push(
        [0, 1].map(
          (j) =>
            0.5 *
            (2 * b[j] +
              (c[j] - a[j]) * t +
              (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t +
              (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t * t * t),
        ),
      );
    }
  }
  return [...out, line.at(-1)];
}

/** The two banks of a line, `half` either side of it. */
const banks = (line, half) =>
  [-1, 1].map((side) =>
    line.map(([x, y], i) => {
      const [a, b] = [line[Math.max(0, i - 1)], line[Math.min(line.length - 1, i + 1)]];
      const len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      const off = side * (typeof half === "function" ? half(i, side) : half);
      return [x - ((b[1] - a[1]) / len) * off, y + ((b[0] - a[0]) / len) * off];
    }),
  );

const wander = (line, amount, seed) =>
  line.map(([x, y], i) => [
    x + noise(i * 0.16, seed) * amount,
    y + noise(i * 0.16, seed + 3) * amount,
  ]);

/** Only the stretches of a line that are on the page. */
const onPage = (line, w, h) =>
  line.filter(([x, y]) => x > -90 && x < w + 90 && y > -90 && y < h + 90);

/** A pencil line that comes and goes, as if drawn lightly. */
function sketch(pen, line, width, alpha, seed) {
  for (let i = 0; i < line.length - 1; i += 4) {
    const press = 0.72 + noise(i * 0.09, seed) * 0.4;
    pen.stroke(line.slice(i, i + 6), width, alpha * press, seed + i, 0.45, 1);
  }
}

function drawRiver(pen, river, w, h, unit) {
  const line = onPage(wander(smooth(river.line), unit * 4, river.seed), w, h);
  if (line.length < 4) return;
  const half = (i, side) =>
    unit * river.width * (5.4 + noise(i * 0.11, river.seed + side + 7) * 1.7);
  const [left, right] = banks(line, half);
  pen.fill([...left, ...right.toReversed()], `rgba(${WATER},.2)`);
  for (const [k, side] of [left, right].entries())
    sketch(pen, side, 1.15, 0.5, river.seed * 40 + k * 300);
  // ripples
  for (let i = 6; i < line.length - 5; i += 5)
    if (hash(i + river.seed) > 0.45)
      pen.stroke(
        line.slice(i, i + 3).map(([x, y]) => [x, y + (hash(i + 2) - 0.5) * unit * 4]),
        0.9, 0.34, i, 0.4, 1,
      );
}

const rgba = (hex, alpha) => `rgba(${rgb(hex)},${alpha})`;

function drawRoad(pen, road, half) {
  const line = wander(smooth(road.line), half * 0.22, road.seed);
  // the wander mustn't pull the ends off the routes they join
  line[0] = road.line[0];
  line[line.length - 1] = road.line.at(-1);
  const [left, right] = banks(line, half);
  const shape = [...left, ...right.toReversed()];
  pen.fill(shape, PAPER);
  pen.fill(shape, "rgba(176,128,70,.16)");
  // the paint of the routes it joins runs out along it
  for (const [end, hex] of [[line[0], road.from], [line.at(-1), road.to]]) {
    if (!hex) continue;
    const run = pen.ctx.createRadialGradient(...end, half, ...end, half * 9);
    run.addColorStop(0, rgba(hex, 0.96));
    run.addColorStop(0.35, rgba(hex, 0.5));
    run.addColorStop(1, rgba(hex, 0));
    pen.fill(shape, run);
  }
  sketch(pen, left, 1.1, 0.5, road.seed * 50);
  sketch(pen, right, 1.1, 0.5, road.seed * 50 + 400);
  for (let i = 2; i < line.length - 2; i += 4)
    pen.stroke(line.slice(i, i + 2), half * 0.2, 0.4, i, 0.3, 1);
}

/**
 * What settles the painted lines into the land: a pencil edge all round them,
 * open where a road carries on (`arts` are their pictures, as { image, place },
 * so it fits them exactly), and paint pooled and worn thin along them, as
 * on the road itself.
 */
export function drawEdges(ctx, { arts, painted, roads, dots, half, w, h }) {
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  const rub = (line, width) => {
    ctx.lineWidth = width;
    ctx.beginPath();
    line.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.stroke();
  };
  const density = ctx.getTransform().a;
  const shade = document.createElement("canvas");
  shade.width = (w + BLEED * 2) * density;
  shade.height = (h + BLEED * 2) * density;
  const dark = shade.getContext("2d");
  dark.setTransform(ctx.getTransform());
  const lay = (to, { image, place }) => {
    to.save();
    to.transform(place.a, place.b, place.c, place.d, place.e, place.f);
    to.drawImage(image, 0, 0);
    to.restore();
  };
  arts.forEach((art) => lay(dark, art));
  dark.globalCompositeOperation = "source-in";
  dark.fillStyle = `rgb(${PENCIL})`;
  dark.fillRect(-BLEED, -BLEED, w + BLEED * 2, h + BLEED * 2);
  // the shape spread a little every way, then rubbed out slightly off true,
  // which leaves an edge that swells and thins the way a pencil does
  for (let k = 0; k < 12; k++) {
    const a = (k / 12) * Math.PI * 2;
    ctx.drawImage(
      shade,
      -BLEED + Math.cos(a) * 1.3, -BLEED + Math.sin(a) * 1.3,
      w + BLEED * 2, h + BLEED * 2,
    );
  }
  ctx.globalCompositeOperation = "destination-out";
  ctx.drawImage(shade, -BLEED + 0.35, -BLEED + 0.25, w + BLEED * 2, h + BLEED * 2);
  roads.forEach(({ line }) => rub(smooth(line), half * 2 - 1.5));
  ctx.globalCompositeOperation = "source-over";

  painted.forEach((line, k) => {
    for (let i = 2; i < line.length - 8; i++) {
      const [x, y] = line[i];
      const near = (list, gap) => list.some(([a, b]) => Math.hypot(a - x, b - y) < gap);
      // the dots stay clean, and a spur walked twice is only painted once
      if (near(dots, half * 2.2) || near(line.slice(0, Math.max(0, i - 24)), half * 0.6)) continue;
      const seed = k * 700 + i;
      const run = line.slice(i, i + 3 + Math.floor(hash(seed) * 5));
      const [streak] = banks(run, (hash(seed + 3) - 0.5) * half * 1.35);
      ctx.strokeStyle =
        hash(seed + 5) > 0.5
          ? `rgba(253,249,227,${0.07 + hash(seed + 6) * 0.14})`
          : `rgba(120,30,10,${0.03 + hash(seed + 6) * 0.07})`;
      rub(streak, half * (0.12 + hash(seed + 7) * 0.4));
    }
  });
}

function write(ctx, text, [x, y], size, ink, angle = 0) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.font = `${size}px ${HAND}`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.lineJoin = "round";
  ctx.lineWidth = 6;
  ctx.strokeStyle = PAPER;
  ctx.strokeText(text, 0, 0);
  ctx.fillStyle = ink;
  ctx.fillText(text, 0, 0);
  ctx.restore();
}

function drawTown(pen, town, unit) {
  const { ctx } = pen;
  const [x, y] = town.at;
  // a few flat roofs
  const roofs = [[-9, 0, 8, 7], [0, 0, 9, 11], [10, 0, 7, 6]];
  for (const [i, [dx, , rw, rh]] of roofs.entries()) {
    const [a, b] = [x + (dx - rw / 2) * unit, y];
    const shape = [[a, b], [a, b - rh * unit], [a + rw * unit, b - rh * unit], [a + rw * unit, b], [a, b]];
    pen.fill(shape, PAPER);
    pen.fill(shape, "rgba(206,168,110,.3)");
    for (let k = 0; k < 4; k++) pen.stroke([shape[k], shape[k + 1]], 1.1, 0.75, i * 9 + k, 0.4);
  }
  write(ctx, town.name, [x, y + unit * 13], Math.max(20, 28 * unit), "rgb(57,23,1)");
}

/** Rivers, the roads between the routes, and towns: what sits on the ground. */
export function drawGround(ctx, { rivers, roads, towns, w, h, unit, half }) {
  const water = makePen(ctx, "58,98,102", 0);
  const pencil = makePen(ctx, PENCIL, 0);
  rivers.forEach((river) => drawRiver(water, river, w, h, unit));
  roads.forEach((road) => drawRoad(pencil, road, half));
  for (const { name, label, tilt } of rivers)
    if (label) write(ctx, name, label, Math.max(17, 23 * unit), "rgb(48,88,94)", tilt);
  towns.forEach((town) => drawTown(pencil, town, unit));
}

function drawPeak(pen, { x, y, size, seed, alpha }) {
  const high = size * (0.6 + hash(seed) * 0.3);
  const lean = (hash(seed + 1) - 0.5) * size * 0.3;
  const jag = (t, k) => (hash(seed + k + t * 10) - 0.5) * size * 0.1;
  const side = (dir) =>
    [1, 0.66, 0.36, 0].map((t, i) => [
      x + lean * (1 - t) + dir * t * size * (0.72 + jag(t, 3) / size),
      y - high * (1 - t) ** 1.15 + (i % 3 ? jag(t, 4) : 0),
    ]);
  const left = side(-1);
  const right = side(1).toReversed();
  const ridge = [...left, ...right.slice(1)];
  const { ctx } = pen;
  // each hides what's behind it, thinning out towards its foot
  const paper = ctx.createLinearGradient(0, y - high, 0, y);
  paper.addColorStop(0, `rgba(253,249,227,${alpha})`);
  paper.addColorStop(0.6, `rgba(253,249,227,${alpha * 0.9})`);
  paper.addColorStop(1, "rgba(253,249,227,0)");
  pen.fill(ridge, paper);
  const wash = ctx.createLinearGradient(0, y - high, 0, y);
  wash.addColorStop(0, `rgba(176,128,70,${0.34 * alpha})`);
  wash.addColorStop(1, "rgba(176,128,70,0)");
  pen.fill([...right, [x + lean * 0.3, y]], wash);
  pen.stroke(left, 1.3, 0.62 * alpha, seed, 0.6);
  pen.stroke(right, 1.5, 0.7 * alpha, seed + 20, 0.6);
  for (let k = 0; k < 4; k++) {
    const t = 0.14 + k * 0.2;
    const [a, b] = [x + lean * (1 - t) + t * size * 0.66, y - high * (1 - t) ** 1.15];
    const len = high * (0.2 + hash(seed + k) * 0.16);
    pen.stroke([[a, b + 2], [a - len * 0.25, b + len * 0.6], [a - len * 0.2, b + len]], 0.9, 0.4 * alpha, seed + k, 0.5, 1);
  }
}

/**
 * The mountains along the north, biggest and faintest at the top of the page.
 * `clear` says how open the ground is at a place, 0 to 1, so they keep off the
 * routes and the page's own words.
 */
export function drawMountains(ctx, { w, unit, reach, clear }) {
  const pen = makePen(ctx, PENCIL, 0);
  const row = 46 * unit;
  for (let n = 0; n * row < reach + row; n++) {
    const y = n * row + 26 * unit;
    const t = y / reach;
    const size = unit * (74 - 34 * clamp(t));
    const gap = size * 1.5;
    for (let i = -1; i * gap < w + BLEED * 2 + gap; i++) {
      const seed = n * 131 + i * 17 + 5;
      const x = -BLEED + (i + (n % 2) / 2 + (hash(seed) - 0.5) * 0.7) * gap;
      const foot = y + (hash(seed + 2) - 0.5) * row * 0.6;
      const open = clear(x, foot - size * 0.35, size);
      // ragged along the bottom, and giving way to open country
      const thin = smoothstep(1.05, 0.45, t + noise(x / (170 * unit), 2) * 0.35);
      const alpha = open * thin * (0.34 + 0.36 * smoothstep(0, 0.6, t));
      if (alpha > 0.06 && hash(seed + 7) < 0.5 + thin * 0.42)
        drawPeak(pen, { x, y: foot, size: size * (0.75 + hash(seed + 9) * 0.5), seed, alpha });
    }
  }
}
