// Turns a route's traced legs into one continuous road you can travel.
//
// The road is the map's own line, only bigger: one scale for the whole route,
// so every corner and proportion matches. Distances on the ground therefore
// follow the drawing, and the milestones carry the true kilometres.
// Positions are in road units on a flat ground plane, with `s` the distance
// travelled along the centreline.

/** How far short of a stop the traveller halts, so it stands ahead of them. */
export const LOOK = 37;
/** Road travelled before the first stop. */
export const LEAD_IN = 45;
/** Which side of the road the stops stand on, as seen going along it. */
const LEFT = -1;

/** How far to the side of the view a stop stands. */
export const STOP_OFFSET = 13.7;
/** The least room kept between a stop and any of the road near it. */
const STOP_CLEAR = 12;
/** The shortest leg there is room for, between leaving one stop and nearing the next. */
const MIN_LEG = 88;

const MILESTONE_OFFSET = 3.1;
const MAX_MILESTONES = 12;
const BEHIND = 40;
const BEYOND = 240;

// corners are rounded off by about this much
const ROUNDING = 5;
// where the line doubles back on itself, the road ends in a small turning loop
const TURN_BACK = 2.4; // radians
const LOOP_REACH = 12;
const LOOP_RADIUS = 8;

// the traveller looks along this much of the road ahead
const GAZE = 30;
// turning a full radian takes as long as walking this far
const TURN_COST = 28;

// the route artwork's own pixel size, which the traces are fractions of
const ART_W = 977;
const ART_H = 648;

/** Kilometres between milestones: the finest spacing that doesn't crowd. */
export const milestoneStep = (km) =>
  [1, 5, 10, 20].find((step) => Math.ceil(km / step) - 1 <= MAX_MILESTONES) ?? 20;

const clamp = (x, a, b) => Math.max(a, Math.min(b, x));

const wrap = (a) => a - Math.round(a / (Math.PI * 2)) * Math.PI * 2;

/** Points one unit apart along a line of { x, z, u, v }. */
function resample(points, step = 1) {
  const out = [points[0]];
  let carried = 0;
  for (let i = 1; i < points.length; i++) {
    const [a, b] = [points[i - 1], points[i]];
    const len = Math.hypot(b.x - a.x, b.z - a.z);
    for (let d = step - carried; d <= len; d += step) {
      const t = d / len;
      const mix = (k) => a[k] + (b[k] - a[k]) * t;
      out.push({ x: mix("x"), z: mix("z"), u: mix("u"), v: mix("v"), q: mix("q") });
    }
    carried = (carried + len) % step;
  }
  return out;
}

/** Rounds corners by averaging each position with its neighbours. */
function round(points, sigma) {
  const reach = Math.ceil(sigma * 3);
  const weights = Array.from({ length: reach * 2 + 1 }, (_, i) =>
    Math.exp(-((i - reach) ** 2) / (2 * sigma * sigma)),
  );
  const sum = weights.reduce((a, b) => a + b, 0);
  return points.map((p, i) => {
    let x = 0;
    let z = 0;
    weights.forEach((w, k) => {
      const near = points[clamp(i + k - reach, 0, points.length - 1)];
      x += near.x * w;
      z += near.z * w;
    });
    return { ...p, x: x / sum, z: z / sum };
  });
}

/** A small keyhole at the end of a spur, to come back out the way you went in. */
function turningLoop(tip, heading, hand) {
  const [fx, fz] = [Math.cos(heading), Math.sin(heading)];
  const points = [];
  for (let k = 0; k <= 12; k++) {
    const a = Math.PI * 0.8 - (k / 12) * Math.PI * 1.6;
    const along = LOOP_REACH + Math.cos(a) * LOOP_RADIUS;
    const across = Math.sin(a) * LOOP_RADIUS * hand;
    points.push({
      ...tip,
      x: tip.x + fx * along - fz * across,
      z: tip.z + fz * along + fx * across,
    });
  }
  return [...points, { ...tip }];
}

