// How scrolling, dragging and jumping become movement along the road.
// Travel is measured in effort rather than distance, so going round a tight
// turn takes as long as the turn needs.
import { LOOK } from "./path.js";

const PX_PER_UNIT = 8;
const LINE_PX = 24;

// further than this in one go and the journey is cut short: the paper closes
// over the view, and opens again on the last stretch
const WALK = 260;
const WALK_BACK = 40;
const APPROACH = 46;

// how long the paper takes to close over the view, and to clear
const CLOSE_MS = 380;
const CLEAR_MS = 800;

export const clampPos = (road, pos) => Math.max(road.min, Math.min(road.max, pos));

/** Wheels report pixels, lines or pages depending on browser and mouse. */
export function wheelToUnits({ deltaY, deltaMode }, viewH) {
  const px = deltaMode === 1 ? LINE_PX : deltaMode === 2 ? viewH : 1;
  return (deltaY * px) / PX_PER_UNIT;
}

/** One frame's glide towards a target; never passes it, however long the frame. */
export const ease = (pos, target, dt) =>
  pos + (target - pos) * (1 - Math.exp(-dt * 4.5));

/** Where a push of so much effort leads. */
export const nudged = (road, pos, effort) =>
  clampPos(road, road.atEffort(road.effort(pos) + effort));

/**
 * How to get from one place to another: `from` is where the walk starts
 * (short of the destination after a cut) and `ms` the time until arrival.
 * `quick` is for places picked on the map, where the point is to be there.
 */
export function planTrip(road, pos, to, { quick = false } = {}) {
  const effort = road.effort(to) - road.effort(pos);
  if (effort > WALK || effort < -WALK_BACK) {
    const from = Math.max(road.min, road.atEffort(road.effort(to) - APPROACH));
    const walkMs = from === to ? 200 : quick ? 650 : 1700;
    const closeMs = quick ? 180 : CLOSE_MS;
    const clearMs = quick ? 420 : CLEAR_MS;
    return { cut: true, from, to, walkMs, closeMs, clearMs, ms: closeMs + walkMs };
  }
  const walkMs = quick
    ? 300 + Math.abs(effort) * 3.5
    : 700 + Math.abs(effort) * 14;
  return { cut: false, from: pos, to, walkMs, clearMs: CLEAR_MS, ms: walkMs };
}

/** The stop the traveller is at, or closest to. */
export function nearestStop(road, pos) {
  const gap = (stop) => Math.abs(road.effort(stop.s - LOOK) - road.effort(pos));
  return road.stops.reduce((a, b) => (gap(b) < gap(a) ? b : a)).index;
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
