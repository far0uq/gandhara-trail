// the photos decoded ahead, the latest last: held, so the browser keeps them
// ready to paint, but only a few, so a phone's memory isn't spent on them all
const WARM = 8;
const warm = new Map();

/**
 * Gets `src` decoded before it's shown (the next picture along, the next
 * site's first), so it paints at once instead of flashing in blank.
 */
export default function warmPhoto(src) {
  if (!src || typeof Image === "undefined") return;
  const had = warm.get(src);
  warm.delete(src);
  if (had) {
    warm.set(src, had);
    return;
  }
  const img = new Image();
  img.src = src;
  img.decode?.().catch(() => {});
  warm.set(src, img);
  if (warm.size > WARM) warm.delete(warm.keys().next().value);
}
