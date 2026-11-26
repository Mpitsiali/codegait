import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { getBests, getProfile, getRuns, recordRun, type RunInput } from "./progress.ts";

// Minimal in-memory localStorage.
const store = new Map<string, string>();
globalThis.localStorage = {
  getItem: (k: string) => store.get(k) ?? null,
  setItem: (k: string, v: string) => void store.set(k, v),
  removeItem: (k: string) => void store.delete(k),
  clear: () => store.clear(),
  key: () => null,
  length: 0,
} as Storage;

beforeEach(() => store.clear());

const run = (over: Partial<RunInput> = {}): RunInput => ({
  snippetId: "s1",
  title: "T",
  language: "Go",
  mode: "rounds",
  wpm: 42,
  accuracy: 96,
  score: 1200,
  stars: 2,
  chars: 120,
  durationMs: 30000,
  maxStreak: 30,
  log: [
    { t: 0, key: "a", ok: true },
    { t: 200, key: "b", ok: false },
    { t: 400, key: "b", ok: true },
  ],
  trackBest: true,
  ...over,
});

test("first run: new best, XP, first-run achievement, day counted", () => {
  const out = recordRun(run(), new Date(2026, 10, 26));
  assert.equal(out.newBestScore, true);
  assert.equal(out.previous, undefined);
  assert.equal(out.xpGained, 120);
  assert.equal(out.after.level, 2);
  assert.ok(out.unlocked.some((a) => a.id === "first-run"));
  assert.ok(out.unlocked.some((a) => a.id === "wpm-40"));
  assert.equal(out.dayStreak, 1);
  assert.deepEqual(getProfile().keys.b, { hits: 1, misses: 1, ms: 200, timed: 1 });
  assert.equal(getRuns().length, 1);
});

test("second run: no repeat achievements, best only when beaten", () => {
  recordRun(run(), new Date(2026, 10, 25));
  const out = recordRun(run({ score: 900, language: "Python" }), new Date(2026, 10, 26));
  assert.equal(out.newBestScore, false);
  assert.equal(out.previous?.bestScore, 1200);
  assert.deepEqual(
    out.unlocked.map((a) => a.id),
    ["polyglot"],
  );
  assert.equal(out.dayStreak, 2);
  assert.equal(getBests().s1.runs, 2);
});

test("shared snippets give XP but no per-snippet best", () => {
  const out = recordRun(run({ snippetId: "shared", trackBest: false }));
  assert.equal(out.newBestScore, false);
  assert.equal(getBests().shared, undefined);
  assert.ok(getProfile().xp > 0);
});
