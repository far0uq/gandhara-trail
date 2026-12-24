/**
 * The paper everything is drawn on: the page, the cards, the hazes behind the
 * chrome, the 3D road's ground. Change it here and it changes everywhere; the
 * CSS reads it as var(--cream), set from this on start (main.jsx).
 */
export const CREAM = "#fffefa";

/** CREAM as [r, g, b]. */
export const CREAM_RGB = [1, 3, 5].map((i) => parseInt(CREAM.slice(i, i + 2), 16));
