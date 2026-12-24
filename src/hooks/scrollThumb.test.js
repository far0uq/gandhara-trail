import { test } from "node:test";
import assert from "node:assert/strict";
import { thumbFor, scrollForDrag } from "./scrollThumb.js";

test("nothing to scroll, no thumb", () => {
  assert.equal(thumbFor({ scrollTop: 0, scrollHeight: 500, clientHeight: 500 }, 480), null);
});
test("the thumb is the share of the card in view, and moves with the scroll", () => {
  const top = thumbFor({ scrollTop: 0, scrollHeight: 1000, clientHeight: 500 }, 400);
  assert.deepEqual(top, { size: 200, offset: 0 });
  const end = thumbFor({ scrollTop: 500, scrollHeight: 1000, clientHeight: 500 }, 400);
  assert.deepEqual(end, { size: 200, offset: 200 });
});
test("a long card's thumb never gets too small to grab", () => {
  const t = thumbFor({ scrollTop: 9500, scrollHeight: 10000, clientHeight: 500 }, 400);
  assert.equal(t.size, 40);
  assert.equal(t.offset, 360);
});
test("dragging the thumb along its track scrolls the card in proportion", () => {
  const box = { scrollHeight: 1000, clientHeight: 500 };
  // the thumb (200 of a 400 track) can travel 200px for 500px of scroll
  assert.equal(scrollForDrag(box, 400, 100), 250);
  assert.equal(scrollForDrag(box, 400, -20), -50);
});
