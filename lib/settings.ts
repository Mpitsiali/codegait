/** Per-browser play preferences. */

import type { PlayMode } from "./game.ts";
import { isObject, readJSON, writeJSON } from "./storage.ts";

export type SprintSecs = 30 | 60 | 120;

export interface Settings {
  playMode: PlayMode;
  sprintSecs: SprintSecs;
  keyboard: boolean;
  sound: boolean;
  /** The AI prompt on the Add code page asks for code comments (shown as notes beside the code). */
  promptComments: boolean;
}

// Storage keys keep the old "codetyper." prefix so saved snippets and progress survive the rename.
const KEY = "codetyper.settings.v1";
const MODES: PlayMode[] = ["rounds", "sprint", "full"];
const SECS: SprintSecs[] = [30, 60, 120];

export function defaultSettings(): Settings {
  const wide = typeof window === "undefined" || window.matchMedia("(min-width: 900px)").matches;
  return { playMode: "rounds", sprintSecs: 60, keyboard: wide, sound: false, promptComments: true };
}

function sanitize(v: unknown): Settings | null {
  if (!isObject(v)) return null;
  const d = defaultSettings();
  return {
    playMode: MODES.includes(v.playMode as PlayMode) ? (v.playMode as PlayMode) : d.playMode,
    sprintSecs: SECS.includes(v.sprintSecs as SprintSecs) ? (v.sprintSecs as SprintSecs) : d.sprintSecs,
    keyboard: typeof v.keyboard === "boolean" ? v.keyboard : d.keyboard,
    sound: typeof v.sound === "boolean" ? v.sound : d.sound,
    promptComments: typeof v.promptComments === "boolean" ? v.promptComments : d.promptComments,
  };
}

export const loadSettings = (): Settings => readJSON(KEY, defaultSettings(), sanitize);

export function saveSettings(s: Settings): void {
  writeJSON(KEY, s);
}
