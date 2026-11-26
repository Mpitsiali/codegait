import { test } from "node:test";
import assert from "node:assert/strict";
import type { KeyEvent } from "./engine.ts";
import {
  ACHIEVEMENTS,
  comboProgress,
  dayStreak,
  keyLatency,
  keyPoints,
  levelFor,
  multiplier,
  score,
  stars,
  wpmSeries,
  xpToNext,
} from "./game.ts";
import { fingerIndex, keyFor } from "./keyboard.ts";

const ok = (t: number, key = "a"): KeyEvent => ({ t, key, ok: true });
const miss = (t: number, key = "a"): KeyEvent => ({ t, key, ok: false });

test("multiplier steps up with the streak", () => {
  assert.deepEqual([0, 14, 15, 39, 40, 80, 500].map(multiplier), [1, 1, 2, 2, 3, 4, 4]);
  assert.equal(comboProgress(0), 0);
  assert.equal(comboProgress(15), 0);
  assert.equal(comboProgress(500), 1);
});

test("key points reward streaks, a miss resets the multiplier", () => {
  const clean = Array.from({ length: 20 }, (_, i) => ok(i));
  // 14 keys at x1, 6 keys at x2
  assert.equal(keyPoints(clean), 14 * 10 + 6 * 20);
  const broken = [...clean.slice(0, 15), miss(15), ...clean.slice(0, 5)];
  assert.equal(keyPoints(broken), 14 * 10 + 1 * 20 + 5 * 10);
});

test("score adds up to +20% for accuracy above 90%", () => {
  const log = [ok(0), ok(1)];
  assert.equal(score(log, 100), 24);
  assert.equal(score(log, 95), 22);
  assert.equal(score(log, 80), 20);
});

test("stars", () => {
  assert.equal(stars(10, 50), 1);
  assert.equal(stars(35, 95), 2);
  assert.equal(stars(60, 99), 3);
  assert.equal(stars(60, 93), 2, "3 stars need the accuracy too");
});

test("levels", () => {
  assert.deepEqual(levelFor(0), { level: 1, into: 0, needed: 100 });
  assert.deepEqual(levelFor(100), { level: 2, into: 0, needed: xpToNext(2) });
  assert.equal(levelFor(100 + xpToNext(2) + 5).level, 3);
});

test("day streak counts back from today, or from yesterday", () => {
  const today = new Date(2026, 10, 26);
  assert.equal(dayStreak(["2026-11-24", "2026-11-25", "2026-11-26"], today), 3);
  assert.equal(dayStreak(["2026-11-24", "2026-11-25"], today), 2, "still alive until today ends");
  assert.equal(dayStreak(["2026-11-23"], today), 0);
  assert.equal(dayStreak(["2026-10-31", "2026-11-01"], new Date(2026, 10, 1)), 2, "month boundary");
});

test("wpm series and key latency", () => {
  // 10 correct keys over 6 s, 5 s buckets
  const log = Array.from({ length: 10 }, (_, i) => ok(i * 600));
  const series = wpmSeries(log, 5000);
  assert.equal(series.length, 2);
  assert.equal(Math.round(series[0]), Math.round(9 / 5 / (5 / 60)));

  const lat = keyLatency([ok(0, "a"), ok(100, "b"), ok(400, "c"), ok(500, "b"), ok(900, "c"), ok(9000, "c")]);
  assert.deepEqual(
    lat.map((l) => [l.key, l.avgMs]),
    [["c", 350], ["b", 100]],
    "the 8.1 s pause is ignored",
  );
});

test("achievements check their context", () => {
  const base = {
    run: { wpm: 65, accuracy: 100, maxStreak: 60, chars: 80, mode: "sprint" as const, stars: 3 },
    totalRuns: 1,
    languages: 2,
    dayStreak: 3,
  };
  const got = ACHIEVEMENTS.filter((a) => a.check(base)).map((a) => a.id);
  assert.deepEqual(got.sort(), [
    "combo-50", "first-run", "perfect", "polyglot", "sprinter", "streak-3", "three-stars", "wpm-40", "wpm-60",
  ]);
});

test("keyboard: keys, shift on the opposite hand, fingers", () => {
  assert.equal(keyFor("a")?.key.finger.name, "pinky");
  assert.equal(keyFor("a")?.shiftKey, null);
  const A = keyFor("A")!;
  assert.equal(A.key.id, "a");
  assert.equal(A.shiftKey?.id, "Shift-R");
  assert.equal(keyFor("(")?.key.id, "9");
  assert.equal(keyFor("(")?.shiftKey?.id, "Shift-L");
  assert.equal(keyFor('"')?.key.id, "'");
  assert.equal(keyFor("\n")?.key.id, "Enter");
  assert.equal(keyFor(" ")?.key.finger.name, "thumb");
  assert.equal(keyFor("é"), null);
  assert.equal(fingerIndex(keyFor("q")!.key.finger), 0);
  assert.equal(fingerIndex(keyFor("p")!.key.finger), 7);
});
