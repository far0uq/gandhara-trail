// where a passage starts, down its window (the faint part), and how far up
// its last line comes to rest
const START = 0.62;
const REST = 0.55;
// it has finished rising by this much of its time, and is read standing still
const DONE = 0.8;

/**
 * How far down its window (`H` tall) a passage `T` tall sits, `ratio` of the
 * way through its time: it rises steadily from low in the window, where the
 * words come up faint, until either its first line reaches the top or its
 * last line is well up in the clear part, then holds there.
 */
export function crawlAt(ratio, H, T) {
  const start = H * START;
  const end = Math.min(0, H * REST - T);
  const p = Math.min(1, Math.max(0, ratio / DONE));
  return start + (end - start) * p;
}
