/**
 * Progress kept in this browser: run history, per-snippet bests, XP, achievements,
 * practice days and lifetime per-key totals. Same try/catch storage pattern as library.ts.
 */

import type { KeyEvent } from "./engine.ts";
import {
  ACHIEVEMENTS,
  dayKey,
  dayStreak,
  keyLatency,
  levelFor,
  xpForRun,
  type Achievement,
  type Level,
  type PlayMode,
} from "./game.ts";

const RUNS_KEY = "codetyper.runs.v1";
const BESTS_KEY = "codetyper.stats.v1"; // name kept so earlier bests still load
const PROFILE_KEY = "codetyper.profile.v1";
const MAX_RUNS = 500;

/** Fired on window after every recorded run, so always-mounted UI (header badge) can refresh. */
export const PROGRESS_EVENT = "codetyper:progress";

export interface RunRecord {
  snippetId: string;
  title: string;
  language: string;
  mode: PlayMode;
  wpm: number;
  accuracy: number;
  score: number;
  stars: number;
  chars: number;
  durationMs: number;
  maxStreak: number;
  at: number;
}

export interface SnippetBest {
  runs: number;
  bestWpm: number;
  bestAccuracy: number;
  bestScore?: number;
  bestStars?: number;
  lastAt: number;
}

export interface KeyTotals {
  hits: number;
  misses: number;
  /** Sum of counted latencies (ms) and how many were counted. */
  ms: number;
  timed: number;
}

export interface Profile {
  xp: number;
  /** Achievement id -> unlocked at (ms). */
  achievements: Record<string, number>;
  /** Practice days, "YYYY-MM-DD". */
  days: string[];
  languages: string[];
  keys: Record<string, KeyTotals>;
}

const EMPTY_PROFILE: Profile = { xp: 0, achievements: {}, days: [], languages: [], keys: {} };

function read<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    // Always a fresh object: callers mutate the result, never the shared fallback.
    return { ...fallback, ...(raw ? (JSON.parse(raw) as T) : {}) };
  } catch {
    return { ...fallback };
  }
}

function readArray<T>(key: string): T[] {
  try {
    const raw = localStorage.getItem(key);
    const v = raw ? JSON.parse(raw) : [];
    return Array.isArray(v) ? v : [];
  } catch {
    return [];
  }
}

function write(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* storage blocked or full: progress just isn't saved */
  }
}

export const getBests = (): Record<string, SnippetBest> => read<Record<string, SnippetBest>>(BESTS_KEY, {});
export const getRuns = (): RunRecord[] => readArray<RunRecord>(RUNS_KEY);
export const getProfile = (): Profile => read<Profile>(PROFILE_KEY, EMPTY_PROFILE);

export function removeSnippetProgress(id: string): void {
  const bests = getBests();
  delete bests[id];
  write(BESTS_KEY, bests);
}

export interface RunInput extends Omit<RunRecord, "at"> {
  log: readonly KeyEvent[];
  /** False for shared snippets that aren't saved: XP counts, but no per-snippet best. */
  trackBest: boolean;
}

export interface RunOutcome {
  xpGained: number;
  before: Level;
  after: Level;
  /** Best before this run (undefined on a first run). */
  previous?: SnippetBest;
  newBestScore: boolean;
  newBestWpm: boolean;
  unlocked: Achievement[];
  dayStreak: number;
}

export function recordRun(input: RunInput, now = new Date()): RunOutcome {
  const { log, trackBest, ...run } = input;
  const at = now.getTime();

  // history
  const runs = getRuns();
  runs.push({ ...run, at });
  write(RUNS_KEY, runs.slice(-MAX_RUNS));

  // per-snippet best
  const bests = getBests();
  const previous = bests[run.snippetId];
  let newBestScore = false;
  let newBestWpm = false;
  if (trackBest) {
    newBestScore = !previous || run.score > (previous.bestScore ?? 0);
    newBestWpm = !previous || Math.round(run.wpm) > previous.bestWpm;
    bests[run.snippetId] = {
      runs: (previous?.runs ?? 0) + 1,
      bestWpm: Math.max(previous?.bestWpm ?? 0, Math.round(run.wpm)),
      bestAccuracy: Math.max(previous?.bestAccuracy ?? 0, Math.round(run.accuracy)),
      bestScore: Math.max(previous?.bestScore ?? 0, run.score),
      bestStars: Math.max(previous?.bestStars ?? 0, run.stars),
      lastAt: at,
    };
    write(BESTS_KEY, bests);
  }

  // profile
  const profile = getProfile();
  const before = levelFor(profile.xp);
  const xpGained = xpForRun(run.score);
  profile.xp += xpGained;
  const today = dayKey(now);
  if (!profile.days.includes(today)) profile.days = [...profile.days, today].slice(-400);
  if (!profile.languages.includes(run.language)) profile.languages = [...profile.languages, run.language];

  const keys = { ...profile.keys };
  const bump = (key: string) => (keys[key] ??= { hits: 0, misses: 0, ms: 0, timed: 0 });
  for (const e of log) {
    if (e.ok) bump(e.key).hits++;
    else bump(e.key).misses++;
  }
  for (const l of keyLatency(log, 1)) {
    const t = bump(l.key);
    t.ms += l.avgMs * l.n;
    t.timed += l.n;
  }
  profile.keys = keys;

  const streak = dayStreak(profile.days, now);
  const ctx = {
    run: {
      wpm: run.wpm,
      accuracy: run.accuracy,
      maxStreak: run.maxStreak,
      chars: run.chars,
      mode: run.mode,
      stars: run.stars,
    },
    totalRuns: runs.length,
    languages: profile.languages.length,
    dayStreak: streak,
  };
  const unlocked = ACHIEVEMENTS.filter((a) => !profile.achievements[a.id] && a.check(ctx));
  for (const a of unlocked) profile.achievements = { ...profile.achievements, [a.id]: at };
  write(PROFILE_KEY, profile);
  if (typeof window !== "undefined") window.dispatchEvent(new Event(PROGRESS_EVENT));

  return {
    xpGained,
    before,
    after: levelFor(profile.xp),
    previous,
    newBestScore,
    newBestWpm,
    unlocked,
    dayStreak: streak,
  };
}
