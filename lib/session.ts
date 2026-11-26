/**
 * A play session is one or more engine runs: one per round (Rounds mode),
 * one per loop through the code (Sprint), or a single one (Full).
 * `combine` merges them into the numbers the HUD and results show.
 * Time counts only while typing, so breaks between rounds are free.
 */

import type { EngineState, KeyEvent } from "./engine.ts";

export interface Combined {
  keystrokes: number;
  errors: number;
  correct: number;
  ms: number;
  wpm: number;
  accuracy: number;
  log: KeyEvent[];
  missesByKey: Record<string, number>;
  /** Current correct-key streak (carries across rounds). */
  streak: number;
  maxStreak: number;
}

export function combine(engines: readonly EngineState[], now: number): Combined {
  let keystrokes = 0;
  let errors = 0;
  let ms = 0;
  const log: KeyEvent[] = [];
  const missesByKey: Record<string, number> = {};
  for (const e of engines) {
    keystrokes += e.keystrokes;
    errors += e.errors;
    if (e.startedAt !== null) ms += Math.max(0, (e.finishedAt ?? now) - e.startedAt);
    log.push(...e.log);
    for (const [k, n] of Object.entries(e.missesByKey)) missesByKey[k] = (missesByKey[k] ?? 0) + n;
  }
  let streak = 0;
  let maxStreak = 0;
  for (const ev of log) {
    streak = ev.ok ? streak + 1 : 0;
    maxStreak = Math.max(maxStreak, streak);
  }
  const correct = keystrokes - errors;
  return {
    keystrokes,
    errors,
    correct,
    ms,
    wpm: ms > 0 ? correct / 5 / (ms / 60000) : 0,
    accuracy: keystrokes > 0 ? (correct / keystrokes) * 100 : 100,
    log,
    missesByKey,
    streak,
    maxStreak,
  };
}

/** Most-missed expected characters across a session, worst first. */
export const topMissed = (c: Combined, n = 5): [string, number][] =>
  Object.entries(c.missesByKey)
    .sort((a, b) => b[1] - a[1])
    .slice(0, n);
