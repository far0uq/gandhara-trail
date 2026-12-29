// SPIKE: the angle each site's model is first seen from: `yaw` turns the
// model about its middle, `pitch` is how far above it the camera looks down
// from (radians). Every model leans right: whatever way in it has - its
// door, its stair, its gate - is on the face toward the right of the screen.
// Most are built facing +z, so one turn serves them; the rest say their own.

// turns a model's +z face to the right of the screen, from the camera's
// place a little round to the left (AZIMUTH in viewer.js)
const RIGHT = 0.4;
// a model's way in at angle `a` (from +z, toward +x), turned to the right
const toRight = (a) => RIGHT - a;

export const VIEWS = {
  "taxila-museum": { yaw: RIGHT, pitch: 0.72 },
  dharmarajika: { yaw: RIGHT, pitch: 0.7 },
  julian: { yaw: 0, pitch: 0.82 },
  "bhamala-stupa": { yaw: RIGHT, pitch: 0.62 },
  "gurudwara-sri-panja-sahib": { yaw: RIGHT, pitch: 0.6 },
  "hund-museum": { yaw: RIGHT, pitch: 0.92 },
  "aziz-dheri": { yaw: 0, pitch: 0.88 },
  "peshawar-museum": { yaw: RIGHT, pitch: 0.72 },
  "gor-ghatri": { yaw: RIGHT, pitch: 0.85 },
  // the road runs through its arch, square to the bridge
  "khyber-pass": { yaw: toRight(Math.atan2(-0.42, 0.91)), pitch: 0.55 },
  "shapola-stupa": { yaw: 0, pitch: 0.5 },
  "takht-i-bahi": { yaw: RIGHT, pitch: 0.75 },
  // its kerb is open where the path comes in, at an eighth of a turn
  "ashoka-rock-edicts": { yaw: toRight(Math.PI / 4), pitch: 0.75 },
  "jamal-ghari": { yaw: RIGHT, pitch: 0.8 },
  "baziri-barikot": { yaw: -0.7, pitch: 0.7 },
  "ghaznavi-mosque": { yaw: RIGHT, pitch: 0.55 },
  "saidu-stupa": { yaw: RIGHT, pitch: 0.75 },
  "swat-museum": { yaw: RIGHT, pitch: 0.65 },
  "amluk-dara-stupa": { yaw: RIGHT, pitch: 0.7 },
};

/** How site `id` is first seen. */
export const viewOf = (id) => ({ yaw: 0, pitch: 0.62, ...VIEWS[id] });
