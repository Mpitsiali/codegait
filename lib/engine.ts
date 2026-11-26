/**
 * Typing engine: pure functions, no React, no DOM.
 * `press(state, key, now)` returns a NEW state, so it is trivial to test and
 * to drop into React with `setState(prev => press(prev, key, Date.now()))`.
 */

export type Mode = "natural" | "forced";

/** One character keystroke (Backspace is not logged). `key` is the EXPECTED character. */
export interface KeyEvent {
  readonly t: number;
  readonly key: string;
  readonly ok: boolean;
}

export interface EngineState {
  readonly target: string;
  readonly mode: Mode;
  /** Index of the next character the user must type. */
  readonly cursor: number;
  /** What was typed at each position (undefined = untouched). */
  readonly typed: readonly (string | undefined)[];
  /** Keystrokes that produced a character (Backspace is not counted). */
  readonly keystrokes: number;
  /** Keystrokes that did not match the expected character, even if corrected later. */
  readonly errors: number;
  /** Expected character -> times it was mistyped. Feeds the heatmap later. */
  readonly missesByKey: Readonly<Record<string, number>>;
  readonly startedAt: number | null;
  readonly finishedAt: number | null;
  /** Every character keystroke, in order. Feeds score, latency and WPM-over-time. */
  readonly log: readonly KeyEvent[];
  /** Correct keystrokes in a row. A mistake resets it to 0. */
  readonly streak: number;
  readonly maxStreak: number;
}

const isBlank = (c: string | undefined) => c === " " || c === "\t";

/** True if position i is part of a line's leading indentation. */
function isIndent(target: string, i: number): boolean {
  if (!isBlank(target[i])) return false;
  for (let j = i - 1; j >= 0 && target[j] !== "\n"; j--) {
    if (!isBlank(target[j])) return false;
  }
  return true;
}

/** Indentation is filled in automatically, like an editor would. */
function skipIndent(s: EngineState): EngineState {
  let cursor = s.cursor;
  let typed: (string | undefined)[] | null = null;
  while (cursor < s.target.length && isIndent(s.target, cursor)) {
    typed ??= [...s.typed];
    typed[cursor] = s.target[cursor];
    cursor++;
  }
  return typed ? { ...s, cursor, typed } : s;
}

export function createEngine(target: string, mode: Mode = "natural"): EngineState {
  return skipIndent({
    target,
    mode,
    cursor: 0,
    typed: new Array<string | undefined>(target.length).fill(undefined),
    keystrokes: 0,
    errors: 0,
    missesByKey: {},
    startedAt: null,
    finishedAt: null,
    log: [],
    streak: 0,
    maxStreak: 0,
  });
}

function advance(s: EngineState, ch: string, now: number): EngineState {
  const typed = [...s.typed];
  typed[s.cursor] = ch;
  const next = skipIndent({ ...s, cursor: s.cursor + 1, typed });
  // Finished only when the end is reached with every character correct.
  const done =
    next.cursor === next.target.length &&
    next.typed.every((c, i) => c === next.target[i]);
  return done ? { ...next, finishedAt: now } : next;
}

function backspace(s: EngineState): EngineState {
  // Forced mode never lets a wrong character in, so there is nothing to undo.
  if (s.mode === "forced" || s.cursor === 0) return s;
  let cursor = s.cursor - 1;
  // Jump back over auto-filled indentation to the end of the previous line.
  while (cursor > 0 && isIndent(s.target, cursor)) cursor--;
  const typed = [...s.typed];
  for (let i = cursor; i < s.cursor; i++) typed[i] = undefined;
  return skipIndent({ ...s, cursor, typed });
}

/** Feed one `KeyboardEvent.key` value into the engine. */
export function press(s: EngineState, key: string, now: number): EngineState {
  if (s.finishedAt !== null) return s;
  if (key === "Backspace") return backspace(s);

  const ch = key === "Enter" ? "\n" : key.length === 1 ? key : null;
  if (ch === null || s.cursor >= s.target.length) return s;

  const expected = s.target[s.cursor];
  const startedAt = s.startedAt ?? now;
  const keystrokes = s.keystrokes + 1;

  if (ch === expected) {
    const streak = s.streak + 1;
    const log = [...s.log, { t: now, key: expected, ok: true }];
    return advance({ ...s, startedAt, keystrokes, log, streak, maxStreak: Math.max(s.maxStreak, streak) }, ch, now);
  }

  const errors = s.errors + 1;
  const missesByKey = {
    ...s.missesByKey,
    [expected]: (s.missesByKey[expected] ?? 0) + 1,
  };
  const log = [...s.log, { t: now, key: expected, ok: false }];
  const withMiss = { ...s, startedAt, keystrokes, errors, missesByKey, log, streak: 0 };
  // Forced: wrong key is rejected. Natural: it goes in, marked wrong.
  return s.mode === "forced" ? withMiss : advance(withMiss, ch, now);
}

/** Natural mode: every character typed, but some are wrong, so the run can't finish yet. */
export const needsFixing = (s: EngineState) => s.finishedAt === null && s.cursor >= s.target.length;

/** End a run early (sprint timer ran out). No-op if already finished. */
export function finish(s: EngineState, now: number): EngineState {
  if (s.finishedAt !== null) return s;
  return { ...s, startedAt: s.startedAt ?? now, finishedAt: now };
}

export interface Stats {
  wpm: number;
  accuracy: number;
  seconds: number;
}

/** WPM uses the standard 5 characters = 1 word, counting correct keystrokes only. */
export function stats(s: EngineState, now: number): Stats {
  const end = s.finishedAt ?? now;
  const ms = s.startedAt === null ? 0 : Math.max(end - s.startedAt, 0);
  const correct = s.keystrokes - s.errors;
  return {
    wpm: ms > 0 ? correct / 5 / (ms / 60000) : 0,
    accuracy: s.keystrokes > 0 ? (correct / s.keystrokes) * 100 : 100,
    seconds: ms / 1000,
  };
}

/** Most-missed expected characters, worst first. */
export function topMisses(s: EngineState, n = 5): [string, number][] {
  return Object.entries(s.missesByKey)
    .sort((a, b) => b[1] - a[1])
    .slice(0, n);
}
