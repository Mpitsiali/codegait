import { test } from "node:test";
import assert from "node:assert/strict";
import { createEngine, press, type EngineState } from "./engine.ts";
import { combine } from "./session.ts";

function typeAt(s: EngineState, text: string, t0: number, step = 100): EngineState {
  let t = t0;
  for (const ch of text) {
    s = press(s, ch, t);
    t += step;
  }
  return s;
}

test("combine sums rounds, ignores the break between them, carries the streak", () => {
  const r1 = typeAt(createEngine("abc"), "abc", 0); // 0..200 ms
  const r2 = typeAt(createEngine("de"), "dx", 10_000); // starts after a 10 s break
  const c = combine([r1, r2], 99_999);
  assert.equal(c.keystrokes, 5);
  assert.equal(c.errors, 1);
  assert.equal(c.maxStreak, 4, "streak continues into round 2");
  assert.equal(c.streak, 0);
  assert.equal(c.ms, 200 + (99_999 - 10_000), "unfinished round counts up to now; the break is excluded");
  assert.deepEqual(c.missesByKey, { e: 1 });
  assert.equal(c.log.length, 5);
});
