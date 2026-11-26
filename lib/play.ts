/**
 * The practice session as one pure state machine:
 *   start -> countdown -> playing <-> break (step by step) -> results
 *   Esc pauses from countdown / playing / break and resumes back.
 * React holds one PlayState and feeds it actions; nothing here touches the DOM.
 */

import { createEngine, finish, press, shiftClock, type EngineState } from "./engine.ts";
import type { PlayMode } from "./game.ts";

export type Phase = "start" | "countdown" | "playing" | "paused" | "break" | "results";

export interface PlayConfig {
  mode: PlayMode;
  /** Timed mode length. */
  sprintSecs: number;
  /** Code of each step, in order. */
  steps: readonly string[];
}

export interface LastKey {
  /** Character typed ("\n" for Enter). */
  ch: string;
  ok: boolean;
  /** Increments every keystroke, so UI animations can restart. */
  n: number;
}

export interface PlayState {
  config: PlayConfig;
  phase: Phase;
  /** 3-2-1 countdown value. */
  count: number;
  /** Current step (step by step mode). */
  round: number;
  /** Finished steps (step by step) or finished loops (timed). */
  done: EngineState[];
  /** The run in progress, or null between steps / before start / after results. */
  engine: EngineState | null;
  /** Timed mode deadline, set on the first keystroke. */
  endAt: number | null;
  pausedAt: number | null;
  resumeTo: Phase | null;
  now: number;
  last: LastKey | null;
  /** Increments on every start, so a finished run is recorded exactly once. */
  runId: number;
  finishedAt: number | null;
}

export type PlayAction =
  | { type: "configure"; config: PlayConfig }
  | { type: "start"; now: number }
  | { type: "countdown" }
  | { type: "key"; key: string; now: number; repeat?: boolean }
  | { type: "tick"; now: number }
  | { type: "pause"; now: number }
  | { type: "resume"; now: number }
  | { type: "next" }
  /** Back to the start screen (e.g. "Change mode" on results). */
  | { type: "menu" };

/** Step by step needs at least two steps; a one-step snippet plays in one go. */
export const effectiveMode = (c: PlayConfig): PlayMode =>
  c.mode === "rounds" && c.steps.length < 2 ? "full" : c.mode;

export const fullTarget = (c: PlayConfig) => c.steps.join("\n");

const targetFor = (c: PlayConfig, round: number) =>
  effectiveMode(c) === "rounds" ? c.steps[round] : fullTarget(c);

export function initPlay(config: PlayConfig): PlayState {
  return {
    config,
    phase: "start",
    count: 3,
    round: 0,
    done: [],
    engine: null,
    endAt: null,
    pausedAt: null,
    resumeTo: null,
    now: 0,
    last: null,
    runId: 0,
    finishedAt: null,
  };
}

function toResults(s: PlayState, all: EngineState[], t: number): PlayState {
  return { ...s, done: all, engine: null, phase: "results", finishedAt: t, now: t };
}

function timeUp(s: PlayState, now: number): PlayState {
  const t = s.endAt ?? now;
  return toResults(s, s.engine ? [...s.done, finish(s.engine, t)] : s.done, t);
}

export function reduce(s: PlayState, a: PlayAction): PlayState {
  switch (a.type) {
    case "configure":
      return s.phase === "start" || s.phase === "results" ? { ...s, config: a.config } : s;

    case "start":
      return {
        ...initPlay(s.config),
        runId: s.runId + 1,
        phase: "countdown",
        engine: createEngine(targetFor(s.config, 0)),
        now: a.now,
      };

    case "countdown":
      if (s.phase !== "countdown") return s;
      return s.count <= 1 ? { ...s, phase: "playing" } : { ...s, count: s.count - 1 };

    case "pause":
      if (s.phase !== "countdown" && s.phase !== "playing" && s.phase !== "break") return s;
      return { ...s, phase: "paused", resumeTo: s.phase, pausedAt: a.now };

    case "resume": {
      if (s.phase !== "paused" || s.resumeTo === null) return s;
      const gap = Math.max(0, a.now - (s.pausedAt ?? a.now));
      return {
        ...s,
        phase: s.resumeTo,
        resumeTo: null,
        pausedAt: null,
        engine: s.engine ? shiftClock(s.engine, gap) : null,
        endAt: s.endAt !== null ? s.endAt + gap : null,
        now: a.now,
      };
    }

    case "next":
      if (s.phase !== "break") return s;
      return {
        ...s,
        round: s.round + 1,
        engine: createEngine(s.config.steps[s.round + 1]),
        phase: "playing",
      };

    case "menu":
      return s.phase === "results" || s.phase === "start" ? { ...initPlay(s.config), runId: s.runId } : s;

    case "tick":
      if (s.phase !== "playing") return s;
      if (s.endAt !== null && a.now >= s.endAt) return timeUp(s, a.now);
      return { ...s, now: a.now };

    case "key":
      return onKey(s, a.key, a.now, a.repeat ?? false);
  }
}

function onKey(s: PlayState, key: string, now: number, repeat: boolean): PlayState {
  if (key === "Escape") {
    if (s.phase === "paused") return reduce(s, { type: "resume", now });
    return reduce(s, { type: "pause", now });
  }
  if (s.phase === "start") {
    return key.length === 1 || key === "Enter" ? reduce(s, { type: "start", now }) : s;
  }
  if (s.phase === "break") {
    return key === "Enter" || key === " " ? reduce(s, { type: "next" }) : s;
  }
  if (s.phase !== "playing" || !s.engine || repeat) return s;
  if (s.endAt !== null && now >= s.endAt) return timeUp(s, now);

  const next = press(s.engine, key, now);
  if (next === s.engine) return s;

  const ev = next.log[next.log.length - 1];
  const last: LastKey = { ch: key === "Enter" ? "\n" : key, ok: ev.ok, n: (s.last?.n ?? 0) + 1 };
  const mode = effectiveMode(s.config);
  const endAt =
    mode === "sprint" && s.endAt === null && next.startedAt !== null
      ? next.startedAt + s.config.sprintSecs * 1000
      : s.endAt;
  const base = { ...s, last, endAt, now };

  if (next.finishedAt === null) return { ...base, engine: next };

  if (mode === "rounds") {
    const all = [...s.done, next];
    return s.round + 1 < s.config.steps.length
      ? { ...base, done: all, engine: null, phase: "break" }
      : toResults(base, all, next.finishedAt);
  }
  if (mode === "sprint") {
    // Finished the code before time ran out: go around again.
    return { ...base, done: [...s.done, next], engine: createEngine(fullTarget(s.config)) };
  }
  return toResults(base, [next], next.finishedAt);
}

/** The engine shown in the code pane: the live one, or the step just finished during a break. */
export function shownEngine(s: PlayState): EngineState | null {
  if (s.engine) return s.engine;
  if (s.phase === "break" || (s.phase === "paused" && s.resumeTo === "break")) return s.done[s.done.length - 1] ?? null;
  return null;
}
