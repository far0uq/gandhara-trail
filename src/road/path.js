// Turns a route's traced legs into one continuous road you can travel.
//
// The trace gives each leg its shape, but not its length: real legs run from
// 2 km to 113 km, so lengths are compressed and only the milestones carry the
// true distances. Positions are in road units on a flat ground plane, with
// `s` the distance travelled along the centreline.

/** How far short of a stop the traveller halts, so it stands ahead of them. */
export const LOOK = 37;
/** Road travelled before the first stop. */
export const LEAD_IN = 45;
/** How far a stop stands from the centreline. */
export const STOP_OFFSET = 13.7;
/** The sharpest the road may bend, in radians per unit. */
const MAX_TURN = 0.02;
/** ...and on the way into a stop, so it stays on its own side of the view. */
const MAX_TURN_AT_STOP = 0.004;

const MILESTONE_OFFSET = 3.1;
const MAX_MILESTONES = 12;
const BEHIND = 30;
const BEYOND = 240;

// the route artwork's own pixel size, which the traces are fractions of
const ART_W = 977;
const ART_H = 648;

export const legLength = (km) => 60 + 24 * Math.sqrt(km);

/** Kilometres between milestones: the finest spacing that doesn't crowd. */
export const milestoneStep = (km) =>
  [1, 5, 10, 20].find((step) => Math.ceil(km / step) - 1 <= MAX_MILESTONES) ?? 20;

const clamp = (x, a, b) => Math.max(a, Math.min(b, x));

/** A point a given fraction of the way along a traced line. */
function alongTrace(points) {
  const lengths = [0];
  for (let i = 1; i < points.length; i++) {
    const dx = (points[i][0] - points[i - 1][0]) * ART_W;
    const dy = (points[i][1] - points[i - 1][1]) * ART_H;
    lengths.push(lengths[i - 1] + Math.hypot(dx, dy));
  }
  const total = lengths.at(-1);
  return (fraction) => {
    const want = clamp(fraction, 0, 1) * total;
    let i = 1;
    while (i < points.length - 1 && lengths[i] < want) i++;
    const t = (want - lengths[i - 1]) / (lengths[i] - lengths[i - 1] || 1);
    const [a, b] = [points[i - 1], points[i]];
    return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
  };
}

/** Gaussian blur over a list of angles, holding the end values. */
function smooth(values, sigma) {
  const reach = Math.ceil(sigma * 3);
  const weights = Array.from({ length: reach * 2 + 1 }, (_, i) =>
    Math.exp(-((i - reach) ** 2) / (2 * sigma * sigma)),
  );
  const sum = weights.reduce((a, b) => a + b, 0);
  return values.map(
    (_, i) =>
      weights.reduce(
        (acc, w, k) => acc + w * values[clamp(i + k - reach, 0, values.length - 1)],
        0,
      ) / sum,
  );
}

export function buildRoad(sites, legs, segments) {
  // ---- legs and stops along the road
  const list = [];
  let from = LOOK;
  for (let index = 0; index < sites.length - 1; index++) {
    const key = `${sites[index].id}--${sites[index + 1].id}`;
    const km = segments[key].distanceKm;
    const to = from + legLength(km);
    const trace = legs[key] ?? [sites[index].pin, sites[index + 1].pin];
    list.push({ index, key, km, from, to, trace: alongTrace(trace) });
    from = to;
  }
  const last = from;
  const stopAt = [LOOK, ...list.map((leg) => leg.to)];

  const chartAt = (s) => {
    const leg = list.find((l) => s <= l.to) ?? list.at(-1);
    return leg.trace((s - leg.from) / (leg.to - leg.from));
  };

  // ---- headings, one per unit: the trace's own direction, smoothed, with
  // some bends added so there is always something to come round
  const start = -LEAD_IN - BEHIND;
  const count = Math.ceil(last + BEYOND - start) + 1;
  const raw = [];
  for (let i = 0; i < count; i++) {
    const s = clamp(start + i, LOOK, last - 1);
    const [a, b] = [chartAt(s), chartAt(s + 1)];
    // the chart's y points down, the ground's z points up the page
    let h = Math.atan2(-(b[1] - a[1]) * ART_H, (b[0] - a[0]) * ART_W);
    if (i) {
      const before = raw[i - 1];
      h += Math.round((before - h) / (Math.PI * 2)) * Math.PI * 2;
    }
    raw.push(h);
  }
  const wanted = smooth(raw, 18).map((h, i) => {
    const s = start + i;
    return h + 0.28 * Math.sin(s * 0.05) + 0.2 * Math.sin(s * 0.021 + 1);
  });

  const headings = [wanted[0]];
  for (let i = 1; i < count; i++) {
    const s = start + i;
    const arriving = stopAt.some((stop) => s > stop - LOOK - 4 && s < stop + 4);
    const max = arriving ? MAX_TURN_AT_STOP : MAX_TURN;
    headings.push(headings[i - 1] + clamp(wanted[i] - headings[i - 1], -max, max));
  }

  // ---- and positions, by following those headings
  const xs = [0];
  const zs = [0];
  for (let i = 1; i < count; i++) {
    const h = (headings[i - 1] + headings[i]) / 2;
    xs.push(xs[i - 1] + Math.cos(h));
    zs.push(zs[i - 1] + Math.sin(h));
  }

  const lookup = (table, s) => {
    const q = clamp(s - start, 0, count - 1);
    const i = Math.min(Math.floor(q), count - 2);
    return table[i] + (table[i + 1] - table[i]) * (q - i);
  };
  const at = (s) => [lookup(xs, s), lookup(zs, s)];
  const heading = (s) => lookup(headings, s);
  const beside = (s, off) => {
    const h = heading(s);
    const [x, z] = at(s);
    return [x + Math.sin(h) * off, z - Math.cos(h) * off];
  };

  const stops = sites.map((site, index) => {
    const side = index % 2 ? 1 : -1;
    const [x, z] = beside(stopAt[index], side * STOP_OFFSET);
    return { id: site.id, index, s: stopAt[index], side, x, z };
  });

  const milestones = list.flatMap((leg) => {
    const step = milestoneStep(leg.km);
    const stones = [];
    for (let km = step; km < leg.km; km += step) {
      const s = leg.from + (km / leg.km) * (leg.to - leg.from);
      const [x, z] = beside(s, MILESTONE_OFFSET);
      stones.push({ leg: leg.index, km, s, x, z });
    }
    return stones;
  });

  return {
    length: last,
    min: -LEAD_IN,
    max: last - LOOK,
    stops,
    legs: list.map(({ index, key, km, from: a, to }) => ({ index, key, km, from: a, to })),
    milestones,
    at,
    heading,
    beside,
    chartAt,
  };
}
