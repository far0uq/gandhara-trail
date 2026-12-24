import { test } from "node:test";
import assert from "node:assert/strict";
import { CREAM, CREAM_RGB } from "./theme.js";
import { PAPER } from "./road/pen.js";

test("the cream is one colour, read the same everywhere", () => {
  assert.match(CREAM, /^#[0-9a-f]{6}$/);
  assert.equal(PAPER, CREAM);
  assert.deepEqual(CREAM_RGB, [255, 254, 250]);
});