export function buildRoad(sites, legs, segments) {
  // ---- the map's line, in artwork pixels
  const traces = sites.slice(0, -1).map((site, i) => {
    const next = sites[i + 1];
    const key = `${site.id}--${next.id}`;
    const points = (legs[key] ?? [site.pin, next.pin]).map(([u, v]) => ({
      x: u * ART_W,
      z: -v * ART_H, // the map's y points down, the ground's z up the page
      u,
      v,
    }));
    const span = points
      .slice(1)
      .reduce((sum, p, n) => sum + Math.hypot(p.x - points[n].x, p.z - points[n].z), 0);
    return { key, km: segments[key].distanceKm, points, span };
  });

  // ---- one scale for all of it, big enough for the shortest leg
  const scale = Math.max(1, MIN_LEG / Math.min(...traces.map((t) => t.span)));
  const grown = traces.map((t) =>
    resample(t.points.map((p) => ({ ...p, x: p.x * scale, z: p.z * scale, q: 0 }))),
  );
  const direction = (a, b) => Math.atan2(b.z - a.z, b.x - a.x);

  // ---- strung together. `q` marks the stops: it is i exactly at stop i
  let line = [];
  grown.forEach((points, i) => {
    const last = points.length - 1;
    points.forEach((p, n) => line.push({ ...p, q: i + n / (last + 1) }));
    const next = grown[i + 1];
    if (!next) return;
    const into = direction(points[Math.max(0, last - 10)], points[last]);
    const out = direction(next[0], next[Math.min(10, next.length - 1)]);
    // curling the way the road leaves, so a mirrored line makes a mirrored road
    const turn = wrap(out - into);
    if (Math.abs(turn) > TURN_BACK)
      line.push(...turningLoop({ ...next[0], q: i + 1 }, into, Math.sign(turn)));
  });
  const end = traces.at(-1).points.at(-1);
  line.push({ ...end, x: end.x * scale, z: end.z * scale, q: sites.length - 1 });

  // straight on past both ends, so there is road to arrive by and to look at
  const extend = (p, heading, far) => ({
    ...p,
    x: p.x + Math.cos(heading) * far,
    z: p.z + Math.sin(heading) * far,
  });
  const inward = direction(line[0], line[Math.min(12, line.length - 1)]);
  const onward = direction(line.at(-13), line.at(-1));
  line = [
    extend(line[0], inward, -(LOOK + LEAD_IN + BEHIND)),
    ...line,
    extend(line.at(-1), onward, BEYOND + 60),
  ];

  const track = resample(round(resample(line), ROUNDING));

  // ---- `s` starts so that the first stop is at LOOK
  const stopIndex = sites.map((_, i) =>
    i === 0
      ? track.findLastIndex((p) => p.q <= 0) // past the straight run in
      : track.findIndex((p) => p.q >= i - 1e-9),
  );
  const start = LOOK - stopIndex[0];
  const count = track.length;
  const stopAt = stopIndex.map((i) => i + start);

  const headings = [];
  for (let i = 0; i < count; i++) {
    const h = direction(track[Math.max(0, i - 1)], track[Math.min(count - 1, i + 1)]);
    headings.push(i ? headings[i - 1] + wrap(h - headings[i - 1]) : h);
  }

  // where the traveller is looking: the average direction of the road just
  // ahead, so tight corners become a steady turn of the head
  const total = [0];
  for (const h of headings) total.push(total.at(-1) + h);
  const gazes = headings.map((_, i) => {
    const to = Math.min(count, i + GAZE);
    return (total[to] - total[i]) / (to - i);
  });

  // how tiring the way is: distance, plus extra for turning
  const efforts = [0];
  for (let i = 1; i < count; i++)
    efforts.push(efforts[i - 1] + 1 + TURN_COST * Math.abs(gazes[i] - gazes[i - 1]));

  const lookup = (get, s) => {
    const q = clamp(s - start, 0, count - 1);
    const i = Math.min(Math.floor(q), count - 2);
    return get(i) + (get(i + 1) - get(i)) * (q - i);
  };
  const at = (s) => [lookup((i) => track[i].x, s), lookup((i) => track[i].z, s)];
  const heading = (s) => lookup((i) => headings[i], s);
  const gaze = (s) => lookup((i) => gazes[i], s);
  const effort = (s) => lookup((i) => efforts[i], s);
  const atEffort = (e) => {
    let [lo, hi] = [0, count - 1];
    while (hi - lo > 1) {
      const mid = (lo + hi) >> 1;
      if (efforts[mid] <= e) lo = mid;
      else hi = mid;
    }
    return start + lo + clamp((e - efforts[lo]) / (efforts[hi] - efforts[lo]), 0, 1);
  };
  const chartAt = (s) => [lookup((i) => track[i].u, s), lookup((i) => track[i].v, s)];
  const beside = (s, off) => {
    const h = heading(s);
    const [x, z] = at(s);
    return [x + Math.sin(h) * off, z - Math.cos(h) * off];
  };

  // ---- stops stand ahead of where the traveller halts, always on the left
  // of the road: a site's panel opens over the right of the screen, so a
  // drawing on the left needs no great slide of the view to stay in sight
  const stops = sites.map((site, index) => {
    const side = LEFT;
    // the spot `off` to the left and LOOK ahead of a halt at `at(s - LOOK)`
    const placed = (s, off) => {
      const h = gaze(s - LOOK);
      const eye = at(s - LOOK);
      const [fx, fz] = [Math.cos(h), Math.sin(h)];
      return {
        s,
        off,
        x: eye[0] + fx * LOOK + fz * side * off,
        z: eye[1] + fz * LOOK - fx * side * off,
        view: { x: eye[0], z: eye[1], fx, fz },
      };
    };
    const clearOf = ({ s, x, z }) => {
      let clear = Infinity;
      for (let d = -LOOK; d < 60; d++) {
        const [rx, rz] = at(s + d);
        clear = Math.min(clear, Math.hypot(x - rx, z - rz));
      }
      return clear;
    };
    // where the road bends left just past it, the drawing steps further out;
    // where it turns hard left, the traveller halts a few steps sooner, so the
    // drawing stands inside the bend. It never stands on the road
    const tries = [];
    for (let back = 0; back <= LOOK / 2; back += 2)
      for (let off = STOP_OFFSET; off <= STOP_OFFSET * 2; off += 1)
        tries.push([Math.max(LOOK, stopAt[index] - back), off]);
    const spot = tries.map((t) => placed(...t)).find((p) => clearOf(p) >= STOP_CLEAR)
      ?? placed(stopAt[index], STOP_OFFSET);
    // one stood further out is drawn bigger, so every drawing looks the same
    // size from its halt
    const scale = Math.hypot(LOOK, spot.off) / Math.hypot(LOOK, STOP_OFFSET);
    const { s, x, z, view } = spot;
    // the legs between stops start and end where the traveller now halts
    stopAt[index] = s;
    return { id: site.id, index, s, side, x, z, scale, view };
  });

  const list = traces.map(({ key, km }, index) => ({
    index,
    key,
    km,
    from: stopAt[index],
    to: stopAt[index + 1],
  }));
  const milestones = list.flatMap((leg) => {
    const step = milestoneStep(leg.km);
    const stones = [];
    for (let km = step; km < leg.km; km += step) {
      const s = leg.from + (km / leg.km) * (leg.to - leg.from);
      // a tight turn can bring the road round to where a stone would stand
      const spot = [MILESTONE_OFFSET, -MILESTONE_OFFSET]
        .map((off) => beside(s, off))
        .find(([x, z]) => {
          for (let d = -80; d <= 80; d++) {
            const [rx, rz] = at(s + d);
            if (Math.hypot(x - rx, z - rz) < 2.7) return false;
          }
          return true;
        });
      if (spot) stones.push({ leg: leg.index, km, s, x: spot[0], z: spot[1] });
    }
    return stones;
  });

  const length = stopAt.at(-1);

  /** The place on the road nearest a point on the map. Where the line runs
   *  back over itself, whichever pass is closer to `near`. */
  const nearest = ([u, v], near) => {
    let best = { s: LOOK, cost: Infinity };
    for (let s = LOOK; s <= length; s++) {
      const [a, b] = chartAt(s);
      const cost = Math.hypot((a - u) * ART_W, (b - v) * ART_H) + Math.abs(s - near) * 0.001;
      if (cost < best.cost) best = { s, cost };
    }
    return best.s;
  };

  return {
    scale,
    length,
    min: -LEAD_IN,
    max: length - LOOK,
    stops,
    legs: list,
    milestones,
    at,
    heading,
    gaze,
    effort,
    atEffort,
    beside,
    chartAt,
    nearest,
  };
}
