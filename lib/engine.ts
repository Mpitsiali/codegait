/**
 * Typing engine: pure functions, no React, no DOM.
 * Wrong keys are always rejected: the cursor only moves on the correct key.
 * Characters nobody should have to type (leading indentation, tabs, anything a
 * US keyboard can't type such as é or emoji) are filled in automatically.
 */

/** One character keystroke. `key` is the EXPECTED character. */
export interface KeyEvent {
  readonly t: number;
  readonly key: string;
  readonly ok: boolean;
}

export interface EngineState {
  readonly target: string;
  /** Index of the next character to type. Everything before it is correct. */
  readonly cursor: number;
  /** Character keystrokes, right or wrong. */
  readonly keystrokes: number;
  /** Wrong keystrokes (rejected). */
  readonly errors: number;
  /** Expected character -> times a wrong key was pressed there. */
  readonly missesByKey: Readonly<Record<string, number>>;
  readonly startedAt: number | null;
  readonly finishedAt: number | null;
  /** Every character keystroke, in order. Feeds score, latency and speed-over-time. */
  readonly log: readonly KeyEvent[];
  /** Correct keystrokes in a row. A wrong key resets it to 0. */
  readonly streak: number;
  readonly maxStreak: number;
}

const TYPEABLE = /^[\x20-\x7e\n]$/;

/** True if position i is filled in automatically instead of typed. */
export function isAuto(target: string, i: number): boolean {
  const c = target[i];
  if (c === undefined) return false;
  if (c === "\t" || !TYPEABLE.test(c)) return true;
  if (c !== " ") return false;
  // A space is auto only as leading indentation.
  for (let j = i - 1; j >= 0 && target[j] !== "\n"; j--) {
    if (target[j] !== " " && target[j] !== "\t") return false;
  }
  return true;
}

function skipAuto(s: EngineState): EngineState {
  let cursor = s.cursor;
  while (cursor < s.target.length && isAuto(s.target, cursor)) cursor++;
  return cursor === s.cursor ? s : { ...s, cursor };
}

export function createEngine(target: string): EngineState {
  return skipAuto({
    target,
    cursor: 0,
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

/** Feed one `KeyboardEvent.key` value. Non-character keys (Shift, Backspace, arrows) are ignored. */
export function press(s: EngineState, key: string, now: number): EngineState {
  if (s.finishedAt !== null || s.cursor >= s.target.length) return s;
  const ch = key === "Enter" ? "\n" : key.length === 1 ? key : null;
  if (ch === null) return s;

  const expected = s.target[s.cursor];
  const startedAt = s.startedAt ?? now;
  const keystrokes = s.keystrokes + 1;

  if (ch !== expected) {
    return {
      ...s,
      startedAt,
      keystrokes,
      errors: s.errors + 1,
      missesByKey: { ...s.missesByKey, [expected]: (s.missesByKey[expected] ?? 0) + 1 },
      log: [...s.log, { t: now, key: expected, ok: false }],
      streak: 0,
    };
  }

  const streak = s.streak + 1;
  const next = skipAuto({
    ...s,
    cursor: s.cursor + 1,
    startedAt,
    keystrokes,
    log: [...s.log, { t: now, key: expected, ok: true }],
    streak,
    maxStreak: Math.max(s.maxStreak, streak),
  });
  return next.cursor >= next.target.length ? { ...next, finishedAt: now } : next;
}

/** End a run early (timer ran out). No-op if already finished. */
export function finish(s: EngineState, now: number): EngineState {
  if (s.finishedAt !== null) return s;
  return { ...s, startedAt: s.startedAt ?? now, finishedAt: now };
}

/** Shift the clock forward by `ms` (used when resuming from pause, so paused time doesn't count). */
export function shiftClock(s: EngineState, ms: number): EngineState {
  if (s.startedAt === null || s.finishedAt !== null) return s;
  return { ...s, startedAt: s.startedAt + ms };
}
