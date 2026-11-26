/**
 * Progress kept in this browser: run history, per-snippet bests, achievements,
 * practice days (for the day streak) and lifetime per-key totals.
 */

import type { KeyEvent } from "./engine.ts";
import { ACHIEVEMENTS, dayKey, dayStreak, keyLatency, type Achievement, type PlayMode } from "./game.ts";
import { arrayOf, isObject, num, readJSON, recordOf, str, writeJSON } from "./storage.ts";

// Storage keys keep the old "codetyper." prefix so saved snippets and progress survive the rename.
const RUNS_KEY = "codetyper.runs.v1";
const BESTS_KEY = "codetyper.stats.v1"; // name kept so earlier bests still load
const PROFILE_KEY = "codetyper.profile.v1";
const MAX_RUNS = 500;

/** Fired on window after every recorded run, so always-mounted UI (header streak) can refresh. */
export const PROGRESS_EVENT = "codegait:progress";

const MODES: PlayMode[] = ["rounds", "sprint", "full"];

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
  /** Achievement id -> unlocked at (ms). */
  achievements: Record<string, number>;
  /** Practice days, "YYYY-MM-DD". */
  days: string[];
  languages: string[];
  keys: Record<string, KeyTotals>;
}

// ---------- sanitizers (saved data may be corrupt or from an older version) ----------

function sanitizeRun(v: unknown): RunRecord | null {
  if (!isObject(v) || typeof v.snippetId !== "string") return null;
  return {
    snippetId: v.snippetId,
    title: str(v.title, "Untitled snippet"),
    language: str(v.language, "Plain text"),
    mode: MODES.includes(v.mode as PlayMode) ? (v.mode as PlayMode) : "full",
    wpm: num(v.wpm),
    accuracy: num(v.accuracy),
    score: num(v.score),
    stars: num(v.stars, 1),
    chars: num(v.chars),
    durationMs: num(v.durationMs),
    maxStreak: num(v.maxStreak),
    at: num(v.at),
  };
}

function sanitizeBest(v: unknown): SnippetBest | null {
  if (!isObject(v)) return null;
  return {
    runs: num(v.runs),
    bestWpm: num(v.bestWpm),
    bestAccuracy: num(v.bestAccuracy),
    ...(typeof v.bestScore === "number" ? { bestScore: v.bestScore } : {}),
    ...(typeof v.bestStars === "number" ? { bestStars: v.bestStars } : {}),
    lastAt: num(v.lastAt),
  };
}

function sanitizeProfile(v: unknown): Profile | null {
  if (!isObject(v)) return null;
  const strings = (x: unknown) => arrayOf(x, (s) => (typeof s === "string" ? s : null)) ?? [];
  return {
    achievements: recordOf(v.achievements, (x) => (typeof x === "number" ? x : null)) ?? {},
    days: strings(v.days),
    languages: strings(v.languages),
    keys:
      recordOf(v.keys, (k) =>
        isObject(k) ? { hits: num(k.hits), misses: num(k.misses), ms: num(k.ms), timed: num(k.timed) } : null,
      ) ?? {},
  };
}

const emptyProfile = (): Profile => ({ achievements: {}, days: [], languages: [], keys: {} });

export const getRuns = (): RunRecord[] => readJSON(RUNS_KEY, [], (v) => arrayOf(v, sanitizeRun));
export const getBests = (): Record<string, SnippetBest> => readJSON(BESTS_KEY, {}, (v) => recordOf(v, sanitizeBest));
export const getProfile = (): Profile => readJSON(PROFILE_KEY, emptyProfile(), sanitizeProfile);

export function removeSnippetProgress(id: string): void {
  const bests = getBests();
  delete bests[id];
  writeJSON(BESTS_KEY, bests);
}

export interface RunInput extends Omit<RunRecord, "at"> {
  log: readonly KeyEvent[];
  /** False for shared snippets that aren't saved: no per-snippet best, no "first clear". */
  trackBest: boolean;
}

export interface RunOutcome {
  /** Best before this run (undefined on a first run or when not tracked). */
  previous?: SnippetBest;
  tracked: boolean;
  newBestScore: boolean;
  unlocked: Achievement[];
  dayStreak: number;
}

export function recordRun(input: RunInput, now = new Date()): RunOutcome {
  const { log, trackBest, ...run } = input;
  const at = now.getTime();

  // history
  const runs = getRuns();
  runs.push({ ...run, at });
  writeJSON(RUNS_KEY, runs.slice(-MAX_RUNS));

  // per-snippet best
  const bests = getBests();
  const previous = trackBest ? bests[run.snippetId] : undefined;
  const newBestScore = trackBest && (!previous || run.score > (previous.bestScore ?? 0));
  if (trackBest) {
    bests[run.snippetId] = {
      runs: (previous?.runs ?? 0) + 1,
      bestWpm: Math.max(previous?.bestWpm ?? 0, Math.round(run.wpm)),
      bestAccuracy: Math.max(previous?.bestAccuracy ?? 0, Math.round(run.accuracy)),
      bestScore: Math.max(previous?.bestScore ?? 0, run.score),
      bestStars: Math.max(previous?.bestStars ?? 0, run.stars),
      lastAt: at,
    };
    writeJSON(BESTS_KEY, bests);
  }

  // profile
  const profile = getProfile();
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
  writeJSON(PROFILE_KEY, profile);
  if (typeof window !== "undefined") window.dispatchEvent(new Event(PROGRESS_EVENT));

  return { previous, tracked: trackBest, newBestScore, unlocked, dayStreak: streak };
}
