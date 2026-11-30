// Shared by the pin cards and the cinematic tour: the id of the duotone
// filter RoutePins defines, and the browser-side crop of each icon.
export const DUOTONE_ID = "map-pin-icon-duotone";

// ---------- icon trimming ----------
//
// the artwork files carry uneven transparent margins (some have a fifth of
// their height empty), which left each drawing floating at a different
// distance inside its card. Each icon is cropped to its visible pixels once,
// in the browser, and the cropped copy is what the card shows.

export const trimmed = new Map(); // src -> cropped object URL, or the src on failure

/** The cropped copy of an icon if it's ready, else the original. */
export const trimmedIconSrc = (src) => trimmed.get(src) ?? src;

const pending = new Map(); // src -> Promise

export function trimIcon(src) {
  if (trimmed.has(src)) return Promise.resolve(trimmed.get(src));
  if (pending.has(src)) return pending.get(src);

  const job = new Promise((resolve) => {
    const done = (url) => {
      trimmed.set(src, url);
      pending.delete(src);
      resolve(url);
    };
    const img = new Image();
    img.onerror = () => done(src);
    img.onload = () => {
      try {
        const { naturalWidth: w, naturalHeight: h } = img;
        const canvas = document.createElement("canvas");
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext("2d", { willReadFrequently: true });
        ctx.drawImage(img, 0, 0);
        const { data } = ctx.getImageData(0, 0, w, h);

        let top = h, left = w, right = -1, bottom = -1;
        for (let y = 0; y < h; y++) {
          for (let x = 0; x < w; x++) {
            if (data[(y * w + x) * 4 + 3] > 12) {
              if (x < left) left = x;
              if (x > right) right = x;
              if (y < top) top = y;
              if (y > bottom) bottom = y;
            }
          }
        }
        if (right < left) return done(src);

        const cw = right - left + 1;
        const ch = bottom - top + 1;
        const out = document.createElement("canvas");
        out.width = cw;
        out.height = ch;
        out.getContext("2d").drawImage(img, left, top, cw, ch, 0, 0, cw, ch);
        out.toBlob((blob) => done(blob ? URL.createObjectURL(blob) : src));
      } catch {
        done(src);
      }
    };
    img.src = src;
  });
  pending.set(src, job);
  return job;
}
