// Prepares a site drawing for the road: trimmed, its square crop torn away,
// with a pencil version to see from afar and a brush to ink it in.
import { clamp } from "./camera.js";
import { noise } from "./noise.js";
import { PAPER } from "./pen.js";

const SIZE = 640;
const STROKES = 22;

const layer = () => {
  const canvas = document.createElement("canvas");
  canvas.width = SIZE;
  canvas.height = SIZE;
  return canvas;
};

function boundsOf(data) {
  let [x0, y0, x1, y1] = [SIZE, SIZE, 0, 0];
  for (let i = 3; i < data.length; i += 4) {
    if (data[i] <= 20) continue;
    const q = (i - 3) / 4;
    const x = q % SIZE;
    const y = Math.floor(q / SIZE);
    x0 = Math.min(x0, x);
    x1 = Math.max(x1, x);
    y0 = Math.min(y0, y);
    y1 = Math.max(y1, y);
  }
  return [x0, y0, x1 - x0, y1 - y0];
}

/** A ragged, soft-edged shape over the drawing's bounds. */
function tornEdge([x, y, w, h]) {
  const canvas = layer();
  const ctx = canvas.getContext("2d");
  const squash = (v) => Math.sign(v) * Math.abs(v) ** 0.62;
  ctx.filter = "blur(5px)";
  ctx.beginPath();
  for (let i = 0; i <= 90; i++) {
    const a = (i / 90) * Math.PI * 2;
    const edge = 0.955 + noise((i % 90) * 0.6, 12) * 0.045;
    ctx.lineTo(
      x + w / 2 + squash(Math.cos(a)) * (w / 2) * edge,
      y + h / 2 + squash(Math.sin(a)) * (h / 2) * edge,
    );
  }
  ctx.fill();
  return canvas;
}

function prepare(img) {
  const ink = layer();
  const ictx = ink.getContext("2d", { willReadFrequently: true });
  const fit = SIZE / Math.max(img.naturalWidth, img.naturalHeight);
  ictx.imageSmoothingQuality = "high";
  ictx.drawImage(img, 0, 0, img.naturalWidth * fit, img.naturalHeight * fit);
  const { data } = ictx.getImageData(0, 0, SIZE, SIZE);
  const box = boundsOf(data);
  const edge = tornEdge(box);

  // the drawing's dark lines only, in grainy graphite
  const pencil = layer();
  const pctx = pencil.getContext("2d");
  const lines = pctx.createImageData(SIZE, SIZE);
  for (let i = 0; i < data.length; i += 4) {
    const light = data[i] * 0.3 + data[i + 1] * 0.6 + data[i + 2] * 0.1;
    if (data[i + 3] < 90 || light > 62) continue;
    lines.data[i] = 96;
    lines.data[i + 1] = 80;
    lines.data[i + 2] = 70;
    lines.data[i + 3] = 110 + Math.random() * 120;
  }
  pctx.putImageData(lines, 0, 0);

  for (const ctx of [ictx, pctx]) {
    ctx.globalCompositeOperation = "destination-in";
    ctx.drawImage(edge, 0, 0);
  }

  const paper = layer();
  const bctx = paper.getContext("2d");
  bctx.drawImage(edge, 0, 0);
  bctx.globalCompositeOperation = "source-in";
  bctx.fillStyle = PAPER;
  bctx.fillRect(0, 0, SIZE, SIZE);

  return { paper, pencil, ink, box, wet: layer(), amount: -1 };
}

const cache = new Map();

/** Resolves to the prepared drawing, or null if it can't be loaded. */
export function loadArt(src) {
  if (!cache.has(src))
    cache.set(
      src,
      new Promise((resolve) => {
        const img = new Image();
        img.onerror = () => {
          cache.delete(src); // so coming back later tries again
          resolve(null);
        };
        img.onload = () => {
          try {
            resolve(prepare(img));
          } catch {
            resolve(null);
          }
        };
        img.src = src;
      }),
    );
  return cache.get(src);
}

/** The drawing brushed in by `amount` (0 to 1), in diagonal strokes. */
export function brushIn(art, amount) {
  if (amount >= 1) return art.ink;
  if (Math.abs(amount - art.amount) < 0.004) return art.wet;
  art.amount = amount;
  return brushOnto(art.wet, art.ink, amount);
}

/**
 * Paints `source` into `wet` (any size) through `amount` (0-1) of the
 * diagonal brush strokes, as a drawing is inked in.
 */
export function brushOnto(wet, source, amount) {
  const ctx = wet.getContext("2d");
  const k = wet.width / SIZE;
  ctx.globalCompositeOperation = "source-over";
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, wet.width, wet.height);
  ctx.setTransform(k, 0, 0, wet.height / SIZE, 0, 0);
  ctx.lineCap = "round";
  ctx.lineWidth = 58;
  const laid = amount * STROKES;
  for (let i = 0; i < laid; i++) {
    const part = clamp(laid - i);
    const x = -SIZE + (i / STROKES) * SIZE * 2.15;
    const ends = [[x, SIZE * 0.98], [x + SIZE, -10]];
    const [a, b] = i % 2 ? ends.toReversed() : ends;
    ctx.beginPath();
    ctx.moveTo(a[0], a[1]);
    ctx.quadraticCurveTo(
      a[0] + ((b[0] - a[0]) * part) / 2 + noise(i * 2.3) * 26,
      a[1] + ((b[1] - a[1]) * part) / 2,
      a[0] + (b[0] - a[0]) * part,
      a[1] + (b[1] - a[1]) * part,
    );
    ctx.stroke();
  }
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalCompositeOperation = "source-in";
  ctx.drawImage(source, 0, 0, wet.width, wet.height);
  ctx.globalCompositeOperation = "source-over";
  // so a copy of it on the graphics card knows to take it again
  wet.version = (wet.version ?? 0) + 1;
  return wet;
}
