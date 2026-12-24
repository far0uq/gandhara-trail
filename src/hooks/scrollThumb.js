// the thumb never gets shorter than this, so it can always be grabbed
const MIN_THUMB = 40;

/**
 * Where a scroller's thumb sits in a track `track` px long: its size is the
 * share of the content in view, and it travels the rest of the track as the
 * content scrolls. Null when there's nothing to scroll.
 */
export function thumbFor({ scrollTop, scrollHeight, clientHeight }, track) {
  const spare = scrollHeight - clientHeight;
  if (spare <= 1 || track <= 0) return null;
  const size = Math.min(track, Math.max(MIN_THUMB, (track * clientHeight) / scrollHeight));
  const offset = ((track - size) * Math.min(spare, Math.max(0, scrollTop))) / spare;
  return { size, offset };
}

/** How far to scroll the content for the thumb dragged `dy` px along its track. */
export function scrollForDrag({ scrollHeight, clientHeight }, track, dy) {
  const thumb = thumbFor({ scrollTop: 0, scrollHeight, clientHeight }, track);
  if (!thumb) return 0;
  return (dy * (scrollHeight - clientHeight)) / (track - thumb.size || 1);
}
