// The roads on the full map that aren't part of the painted artwork: the
// strands that join the three routes, and the grey roads that carry on from
// their open ends. Everything is in artwork pixels, as laid out by `spread`.
import { smoothstep } from "./camera.js";
import { chartPoints, spread } from "./chart.js";
import { hash } from "./noise.js";
import { CREAM_RGB } from "../theme.js";

/** How wide the painted line is. */
export const LINE = 29.5;

// how far its edge strays, from pixel to pixel
const ROUGH = 1.45;
// the painted lines run on this far past their last dot, in a round end
const PAST = 24;
const UNDER = 18;
// how round the inside corners are where one road meets another
const CORNER = 42;

// how tight a road turns back on itself
const TURN = 34;

// on a phone, how far up Route 3's road from its start runs off the page,
// how long it goes straight on first, and where its last bend pulls from
const TAKHT_UP = 170;
const TAKHT_BEND = 40;
const TAKHT_LEVEL = [40, 60];

const DASH = 20;
const GAP = 19;

// a warm, brownish grey, in keeping with the paper and the ink
const GREY = "150,108,68";
const GREY_SHOWS = 0.26;
// where the three meet it's solid: the grey as it looks on the paper
const PAPER = CREAM_RGB;
const SOLID_GREY = GREY.split(",").map((g, k) => PAPER[k] * (1 - GREY_SHOWS) + g * GREY_SHOWS);
// how far a route's colour runs on into a grey road, and how much of a short one
const RUN_OUT = 150;
const RUN_SHARE = 0.5;

const apart = ([a, b], [c, d]) => Math.hypot(a - c, b - d);
const on = ([x, y], [dx, dy], far) => [x + dx * far, y + dy * far];

/** Points one pixel apart along a line. */
export function trace(line) {
  const out = [line[0]];
  let carried = 0;
  for (let i = 1; i < line.length; i++) {
    const [a, b] = [line[i - 1], line[i]];
    const len = apart(a, b);
    let d = 1 - carried;
    for (; d <= len; d++) out.push([a[0] + ((b[0] - a[0]) * d) / len, a[1] + ((b[1] - a[1]) * d) / len]);
    carried = len - (d - 1);
  }
  return out;
}

function curve(a, b, c, d) {
  const points = Array.from({ length: 81 }, (_, i) => {
    const t = i / 80;
    const u = 1 - t;
    return a.map((v, k) => u * u * u * v + 3 * u * u * t * b[k] + 3 * u * t * t * c[k] + t * t * t * d[k]);
  });
  return [...trace(points), d];
}

/** An end of a traced line, and the way it was going when it got there. */
function ending(line, atStart) {
  const points = atStart ? line : line.toReversed();
  const [at, back] = [points[0], points[14]];
  const len = apart(at, back);
  return { at, way: [(at[0] - back[0]) / len, (at[1] - back[1]) / len] };
}

/** A curve that first goes straight on, out from under a painted end. */
const setOff = ({ at, way }, bend, c, d) => {
  const clear = on(at, way, UNDER);
  return [...trace([at, clear]), ...curve(clear, on(clear, way, bend), c, d).slice(1)];
};

/**
 * One road runs from Route 2 to Route 1, and Route 3's comes down to it.
 * `links` are the three strands of that, one from each route in turn, to where
 * they all meet. `roads` run from the routes' open ends to off the page, `seen`
 * being how much of each is on it, and `run` how much of that has the route's
 * colour. `joined` is the part of Route 3 that its strand sets out from.
 */
