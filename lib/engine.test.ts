import { test } from "node:test";
import assert from "node:assert/strict";
import { createEngine, finish, needsFixing, press, stats, topMisses, type EngineState } from "./engine.ts";

/** Type a string, one key per 100 ms. "\n" is sent as Enter. */
function typeAll(s: EngineState, text: string, t0 = 0): EngineState {
  let t = t0;
  for (const ch of text) {
    s = press(s, ch === "\n" ? "Enter" : ch, t);
    t += 100;
  }
  return s;
}

test("typing the target correctly finishes with 100% accuracy", () => {
  const s = typeAll(createEngine("let x = 1;"), "let x = 1;");
  assert.notEqual(s.finishedAt, null);
  assert.equal(stats(s, 9999).accuracy, 100);
});

test("forced mode rejects a wrong key and records the miss", () => {
  let s = createEngine("ab", "forced");
  s = press(s, "x", 0);
  assert.equal(s.cursor, 0);
  assert.equal(s.errors, 1);
  assert.deepEqual(topMisses(s), [["a", 1]]);
  s = typeAll(s, "ab", 100);
  assert.notEqual(s.finishedAt, null);
  assert.ok(Math.abs(stats(s, 0).accuracy - 66.67) < 0.01);
});

test("natural mode accepts a wrong key, but only finishes once it is fixed", () => {
  let s = createEngine("ab");
  s = press(s, "x", 0);
  s = press(s, "b", 100);
  assert.equal(s.cursor, 2);
  assert.equal(s.finishedAt, null); // 'x' is still wrong
  s = press(press(s, "Backspace", 200), "Backspace", 300);
  assert.equal(s.cursor, 0);
  s = typeAll(s, "ab", 400);
  assert.notEqual(s.finishedAt, null);
});

test("indentation is filled in automatically after Enter", () => {
  let s = typeAll(createEngine("if x:\n    y"), "if x:\n");
  assert.equal(s.cursor, 10); // skipped the 4 spaces
  s = press(s, "Backspace", 0);
  assert.equal(s.cursor, 5); // back onto the newline, not into the spaces
});

test("WPM counts 5 correct characters as one word", () => {
  let s = createEngine("abcde");
  for (const [ch, t] of [["a", 0], ["b", 1000], ["c", 2000], ["d", 3000], ["e", 6000]] as const) {
    s = press(s, ch, t);
  }
  assert.equal(stats(s, 6000).wpm, 10); // 1 word in 0.1 minutes
});

test("non-character keys are ignored", () => {
  const s = createEngine("a");
  assert.equal(press(s, "Shift", 0), s);
  assert.equal(press(s, "ArrowLeft", 0), s);
});

test("logs every keystroke and tracks the correct-key streak", () => {
  let s = createEngine("abc");
  s = press(s, "a", 0);
  s = press(s, "b", 100);
  s = press(s, "x", 200); // natural mode: goes in wrong
  assert.equal(s.streak, 0);
  assert.equal(s.maxStreak, 2);
  assert.deepEqual(
    s.log.map((e) => [e.key, e.ok]),
    [["a", true], ["b", true], ["c", false]],
  );
  s = press(s, "Backspace", 300);
  assert.equal(s.log.length, 3, "Backspace is not logged");
});

test("finish ends a run early and is idempotent", () => {
  let s = press(createEngine("abcdef"), "a", 1000);
  s = finish(s, 5000);
  assert.equal(s.finishedAt, 5000);
  assert.equal(finish(s, 9000).finishedAt, 5000);
  assert.equal(press(s, "b", 6000), s, "no input after finish");
});

test("natural mode: typed to the end with a mistake needs fixing, then finishes", () => {
  let s = typeAll(createEngine("ab"), "ax");
  assert.equal(s.finishedAt, null);
  assert.equal(needsFixing(s), true);
  assert.equal(press(s, "b", 999), s, "extra keys at the end are ignored");
  s = press(s, "Backspace", 1000);
  assert.equal(needsFixing(s), false);
  s = press(s, "b", 1100);
  assert.notEqual(s.finishedAt, null);
  assert.equal(needsFixing(s), false);
});
