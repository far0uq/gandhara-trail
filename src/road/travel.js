// How scrolling, dragging and jumping become movement along the road.
// Travel is measured in effort rather than distance, so going round a tight
// turn takes as long as the turn needs.
import { LOOK } from "./path.js";

const PX_PER_UNIT = 8;
const LINE_PX = 24;

// further than this in one go and the journey is cut short: the traveller sets
// off, the paper closes over the view on the move, and it opens again on the
// last stretch
const WALK = 260;
const WALK_BACK = 40;
const APPROACH = 70;
const SET_OFF = 58;
const STEP_BACK = 30;

// how long the paper takes to clear
const CLEAR_MS = 650;
// opening a route, the walk in from where the road appears to the first stop
export const OPENING_MS = 2600;

export const clampPos = (road, pos) => Math.max(road.min, Math.min(road.max, pos));

/** Wheels report pixels, lines or pages depending on browser and mouse. */
export function wheelToUnits({ deltaY, deltaMode }, viewH) {
  const px = deltaMode === 1 ? LINE_PX : deltaMode === 2 ? viewH : 1;
  return (deltaY * px) / PX_PER_UNIT;
}

/** One frame's glide towards a target; never passes it, however long the frame. */
export const ease = (pos, target, dt) =>
  pos + (target - pos) * (1 - Math.exp(-dt * 4.5));

/**
 * How far along a trip is, `k` of the way through its time: away from a
 * standstill, then a long, soft landing with no braking left at the end.
 */
export const arrive = (k) => 1 - (1 - k) ** 3 * (1 + 3 * k);

/** The same landing for a trip already moving, as one is out of a cut. */
export const land = (k) => 1 - (1 - k) ** 3;

/** Where a push of so much effort leads. */
export const nudged = (road, pos, effort) =>
  clampPos(road, road.atEffort(road.effort(pos) + effort));

/**
 * How to get from one place to another, arriving after `ms`. A plain walk
 * goes `from` here `to` there in `walkMs`. A `cut` first walks to `leaveTo`
 * in `leaveMs`, the view closing over the last `closeMs` of it, and comes out
 * again at `from`. `quick` is for places picked on the map, where the point
 * is to be there; `opening` the slow walk in when a route is first opened.
 */
export function planTrip(road, pos, to, { quick = false, opening = false } = {}) {
  if (opening)
    return { cut: false, from: pos, to, walkMs: OPENING_MS, clearMs: CLEAR_MS, ms: OPENING_MS };
  const here = road.effort(pos);
  const effort = road.effort(to) - here;
  if (effort > WALK || effort < -WALK_BACK) {
    const reach = quick ? 46 : APPROACH;
    const from = Math.max(road.min, road.atEffort(road.effort(to) - reach));
    const walkMs = from === to ? 200 : quick ? 1000 : 1600;
    const closeMs = quick ? 180 : 450;
    const leaveMs = quick ? closeMs : effort > 0 ? 1300 : 900;
    const setOff = quick ? 0 : effort > 0 ? SET_OFF : -STEP_BACK;
    return {
      cut: true,
      leaveTo: clampPos(road, road.atEffort(here + setOff)),
      leaveMs,
      closeMs,
      from,
      to,
      walkMs,
      clearMs: quick ? 420 : CLEAR_MS,
      ms: leaveMs + walkMs,
    };
  }
  const walkMs = quick
    ? 450 + Math.abs(effort) * 4
    : 500 + Math.abs(effort) * 9;
  return { cut: false, from: pos, to, walkMs, clearMs: CLEAR_MS, ms: walkMs };
}

/**
 * Where the map shows the traveller, `elapsed` ms into a trip: it glides the
 * whole way from `start`, even while the view itself is cutting ahead.
 */
export function tripOnMap(road, start, { to, ms }, elapsed) {
  const k = Math.min(1, elapsed / ms);
  if (k === 1) return to;
  const a = road.effort(start);
  return road.atEffort(a + (road.effort(to) - a) * arrive(k));
}

/** The stop the traveller is at, or closest to. */
export function nearestStop(road, pos) {
  const gap = (stop) => Math.abs(road.effort(stop.s - LOOK) - road.effort(pos));
  return road.stops.reduce((a, b) => (gap(b) < gap(a) ? b : a)).index;
}

// how near a stop's halt counts as being there, and how little a frame can
// move for the traveller to have stopped
const THERE = 1;
const STILL = 0.05;

/** The stop the traveller has come to a halt at, from `was` a frame ago. */
export function arrivedAt(road, pos, was) {
  if (Math.abs(pos - was) > STILL) return null;
  const stop = road.stops.find((s) => Math.abs(s.s - LOOK - pos) <= THERE);
  return stop ? stop.index : null;
}

/** The next stop in a direction, from wherever the traveller is. */
export function neighbourStop(road, pos, dir) {
  const halts = road.stops.map((stop) => stop.s - LOOK);
  const slack = 2;
  if (dir > 0) {
    const next = halts.findIndex((halt) => halt > pos + slack);
    return next < 0 ? halts.length - 1 : next;
  }
  return Math.max(0, halts.findLastIndex((halt) => halt < pos - slack));
}
