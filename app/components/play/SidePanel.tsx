"use client";

import type { ReactNode } from "react";
import { languageOf, learnHref } from "../../../lib/catalog";
import { MODE_NAMES, type PlayMode } from "../../../lib/game";
import type { Phase } from "../../../lib/play";
import type { SnippetBest } from "../../../lib/progress";
import type { Settings, SprintSecs } from "../../../lib/settings";
import type { Snippet } from "../../../lib/snippets";
import { Button, cx, Icon, Kbd, Prose, Stars, Tags, Toggle } from "../ui";
import styles from "./SidePanel.module.css";

const MODE_DESC: Record<PlayMode, string> = {
  rounds: "One step at a time, with a short break between steps.",
  sprint:
    "Type as much as you can before time runs out. The code starts over if you finish.",
  full: "The whole snippet in one go.",
};

/** First sentence of an explanation, as a one-line label in the steps list. */
export const firstSentence = (text: string) =>
  text.replace(/`/g, "").split(/(?<=[.!?])\s/)[0];

/**
 * Left panel of the practice screen: what the snippet is, its steps (one line each; the
 * full explanation is in the right panel) and the controls.
 */
export default function SidePanel({
  snippet,
  best,
  actions,
  phase,
  done,
  current,
  breakNext,
  settings,
  mode,
  onChange,
  onPause,
  onResume,
  onRestart,
}: {
  snippet: Snippet;
  best?: SnippetBest;
  /** Edit / share buttons for this snippet. */
  actions?: ReactNode;
  phase: Phase;
  /** Steps finished so far. */
  done: number;
  /** The open step, or -1 when none is (results). */
  current: number;
  /** In a break: the open step is the next one, not the one being typed. */
  breakNext: boolean;
  settings: Settings;
  /** The mode actually played (a one-step snippet always plays All at once). */
  mode: PlayMode;
  onChange: (patch: Partial<Settings>) => void;
  onPause: () => void;
  onResume: () => void;
  onRestart: () => void;
}) {
  const steps = snippet.blocks;
  const inRun = phase !== "start" && phase !== "results";
  const modes: PlayMode[] =
    steps.length > 1 ? ["rounds", "sprint", "full"] : ["full", "sprint"];

  return (
    <aside className={styles.side} aria-label="Snippet, steps and controls">
      {/* ---------- snippet ---------- */}
      <section className={styles.section}>
        <Button href={learnHref(snippet.id)} variant="ghost" size="sm" className={styles.back}>
          <Icon.ArrowLeft />
          {languageOf(snippet.id)?.name ?? "Learn"}
        </Button>
        <Tags items={[snippet.language, snippet.concept]} />
        <h1 className={styles.title}>{snippet.title}</h1>
        {snippet.summary && (
          <Prose text={snippet.summary} className={styles.summary} />
        )}
        <div className={styles.best}>
          {best?.bestScore !== undefined ? (
            <>
              <span className={styles.label}>Your best</span>
              <span className={styles.bestValue}>
                <Stars n={best.bestStars ?? 1} size={13} /> {best.bestWpm} wpm ·{" "}
                {best.bestAccuracy}% · {best.bestScore.toLocaleString()}
              </span>
            </>
          ) : (
            <span className={styles.label}>Not practiced yet</span>
          )}
        </div>
        {actions && <div className={styles.actions}>{actions}</div>}
      </section>

      {/* ---------- steps ---------- */}
      {steps.length > 1 && (
        <section className={styles.section} aria-labelledby="steps-title">
          <h2 id="steps-title" className={styles.heading}>
            Steps · {Math.min(done, steps.length)} of {steps.length} done
          </h2>
          <ol className={styles.steps}>
            {steps.map((b, i) => {
              const state =
                i < done ? "done" : i === current ? "current" : "todo";
              return (
                <li
                  key={i}
                  className={cx(styles.step, styles[state])}
                  aria-current={state === "current" ? "step" : undefined}
                >
                  <span className={styles.marker} aria-hidden="true">
                    {state === "done" ? <Icon.Check size={12} /> : i + 1}
                  </span>
                  <div className={styles.stepBody}>
                    <div className={styles.stepName}>
                      Step {i + 1}
                      {state === "current" && breakNext && (
                        <span className={styles.next}>next</span>
                      )}
                      {state === "done" && (
                        <span className={styles.visuallyHidden}> (done)</span>
                      )}
                    </div>
                    {b.explain && (
                      <p className={styles.oneLine}>
                        {firstSentence(b.explain)}
                      </p>
                    )}
                  </div>
                </li>
              );
            })}
          </ol>
        </section>
      )}

      {/* ---------- controls ---------- */}
      <section className={styles.section} aria-labelledby="controls-title">
        <h2 id="controls-title" className={styles.heading}>
          Controls
        </h2>
        {inRun && (
          <div className={styles.row}>
            {phase === "paused" ? (
              <Button variant="secondary" size="sm" onClick={onResume}>
                <Icon.Play />
                Resume <Kbd>Esc</Kbd>
              </Button>
            ) : (
              <Button variant="secondary" size="sm" onClick={onPause}>
                <Icon.Pause />
                Pause <Kbd>Esc</Kbd>
              </Button>
            )}
            <Button variant="ghost" size="sm" onClick={onRestart}>
              <Icon.Restart />
              Restart
            </Button>
          </div>
        )}

        <div className={styles.label} id="mode-label">
          Mode
        </div>
        <div
          className={styles.segmented}
          role="radiogroup"
          aria-labelledby="mode-label"
        >
          {modes.map((m) => (
            <button
              key={m}
              role="radio"
              aria-checked={mode === m}
              disabled={inRun}
              title={MODE_DESC[m]}
              onClick={() => onChange({ playMode: m })}
            >
              {MODE_NAMES[m]}
            </button>
          ))}
        </div>
        <p className={styles.modeDesc}>{MODE_DESC[mode]}</p>
        {mode === "sprint" && (
          <div
            className={styles.segmented}
            role="group"
            aria-label="Time limit"
          >
            {([30, 60, 120] as SprintSecs[]).map((sec) => (
              <button
                key={sec}
                aria-pressed={settings.sprintSecs === sec}
                disabled={inRun}
                onClick={() => onChange({ sprintSecs: sec })}
              >
                {sec}s
              </button>
            ))}
          </div>
        )}
        {inRun && (
          <p className={styles.muted}>
            Mode changes are possible before or after a run.
          </p>
        )}

        <div className={styles.toggles}>
          <Toggle
            checked={settings.keyboard}
            onChange={() => onChange({ keyboard: !settings.keyboard })}
          >
            Keyboard guide
          </Toggle>
          <Toggle
            checked={settings.sound}
            onChange={() => onChange({ sound: !settings.sound })}
          >
            Sound
          </Toggle>
        </div>
      </section>
    </aside>
  );
}
