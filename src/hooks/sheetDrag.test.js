import assert from "node:assert/strict";
import test from "node:test";
import { closes, dragAxis, held } from "./sheetDrag.js";

test("a small wobble decides nothing yet", () => {
  assert.equal(dragAxis(4, 3, { down: true }), null);
});

test("rightward is a swipe to close, from anywhere", () => {
  assert.equal(dragAxis(30, 6, { down: false }), "x");
});

test("leftward or upward is left to the page", () => {
  assert.equal(dragAxis(-30, 4, { down: true }), "none");
  assert.equal(dragAxis(3, -30, { down: true }), "none");
});

test("downward pulls the sheet only from its handle", () => {
  assert.equal(dragAxis(3, 30, { down: true }), "y");
  assert.equal(dragAxis(3, 30, { down: false }), "none");
});

test("the sheet follows the finger, and never the wrong way", () => {
  assert.deepEqual(held("x", 50, 20), [50, 0]);
  assert.deepEqual(held("y", 20, 60), [0, 60]);
  assert.deepEqual(held("x", -40, 0), [0, 0]);
  assert.deepEqual(held("y", 0, -40), [0, 0]);
});

test("far enough or fast enough lets go; a short slow pull springs back", () => {
  assert.equal(closes(120, 0.1), true);
  assert.equal(closes(30, 0.9), true);
  assert.equal(closes(30, 0.1), false);
});

test("on the photos, a pull down still takes the sheet, but sideways is the photos' own", () => {
  assert.equal(dragAxis(3, 30, { down: true, photos: true }), "y");
  assert.equal(dragAxis(30, 6, { down: true, photos: true }), "none");
  assert.equal(dragAxis(-30, 6, { down: true, photos: true }), "none");
});

test("a sheet that only pulls down leaves a sideways swipe to the page", () => {
  assert.equal(dragAxis(40, 5, { down: true, sideways: false }), "none");
  assert.equal(dragAxis(5, 40, { down: true, sideways: false }), "y");
});
