// How scrolling, dragging and jumping become movement along the road.
import { LOOK } from "./path.js";

const PX_PER_UNIT = 8;
const LINE_PX = 24;

export const clampPos = (road, pos) => Math.max(road.min, Math.min(road.max, pos));

/** Wheels report pixels, lines or pages depending on browser and mouse. */
export function wheelToUnits({ deltaY, deltaMode }, viewH) {
  const px = deltaMode === 1 ? LINE_PX : deltaMode === 2 ? viewH : 1;
  return (deltaY * px) / PX_PER_UNIT;
}

/** One frame's glide towards a target; never passes it, however long the frame. */
export const ease = (pos, target, dt) =>
  pos + (target - pos) * (1 - Math.exp(-dt * 4.5));

export const tripMs = (distance) =>
  Math.min(2400, 600 + Math.abs(distance) * 3);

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
