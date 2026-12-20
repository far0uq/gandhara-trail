// repeatable randomness, so every wobble and tree is where it was last time
export const hash = (n) => {
  const x = Math.sin(n * 127.1 + 11.7) * 43758.5453;
  return x - Math.floor(x);
};

/** Smooth noise from -1 to 1; `k` picks an independent strand. */
export const noise = (x, k = 0) => {
  const i = Math.floor(x);
  const f = x - i;
  const u = f * f * (3 - 2 * f);
  return (hash(i + k * 57) * (1 - u) + hash(i + 1 + k * 57) * u) * 2 - 1;
};
