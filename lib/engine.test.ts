import { test } from "node:test";
import assert from "node:assert/strict";
import { createEngine, finish, isAuto, press, shiftClock, type EngineState } from "./engine.ts";

/** Type a string, one key per 100 ms. "\n" is sent as Enter. */
function typeAll(s: EngineState, text: string, t0 = 0): EngineState {
  let t = t0;
  for (const ch of text) {
    s = press(s, ch === "\n" ? "Enter" : ch, t);
    t += 100;
  }
  return s;
}

test("typing the target correctly finishes", () => {
  const s = typeAll(createEngine("let x = 1;"), "let x = 1;");
  assert.equal(s.finishedAt, 900);
  assert.equal(s.errors, 0);
});

test("a wrong key is rejected, counted, and resets the streak", () => {
  let s = typeAll(createEngine("abc"), "ab");
  s = press(s, "x", 300);
  assert.equal(s.cursor, 2, "cursor did not move");
  assert.equal(s.errors, 1);
  assert.equal(s.streak, 0);
  assert.equal(s.maxStreak, 2);
  assert.deepEqual(s.missesByKey, { c: 1 });
  assert.deepEqual(
    s.log.map((e) => [e.key, e.ok]),
    [["a", true], ["b", true], ["c", false]],
  );
  s = press(s, "c", 400);
  assert.equal(s.finishedAt, 400);
});

test("leading indentation is filled in after Enter", () => {
  const s = typeAll(createEngine("if x:\n    y\n\tz"), "if x:\ny\nz");
  assert.notEqual(s.finishedAt, null);
  assert.equal(s.errors, 0);
});

test("tabs anywhere and characters a keyboard can't type are filled in", () => {
  const target = 'name\t= "café" 🚀;';
  assert.equal(isAuto(target, 4), true, "mid-line tab");
  assert.equal(isAuto(target, 11), true, "é");
  assert.equal(isAuto(target, 7), false, "plain quote");
  const s = typeAll(createEngine(target), 'name= "caf" ;');
  assert.notEqual(s.finishedAt, null);
  assert.equal(s.errors, 0);
});

test("a space inside a line is typed, not auto", () => {
  assert.equal(isAuto("a b", 1), false);
  assert.equal(isAuto("  a", 1), true);
});

test("non-character keys are ignored", () => {
  const s0 = createEngine("ab");
  for (const k of ["Shift", "Backspace", "ArrowLeft", "Tab", "CapsLock"]) {
    assert.equal(press(s0, k, 0), s0, k);
  }
});

test("finish ends a run early; shiftClock moves the start for pauses", () => {
  let s = press(createEngine("abcdef"), "a", 1000);
  assert.equal(shiftClock(s, 500).startedAt, 1500);
  s = finish(s, 5000);
  assert.equal(s.finishedAt, 5000);
  assert.equal(finish(s, 9000).finishedAt, 5000);
  assert.equal(press(s, "b", 6000), s, "no input after finish");
  assert.equal(shiftClock(s, 500), s, "finished runs don't shift");
});
