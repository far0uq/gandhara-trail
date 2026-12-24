import { test } from "node:test";
import assert from "node:assert/strict";
import { inFocus, blurCopies } from "./focus.js";

test("far off a stone's words are out of sight, close by they're sharp", () => {
  assert.equal(inFocus(110).clear, 0);
  assert.equal(inFocus(40).clear, 1);
  assert.equal(inFocus(40).blur, 0);
});
test("on the way in they clear up and sharpen together, never jumping", () => {
  let last = inFocus(100);
  for (let z = 99; z >= 40; z -= 1) {
    const now = inFocus(z);
    assert.ok(now.clear >= last.clear, `clearer at ${z}`);
    assert.ok(now.blur <= last.blur, `sharper at ${z}`);
    assert.ok(now.clear - last.clear < 0.06, `no jump at ${z}`);
    last = now;
  }
});
test("the blur's copies add up to the words' own strength", () => {
  const copies = blurCopies(0.6, 3);
  const through = 1 - copies.reduce((left, c) => left * (1 - c.alpha), 1);
  assert.ok(Math.abs(through - 0.6) < 1e-9);
  assert.ok(copies.some((c) => c.dx !== 0 || c.dy !== 0));
});
test("with no blur it's the words drawn once, where they are", () => {
  assert.deepEqual(blurCopies(0.8, 0), [{ dx: 0, dy: 0, alpha: 0.8 }]);
});
