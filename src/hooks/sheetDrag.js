// how far a finger moves before its drag means anything
const SLOP = 10;
// how far, or how fast (px per ms), a pull must go to let the sheet go
const FAR = 90;
const FAST = 0.5;

/**
 * What a drag on a phone's card is, once it has moved: "x" a swipe right to
 * close, "y" a pull down (only from the handle, `down`, since below it the
 * card scrolls), "none" anything else, left to the page; null while it's
 * still too small to say.
 */
export function dragAxis(dx, dy, { down }) {
  if (Math.hypot(dx, dy) < SLOP) return null;
  if (dx > Math.abs(dy)) return "x";
  if (down && dy > Math.abs(dx)) return "y";
  return "none";
}

/** Where the sheet sits under the finger: along its axis, only the closing way. */
export function held(axis, dx, dy) {
  return axis === "x" ? [Math.max(0, dx), 0] : axis === "y" ? [0, Math.max(0, dy)] : [0, 0];
}

/** Whether a pull of `d` px at `speed` px/ms closes the sheet. */
export function closes(d, speed) {
  return d > FAR || speed > FAST;
}
