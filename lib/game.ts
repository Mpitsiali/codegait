/**
 * Game rules: score, combo multiplier, stars, XP/levels, streaks, achievements.
 * Pure functions over the engine's key log. Tune the constants here.
 */

import type { KeyEvent } from "./engine.ts";

// ---------- combo + score ----------

/** Streak thresholds for x2, x3, x4. */
export const COMBO_STEPS = [15, 40, 80] as const;

export function multiplier(streak: number): number {
  let m = 1;
  for (const step of COMBO_STEPS) if (streak >= step) m++;
  return m;
}

/** Progress (0..1) toward the next multiplier, for the combo meter. 1 when maxed. */
export function comboProgress(streak: number): number {
  const m = multiplier(streak);
  if (m > COMBO_STEPS.length) return 1;
  const lo = m === 1 ? 0 : COMBO_STEPS[m - 2];
  const hi = COMBO_STEPS[m - 1];
  return (streak - lo) / (hi - lo);
}

export const POINTS_PER_KEY = 10;

/** Points from keystrokes only (live score). Each correct key earns 10 x the multiplier at that moment. */
export function keyPoints(log: readonly KeyEvent[]): number {
  let streak = 0;
  let points = 0;
  for (const e of log) {
    if (e.ok) {
      streak++;
      points += POINTS_PER_KEY * multiplier(streak);
    } else streak = 0;
  }
  return points;
}

/** Final score: key points plus an accuracy bonus (0% at <=90% accuracy, up to +20% at 100%). */
export function score(log: readonly KeyEvent[], accuracy: number): number {
  const base = keyPoints(log);
  const bonus = Math.max(0, Math.min(1, (accuracy - 90) / 10)) * 0.2;
  return Math.round(base * (1 + bonus));
}

// ---------- stars ----------

export const STAR_RULES = [
  { wpm: 30, accuracy: 92 },
  { wpm: 50, accuracy: 97 },
] as const;

/** 1 star for finishing, +1 per rule met (rules are cumulative). */
export function stars(wpm: number, accuracy: number): 1 | 2 | 3 {
  let n = 1;
  for (const r of STAR_RULES) {
    if (wpm >= r.wpm && accuracy >= r.accuracy) n++;
    else break;
  }
  return n as 1 | 2 | 3;
}

// ---------- XP + levels ----------

export const xpForRun = (points: number) => Math.max(1, Math.round(points / 10));

/** XP needed to go from level n to n+1. */
export const xpToNext = (level: number) => Math.round(100 * level ** 1.5);

export interface Level {
  level: number;
  /** XP earned inside the current level. */
  into: number;
  /** XP the current level needs in total. */
  needed: number;
}

export function levelFor(xp: number): Level {
  let level = 1;
  let rest = Math.max(0, xp);
  while (rest >= xpToNext(level)) {
    rest -= xpToNext(level);
    level++;
  }
  return { level, into: rest, needed: xpToNext(level) };
}

// ---------- daily streak ----------

/** Local calendar day, "YYYY-MM-DD". */
export function dayKey(d: Date): string {
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

/** Consecutive practice days ending today (or yesterday: the streak is still alive until today ends). */
export function dayStreak(days: readonly string[], today: Date): number {
  const set = new Set(days);
  const d = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  if (!set.has(dayKey(d))) d.setDate(d.getDate() - 1);
  let n = 0;
  while (set.has(dayKey(d))) {
    n++;
    d.setDate(d.getDate() - 1);
  }
  return n;
}

// ---------- metrics ----------

/** WPM per time bucket, for the sparkline. Counts correct keys only. */
export function wpmSeries(log: readonly KeyEvent[], bucketMs = 5000): number[] {
  if (log.length === 0) return [];
  const t0 = log[0].t;
  const buckets = Math.max(1, Math.ceil((log[log.length - 1].t - t0 + 1) / bucketMs));
  const counts = new Array<number>(buckets).fill(0);
  for (const e of log) if (e.ok) counts[Math.min(buckets - 1, Math.floor((e.t - t0) / bucketMs))]++;
  return counts.map((c) => c / 5 / (bucketMs / 60000));
}

/** Pauses longer than this (thinking, reading) are not counted as key latency. */
const MAX_GAP_MS = 2000;

export interface KeyTiming {
  key: string;
  avgMs: number;
  n: number;
}

/** Average time to hit each key correctly, slowest first. Keys seen fewer than `minHits` times are dropped. */
export function keyLatency(log: readonly KeyEvent[], minHits = 2): KeyTiming[] {
  const acc = new Map<string, { total: number; n: number }>();
  for (let i = 1; i < log.length; i++) {
    const e = log[i];
    const dt = e.t - log[i - 1].t;
    if (!e.ok || dt > MAX_GAP_MS) continue;
    const a = acc.get(e.key) ?? { total: 0, n: 0 };
    a.total += dt;
    a.n++;
    acc.set(e.key, a);
  }
  return [...acc.entries()]
    .filter(([, a]) => a.n >= minHits)
    .map(([key, a]) => ({ key, avgMs: a.total / a.n, n: a.n }))
    .sort((x, y) => y.avgMs - x.avgMs);
}

// ---------- achievements ----------

export type PlayMode = "rounds" | "sprint" | "full";

export interface AchievementContext {
  run: {
    wpm: number;
    accuracy: number;
    maxStreak: number;
    chars: number;
    mode: PlayMode;
    stars: number;
  };
  totalRuns: number;
  languages: number;
  dayStreak: number;
}

export interface Achievement {
  id: string;
  title: string;
  desc: string;
  check: (c: AchievementContext) => boolean;
}

export const ACHIEVEMENTS: Achievement[] = [
  { id: "first-run", title: "Hello, world", desc: "Finish your first run.", check: (c) => c.totalRuns >= 1 },
  {
    id: "perfect",
    title: "Flawless",
    desc: "100% accuracy on a run of 50+ characters.",
    check: (c) => c.run.accuracy >= 100 && c.run.chars >= 50,
  },
  { id: "wpm-40", title: "Warmed up", desc: "Reach 40 wpm.", check: (c) => c.run.wpm >= 40 },
  { id: "wpm-60", title: "Fluent", desc: "Reach 60 wpm.", check: (c) => c.run.wpm >= 60 },
  { id: "wpm-80", title: "Compiler speed", desc: "Reach 80 wpm.", check: (c) => c.run.wpm >= 80 },
  { id: "combo-50", title: "In the zone", desc: "50 correct keys in a row.", check: (c) => c.run.maxStreak >= 50 },
  { id: "combo-150", title: "Unbreakable", desc: "150 correct keys in a row.", check: (c) => c.run.maxStreak >= 150 },
  { id: "three-stars", title: "Gold standard", desc: "Earn 3 stars on a run.", check: (c) => c.run.stars >= 3 },
  { id: "sprinter", title: "Sprinter", desc: "Finish a timed sprint.", check: (c) => c.run.mode === "sprint" },
  { id: "polyglot", title: "Polyglot", desc: "Practice 2 different languages.", check: (c) => c.languages >= 2 },
  { id: "streak-3", title: "Habit forming", desc: "Practice 3 days in a row.", check: (c) => c.dayStreak >= 3 },
  { id: "streak-7", title: "Week strong", desc: "Practice 7 days in a row.", check: (c) => c.dayStreak >= 7 },
];
