/**
 * The one instruction line above the code: always says what to do next.
 * Key names in [[double brackets]] are rendered as key caps by the UI.
 */

import { effectiveMode, shownEngine, type PlayState } from "./play.ts";

export interface Coach {
  tone: "info" | "good" | "bad";
  text: string;
}

export function coachMessage(s: PlayState, opts: { capsLock: boolean }): Coach {
  const mode = effectiveMode(s.config);
  const steps = s.config.steps.length;
  const step = `Step ${s.round + 1} of ${steps}`;
  const engine = shownEngine(s);

  switch (s.phase) {
    case "start":
      return { tone: "info", text: "Press [[Enter]] or start typing to begin." };
    case "countdown":
      return { tone: "info", text: "Get ready…" };
    case "paused":
      return { tone: "info", text: "Paused. Press [[Esc]] to continue." };
    case "break":
      return { tone: "good", text: `Step ${s.round + 1} done! Press [[Enter]] to start step ${s.round + 2}.` };
    case "results":
      return { tone: "good", text: "Done!" };
  }

  if (opts.capsLock) return { tone: "bad", text: "Caps Lock is on. Turn it off to type lowercase letters." };
  if (s.last && !s.last.ok) {
    return { tone: "bad", text: "Wrong key. It didn't go in. Type the highlighted character." };
  }
  if (engine && engine.startedAt === null) {
    if (mode === "sprint") {
      return {
        tone: "info",
        text: `The timer starts on your first key. Type as much as you can in ${s.config.sprintSecs} seconds.`,
      };
    }
    const lead = mode === "rounds" ? `${step}: type` : "Type";
    return { tone: "info", text: `${lead} the code exactly as shown. Indentation is filled in for you.` };
  }
  if (engine && engine.target[engine.cursor] === "\n") {
    return { tone: "info", text: "Press [[Enter]] for the next line." };
  }
  if (mode === "sprint") return { tone: "info", text: "Keep going. The code starts over when you reach the end." };
  return { tone: "info", text: mode === "rounds" ? `${step}. Keep going.` : "Keep going." };
}