export function joinRoutes(routes, legs, breakpoint, w, h) {
  const { shape, corner, meet, left, right, top, through: pass } = spread(breakpoint, w, h);
  const lines = routes.map((route) =>
    trace(chartPoints(route, legs).map((p) => on(p, route.place[shape], 1))),
  );
  const [taxila, hund, takht] = lines.map((line) => ending(line, true));
  const [hasanAbdal, shapola, amluk] = lines.map((line) => ending(line, false));

  let strands;
  if (corner) {
    // round in a half circle first, as Route 1 starts out facing the other way
    const clear = on(hasanAbdal.at, hasanAbdal.way, UNDER);
    const facing = Math.atan2(hasanAbdal.way[1], hasanAbdal.way[0]);
    const middle = on(clear, [-Math.sin(facing), Math.cos(facing)], TURN);
    const turned = Array.from({ length: 30 }, (_, i) => {
      const a = facing + (i / 29) * 2.45;
      return on(middle, [Math.sin(a), -Math.cos(a)], TURN);
    });
    const onward = [Math.cos(facing + 2.45), Math.sin(facing + 2.45)];
    // the way the road runs through the corner, from Route 2's side to Route
    // 1's, and how far each side's last bend reaches back from it
    const { way, toOne, toTwo } = pass ?? { way: [0, 1], toOne: 62, toTwo: 30 };
    strands = [
      [
        ...trace([hasanAbdal.at, ...turned]),
        ...curve(turned.at(-1), on(turned.at(-1), onward, 90), on(corner, way, toOne), corner).slice(1),
      ],
      setOff(hund, 26, on(corner, way, -toTwo), corner),
    ];
  } else {
    const bend = apart(hund.at, hasanAbdal.at) * 0.3;
    const to = on(hasanAbdal.at, hasanAbdal.way, UNDER);
    const through = trace([
      ...setOff(hund, bend, on(to, hasanAbdal.way, bend), to),
      hasanAbdal.at,
    ]);
    const half = through.length >> 1;
    strands = [through.slice(half).reverse(), through.slice(0, half + 1)];
  }
  const hub = strands[0].at(-1);
  // Route 3 is joined wherever it comes nearest (or nearest `meet`, where
  // the nearest would have it cross another route to get there)
  const to = meet ?? hub;
  const junction = lines[2].reduce((a, b) => (apart(b, to) < apart(a, to) ? b : a));
  strands.push([...trace([junction, hub]), hub]);

  const off = 40;
  const leave = (end, to, bend, level) => setOff(end, bend, on(to, level, 1), to);
  const roads = [
    [0, leave(taxila, [right + off, taxila.at[1] - 24], 45, [-40, 0])],
    // (on a phone it's close to the edge, so it slopes on down as it goes)
    [1, leave(shapola, [left - off, shapola.at[1] + (shape === "phone" ? 50 : 4)], 45, [40, 0])],
    [
      2,
      // a phone has little room to the left of Route 3: its road goes up and
      // off the top corner instead
      shape === "phone"
        ? leave(takht, [left - off, takht.at[1] - TAKHT_UP], TAKHT_BEND, TAKHT_LEVEL)
        : leave(takht, [left - off, takht.at[1] - 62], shape === "wide" ? 95 : 70, [150, 30]),
    ],
    [
      2,
      shape === "wide"
        ? leave(amluk, [amluk.at[0] - 40, top - off], 70, [0, 70])
        : leave(amluk, [right + off, amluk.at[1] - 130], 75, [-60, 0]),
    ],
  ];

  return {
    joined: lines[2].filter((p) => apart(p, junction) < 110),
    links: strands.map((line, i) => ({ line, color: routes[i].color, seed: i + 1 })),
    roads: roads.map(([i, line], k) => {
      const seen = line.filter(([x, y]) => x > left && x < right && y > top).length;
      const run = Math.round(Math.min(RUN_OUT, Math.max(PAST * 2, seen * RUN_SHARE)));
      return { line, run, seen, color: routes[i].color, seed: k + 5 };
    }),
  };
}

/** Which of a line's points is nearest a place. */
const nearestOn = (line, x, y) => {
  let least = Infinity;
  let at = 0;
  for (let i = 0; i < line.length; i += 2) {
    const d = (line[i][0] - x) ** 2 + (line[i][1] - y) ** 2;
    if (d < least) [least, at] = [d, i];
  }
  return { at, far: Math.sqrt(least) };
};

/** How far a point is from a line: less than nothing on its left-hand side. */
const reachOf = (line, x, y) => {
  let least = Infinity;
  let at = 0;
  for (let i = 0; i < line.length; i += 2) {
    const d = (line[i][0] - x) ** 2 + (line[i][1] - y) ** 2;
    if (d < least) [least, at] = [d, i];
  }
  const a = line[Math.max(0, at - 2)];
  const b = line[Math.min(line.length - 1, at + 2)];
  const left = (b[0] - a[0]) * (y - a[1]) - (b[1] - a[1]) * (x - a[0]);
  return Math.sqrt(least) * (left < 0 ? -1 : 1);
};
/** Two distances as one, as if the roads ran together with a rounded corner. */
const merge = (a, b, round) => {
  const near = Math.max(0, round - Math.abs(a - b));
  return Math.min(a, b) - (round ? (near * near) / round / 4 : 0);
};

/** How far along its strand a route's colour goes. */
const runOf = (line) => Math.min(RUN_OUT, line.length * 0.8);

// how soft the front of the junction is as it grows, in shares of the way
const FRONT = 0.16;

/** How much of a pixel the strands have reached `when` shows, `grown` of the
 *  way in: none at the start, and all of it at the end. */
export const revealed = (when, grown) =>
  grown >= 1 ? 1 : Math.max(0, Math.min(1, (grown * (1 + FRONT) - when) / FRONT));

