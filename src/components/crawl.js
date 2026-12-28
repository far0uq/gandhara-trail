// how long the passage takes to rise one line's height
export const MS_PER_LINE = 3000;

/**
 * How far down its window (`H` tall) a passage `T` tall sits `ratio` of the
 * way through its time. The window fades at top and foot; the passage starts
 * just below it and rises at one steady speed, the lines all moving together,
 * so each fades in from the foot, is read crossing the clear middle and fades
 * out at the top. It never stops: its time is up just as the last line has
 * gone out of the top, and the tour moves on.
 */
export function crawlAt(ratio, H, T) {
  const t = Math.min(1, Math.max(0, ratio));
  return H - t * (H + T);
}

/** How long a passage `T` tall takes through a window `H` tall, set `lineH` to a line. */
export function crawlMs(H, T, lineH) {
  return ((H + T) / lineH) * MS_PER_LINE;
}
