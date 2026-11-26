/** Per-browser play preferences. */

import type { Mode } from "./engine.ts";
import type { PlayMode } from "./game.ts";

export type SprintSecs = 30 | 60 | 120;

export interface Settings {
  playMode: PlayMode;
  sprintSecs: SprintSecs;
  errorMode: Mode;
  keyboard: boolean;
  sound: boolean;
}

const KEY = "codetyper.settings.v1";

export function defaultSettings(): Settings {
  const wide = typeof window === "undefined" || window.matchMedia("(min-width: 900px)").matches;
  return { playMode: "rounds", sprintSecs: 60, errorMode: "natural", keyboard: wide, sound: false };
}

export function loadSettings(): Settings {
  try {
    const raw = localStorage.getItem(KEY);
    return { ...defaultSettings(), ...(raw ? JSON.parse(raw) : {}) };
  } catch {
    return defaultSettings();
  }
}

export function saveSettings(s: Settings): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(s));
  } catch {
    /* not saved */
  }
}
