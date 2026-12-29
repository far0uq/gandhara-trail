// How the film's pieces move, as pure functions of time.

const clamp01 = (x) => Math.min(1, Math.max(0, x));
export const smooth = (x) => {
  const t = clamp01(x);
  return t * t * (3 - 2 * t);
};

/** How far in something is, `at` seconds into its shot, over `over` seconds. */
export const shown = (t, at, over = 0.45) => smooth((t - at) / over);

/** Comes up into place: faded in, risen a little. */
export const rise = (k, by = 14) => ({ opacity: k, transform: `translateY(${(1 - k) * by}px)` });
