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

/** How long the paper takes to close over the view, and to clear. */
export const CLOSE_MS = 380;
export const CLEAR_MS = 800;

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
 */
export function planTrip(road, pos, to) {
  const effort = road.effort(to) - road.effort(pos);
  if (effort > WALK || effort < -WALK_BACK) {
    const from = Math.max(road.min, road.atEffort(road.effort(to) - APPROACH));
    const walkMs = from < to ? 1700 : 200;
    return {
      cut: true,
      from,
      to,
      walkMs,
      ms: CLOSE_MS + walkMs,
    };
  }
  const walkMs = 700 + Math.abs(effort) * 14;
  return { cut: false, from: pos, to, walkMs, ms: walkMs };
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