/**
 * The whole junction, as one piece of road with rounded corners: its RGBA
 * pixels, and `when` each is reached as the strands grow in, 0 to 1. Each
 * route's colour thins out along its strand to a solid grey where they meet.
 */
export function junctionPixels({ links, joined }) {
  const [one, two, three] = links.map(({ line }) => line);
  const through = [...two, ...one.toReversed()];
  const all = [...through, ...three];
  const room = LINE * 2;
  const x0 = Math.floor(Math.min(...all.map(([x]) => x)) - room);
  const y0 = Math.floor(Math.min(...all.map(([, y]) => y)) - room);
  const wide = Math.ceil(Math.max(...all.map(([x]) => x)) + room) - x0;
  const high = Math.ceil(Math.max(...all.map(([, y]) => y)) + room) - y0;
  const data = new Uint8ClampedArray(wide * high * 4);
  const when = new Float32Array(wide * high);
  const inks = links.map(({ color }) => [1, 3, 5].map((i) => parseInt(color.slice(i, i + 2), 16)));
  const runs = links.map(({ line }) => runOf(line));
  // corners only round off on the side of each road that the strand is on
  const inward = (line) => Math.sign(reachOf(line, ...three[three.length >> 1]));
  const [above, below] = [inward(joined), inward(through)];
  const corner = (far) => CORNER * smoothstep(0, LINE / 2, far);
  for (let n = 0; n < wide * high; n++) {
    const [x, y] = [(n % wide) + x0, Math.floor(n / wide) + y0];
    const toThrough = reachOf(through, x, y);
    const toThird = Math.abs(reachOf(three, x, y));
    if (Math.min(Math.abs(toThrough), toThird) > LINE / 2 + CORNER) continue;
    const toJoined = reachOf(joined, x, y);
    // Route 3 itself is the artwork's to draw
    if (Math.abs(toThrough) > LINE && toJoined * above < LINE / 4) continue;
    const leaving = merge(toThird, Math.abs(toJoined), corner(toJoined * above));
    const gap = merge(leaving, Math.abs(toThrough), corner(toThrough * below));
    const rough = (hash(x * 3.1 + y * 57.7) - 0.5) * ROUGH;
    const shows = Math.max(0, Math.min(1, LINE / 2 + 0.5 + rough - gap));
    if (!shows) continue;
    // how much of each route's paint has got this far, and the grey for the rest
    const far = [apart(one[0], [x, y]), apart(two[0], [x, y]), Math.abs(toJoined)];
    const paints = far.map((d, i) => smoothstep(runs[i], PAST, d));
    const bare = paints.reduce((left, paint) => left * (1 - paint), 1);
    const sum = paints.reduce((a, b) => a + b, bare);
    for (let k = 0; k < 3; k++)
      data[n * 4 + k] = inks.reduce((v, ink, i) => v + ink[k] * paints[i], SOLID_GREY[k] * bare) / sum;
    data[n * 4 + 3] = shows * 255;
    // reached as the strand nearest it gets there
    const nearest = links
      .map(({ line }) => ({ line, ...nearestOn(line, x, y) }))
      .reduce((a, b) => (b.far < a.far ? b : a));
    when[n] = nearest.at / (nearest.line.length - 1);
  }
  return { data, when, wide, high, x0, y0 };
}

/** The junction, painted once; then it's only uncovered. */
export function paintJoins(joins) {
  const pixels = junctionPixels(joins);
  const { data, wide, high } = pixels;
  const sheet = () => Object.assign(document.createElement("canvas"), { width: wide, height: high });
  const whole = sheet();
  whole.getContext("2d").putImageData(new ImageData(data, wide, high), 0, 0);
  return { ...pixels, whole, uncovered: sheet(), frame: new ImageData(wide, high) };
}

/** As much of the finished junction as the strands have grown over: the same
 *  picture all the way, only more of it. */
function uncover({ data, when, uncovered, frame }, grown) {
  const out = frame.data;
  for (let n = 0; n < when.length; n++) {
    const a = data[n * 4 + 3];
    if (!a) continue;
    out[n * 4] = data[n * 4];
    out[n * 4 + 1] = data[n * 4 + 1];
    out[n * 4 + 2] = data[n * 4 + 2];
    out[n * 4 + 3] = a * revealed(when[n], grown);
  }
  uncovered.getContext("2d").putImageData(frame, 0, 0);
  return uncovered;
}

/**
 * The outline of a stretch of road, as ragged as the artwork's own: there,
 * every pixel along the edge strays a little.
 */
function outline(line, count, seed) {
  const points = line.slice(0, count);
  const sides = [[], []];
  points.forEach((p, i) => {
    const a = points[Math.max(0, i - 4)];
    const b = points[Math.min(points.length - 1, i + 4)];
    const len = apart(a, b) || 1;
    const across = [(a[1] - b[1]) / len, (b[0] - a[0]) / len];
    [1, -1].forEach((dir, k) =>
      sides[k].push(on(p, across, dir * (LINE / 2 + (hash(i * 2 + k + seed * 977) - 0.5) * ROUGH))),
    );
  });
  // a round end, as the painted ones have
  const tip = points.at(-1);
  const from = Math.atan2(sides[0].at(-1)[1] - tip[1], sides[0].at(-1)[0] - tip[0]);
  const cap = Array.from({ length: 45 }, (_, i) => {
    const a = from - ((i + 1) / 46) * Math.PI;
    return on(tip, [Math.cos(a), Math.sin(a)], LINE / 2 + (hash(i + seed * 31) - 0.5) * ROUGH);
  });
  return [...sides[0], ...cap, ...sides[1].reverse()];
}

function fill(ctx, shape, style) {
  ctx.beginPath();
  shape.forEach(([x, y]) => ctx.lineTo(x, y));
  ctx.closePath();
  ctx.fillStyle = style;
  ctx.fill();
}

/** Dashes like the artwork's: a darker shade of whatever they're on. Only
 *  whole ones, spaced to fill what's between `from` and `to`, shown as far as
 *  `seen` says and as dark as `shade` says, by how far along they are. */
function dashes(ctx, line, from, to, seen, shade) {
  const count = Math.max(1, Math.round((to - from + GAP) / (DASH + GAP)));
  const step = (to - from + GAP) / count;
  const long = (step * DASH) / (DASH + GAP);
  ctx.lineWidth = 5;
  for (let n = 0; n < count; n++) {
    const start = from + n * step;
    const dash = line.filter((_, i) => i >= start && i <= start + long && seen(i));
    if (dash.length < 5) continue;
    ctx.beginPath();
    dash.forEach(([x, y]) => ctx.lineTo(x, y));
    ctx.strokeStyle = `rgba(0,0,0,${shade(start + long / 2)})`;
    ctx.stroke();
  }
}
/** How dark a dash is, from on the paint to where only the grey is left. */
const shadeOf = (far, run) => 0.3 - 0.17 * smoothstep(PAST, run, far);

const faint = (hex, alpha) => `${hex}${Math.round(alpha * 255).toString(16).padStart(2, "0")}`;

/** Draws as much of it all as has `grown` so far, from 0 to 1. `junction`
 *  is from `paintJoins`. */
export function drawJoins(ctx, { links, roads }, junction, grown) {
  if (grown <= 0) return;
  for (const { line, run, seen, color, seed } of roads) {
    // it's fainter the further it goes, and gone by the edge of the page
    const grey = ctx.createLinearGradient(...line[0], ...line[seen - 1]);
    grey.addColorStop(Math.min(0.5, PAST / seen), `rgba(${GREY},${GREY_SHOWS})`);
    grey.addColorStop(1, `rgba(${GREY},0)`);
    const count = Math.max(2, Math.round(line.length * grown));
    fill(ctx, outline(line, count, seed), grey);
    // the paint thins out along the road until only the grey is left
    const end = line[Math.min(line.length - 1, run)];
    const paint = ctx.createLinearGradient(...line[0], ...end);
    const solid = PAST / run;
    for (const [t, alpha] of [[0, 1], [0.25, 0.84], [0.5, 0.5], [0.75, 0.16], [1, 0]])
      paint.addColorStop(solid + (1 - solid) * t, faint(color, alpha));
    fill(ctx, outline(line, Math.min(count, run), seed), paint);
    dashes(
      ctx, line, PAST, line.length,
      (i) => i < count,
      (i) => shadeOf(i, run) * smoothstep(seen, PAST, i),
    );
  }
  const [one, two, three] = links.map(({ line }) => line);
  const counts = links.map(({ line }) => Math.max(2, Math.round(line.length * grown)));
  const picture =
    grown === 1 ? junction.whole : uncover(junction, grown);
  ctx.drawImage(picture, junction.x0, junction.y0);

  const through = [...two, ...one.toReversed().slice(1)];
  const back = through.length - counts[0];
  dashes(ctx, through, PAST, through.length - PAST, (i) => i < counts[1] || i >= back, (i) => {
    const first = i > two.length;
    return shadeOf(first ? through.length - i : i, runOf(first ? one : two));
  });
  dashes(ctx, three, PAST, three.length - PAST, (i) => i < counts[2],
    (i) => shadeOf(i, runOf(three)));
}
