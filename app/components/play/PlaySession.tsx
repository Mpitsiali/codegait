"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { learnHref } from "../../../lib/catalog";
import { coachMessage } from "../../../lib/coach";
import {
  keyPoints,
  MODE_NAMES,
  score,
  stars,
  STAR_RULES,
  type PlayMode,
} from "../../../lib/game";
import {
  effectiveMode,
  fullTarget,
  initPlay,
  reduce,
  shownEngine,
  type PlayAction,
  type PlayConfig,
  type PlayState,
} from "../../../lib/play";
import type { RunOutcome, SnippetBest } from "../../../lib/progress";
import { combine } from "../../../lib/session";
import {
  loadSettings,
  saveSettings,
  type Settings,
} from "../../../lib/settings";
import { commentToken, withNotes } from "../../../lib/comments";
import { blockIndexAt, type Snippet } from "../../../lib/snippets";
import { Button, Icon, Kbd, Notice, Stars, cx, withKeys } from "../ui";
import CodePane from "./CodePane";
import Hands from "./Hands";
import Hud, { type HudExtra } from "./Hud";
import Keyboard, { fingerHint, fingersFor } from "./Keyboard";
import Results, { type RunSummary } from "./Results";
import ExplainPanel from "./ExplainPanel";
import SidePanel from "./SidePanel";
import { play } from "./sounds";
import styles from "./PlaySession.module.css";

const INTERACTIVE =
  "button, a, input, select, textarea, summary, [role='radio']";

export default function PlaySession({
  snippet,
  best,
  nextHref,
  actions,
  notice,
  onFinish,
}: {
  snippet: Snippet;
  best?: SnippetBest;
  nextHref: string;
  /** Edit / share buttons, shown in the side panel. */
  actions?: ReactNode;
  /** Shown above the code (e.g. "someone shared this"). */
  notice?: ReactNode;
  /** Records the run; the returned outcome (new best, achievements) shows on the results screen. */
  onFinish: (summary: RunSummary) => RunOutcome | undefined;
}) {
  // Code comments are pulled out (never typed) and shown as notes beside their line.
  const annotated = useMemo(() => withNotes(snippet), [snippet]);
  const steps = useMemo(
    () => annotated.snippet.blocks.map((b) => b.code),
    [annotated],
  );
  const [settings, setSettings] = useState<Settings>(loadSettings);
  const configFor = useCallback(
    (s: Settings): PlayConfig => ({
      mode: s.playMode,
      sprintSecs: s.sprintSecs,
      steps,
    }),
    [steps],
  );

  const [state, setState] = useState<PlayState>(() =>
    initPlay(configFor(settings)),
  );
  const [outcome, setOutcome] = useState<RunOutcome | undefined>();
  const [capsLock, setCapsLock] = useState(false);
  const [touchOnly] = useState(
    () => window.matchMedia("(pointer: coarse) and (hover: none)").matches,
  );

  // Refs so event listeners and timers always see the latest values without re-subscribing.
  const stateRef = useRef(state);
  const onFinishRef = useRef(onFinish);
  const soundRef = useRef(settings.sound);
  const recordedRun = useRef(0);
  useEffect(() => {
    onFinishRef.current = onFinish;
    soundRef.current = settings.sound;
  });

  /** Apply an action. Runs in event handlers and timers, never during render, so side effects are safe here. */
  const act = useCallback((a: PlayAction) => {
    const prev = stateRef.current;
    const next = reduce(prev, a);
    if (next === prev) return;
    stateRef.current = next;
    setState(next);

    if (soundRef.current && next.last !== prev.last && next.last)
      play(next.last.ok ? "key" : "error");
    if (soundRef.current && next.phase === "break" && prev.phase !== "break")
      play("round");

    if (next.phase === "results" && recordedRun.current !== next.runId) {
      recordedRun.current = next.runId;
      const summary = summarize(next);
      const out =
        summary.combined.keystrokes > 0
          ? onFinishRef.current(summary)
          : undefined;
      setOutcome(out);
      if (soundRef.current) play("finish");
    }
  }, []);

  function updateSettings(patch: Partial<Settings>) {
    const next = { ...settings, ...patch };
    setSettings(next);
    saveSettings(next);
    act({ type: "configure", config: configFor(next) });
  }

  // Keys are read at the window level: typing works wherever focus is, no "click to continue".
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey || e.isComposing) return;
      setCapsLock(e.getModifierState?.("CapsLock") ?? false);
      const phase = stateRef.current.phase;
      const onControl =
        e.target instanceof Element && e.target.closest(INTERACTIVE) !== null;

      if (e.key === "Escape") {
        if (phase === "start" || phase === "results") return;
        e.preventDefault();
        return act({ type: "key", key: "Escape", now: Date.now() });
      }
      if (phase === "results" || phase === "paused") return;
      // On the start screen, Enter/Space on a focused button belongs to that button.
      if (
        (phase === "start" || phase === "break") &&
        onControl &&
        (e.key === "Enter" || e.key === " ")
      )
        return;
      if (e.key.length === 1 || e.key === "Enter") {
        e.preventDefault(); // Space would scroll, "/" would open quick-find
        act({ type: "key", key: e.key, now: Date.now(), repeat: e.repeat });
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [act]);

  // 3-2-1.
  useEffect(() => {
    if (state.phase !== "countdown") return;
    const id = setTimeout(() => act({ type: "countdown" }), 550);
    return () => clearTimeout(id);
  }, [state.phase, state.count, act]);

  // Clock for live wpm and the timed-mode deadline.
  const running =
    state.phase === "playing" &&
    (state.engine?.startedAt != null || state.done.length > 0);
  useEffect(() => {
    if (!running) return;
    const id = setInterval(() => act({ type: "tick", now: Date.now() }), 100);
    return () => clearInterval(id);
  }, [running, act]);

  const start = () => act({ type: "start", now: Date.now() });

  // ---------- derived view state ----------
  const mode = effectiveMode(state.config);
  const rounds = mode === "rounds";
  const phase = state.phase;
  const engine = shownEngine(state);
  const engines = state.engine ? [...state.done, state.engine] : state.done;
  const c = combine(engines, state.now);
  const full = fullTarget(state.config);

  let paneTarget = full;
  let before: string[] = [];
  let afterNote: string | undefined;
  let progress = 0;
  if (rounds && phase !== "start") {
    paneTarget = steps[state.round];
    before = steps.slice(0, state.round);
    const left = steps.length - state.round - 1;
    afterNote =
      left > 0
        ? `${left} more ${left === 1 ? "step" : "steps"} after this one`
        : undefined;
    const doneChars = before.reduce((n, code) => n + code.length + 1, 0);
    progress = (doneChars + (engine?.cursor ?? 0)) / full.length;
  } else if (mode === "sprint") {
    progress = state.endAt
      ? 1 -
        Math.max(0, state.endAt - state.now) / (state.config.sprintSecs * 1000)
      : 0;
  } else {
    progress = (engine?.cursor ?? 0) / full.length;
  }
  progress = Math.min(1, Math.max(0, progress));

  // Notes for the lines in the code pane, and the full note of the line being typed.
  const perStep = rounds && phase !== "start";
  const paneNotes = perStep
    ? annotated.notes[state.round]
    : annotated.notes.flat();
  const beforeNotes = perStep
    ? annotated.notes.slice(0, state.round).flat()
    : [];
  const cursorLine = engine
    ? paneTarget.slice(0, engine.cursor).split("\n").length - 1
    : -1;
  const lineNote =
    engine && phase !== "start" && phase !== "results"
      ? (paneNotes[cursorLine] ?? "")
      : "";

  const activeStep = rounds
    ? state.round
    : engine
      ? blockIndexAt(annotated.snippet, engine.cursor)
      : 0;
  const typing = phase === "playing" || phase === "countdown";
  const nextChar =
    typing && engine && engine.cursor < engine.target.length
      ? engine.target[engine.cursor]
      : null;
  const nudge = state.last && !state.last.ok ? state.last.n : 0;

  const remaining = state.endAt
    ? Math.max(0, state.endAt - state.now)
    : state.config.sprintSecs * 1000;
  const extra: HudExtra =
    mode === "sprint"
      ? {
          value: `${(remaining / 1000).toFixed(1)}s`,
          label: "time left",
          warn: state.endAt !== null && remaining < 10_000,
        }
      : rounds
        ? { value: `${state.round + 1}/${steps.length}`, label: "step" }
        : { value: `${Math.round(progress * 100)}%`, label: "done" };

  const coach = coachMessage(state, { capsLock });

  let overlay: ReactNode = null;
  if (phase === "countdown") {
    overlay = (
      <div className={styles.overlay}>
        <span key={state.count} className={styles.countdown} aria-live="off">
          {state.count}
        </span>
      </div>
    );
  } else if (phase === "paused") {
    overlay = (
      <div className={styles.overlay}>
        <div
          className={styles.card}
          role="dialog"
          aria-modal="true"
          aria-labelledby="paused-title"
        >
          <h2 id="paused-title" className={styles.cardTitle}>
            <Icon.Pause /> Paused
          </h2>
          <p className={styles.cardText}>The timer is stopped.</p>
          <div className={styles.cardActions}>
            <Button
              variant="primary"
              onClick={() => act({ type: "resume", now: Date.now() })}
              autoFocus
            >
              <Icon.Play />
              Resume <Kbd>Esc</Kbd>
            </Button>
            <Button onClick={start}>
              <Icon.Restart />
              Restart
            </Button>
            <Button href={learnHref(snippet.id)} variant="ghost">
              Quit to snippets
            </Button>
          </div>
        </div>
      </div>
    );
  } else if (phase === "break") {
    const r = state.done[state.done.length - 1];
    const rc = combine([r], r.finishedAt ?? state.now);
    const prevLog = state.done.slice(0, -1).flatMap((e) => e.log);
    const pts = keyPoints([...prevLog, ...r.log]) - keyPoints(prevLog);
    overlay = (
      <div className={styles.overlay}>
        <div
          className={styles.card}
          role="dialog"
          aria-labelledby="step-done-title"
        >
          <h2 id="step-done-title" className={styles.cardTitle}>
            <span className={styles.doneIcon}>
              <Icon.Check />
            </span>
            Step {state.round + 1} done
            <span className={styles.points}>+{pts.toLocaleString()}</span>
          </h2>
          <p className={styles.cardText}>
            {Math.round(rc.wpm)} wpm · {Math.round(rc.accuracy)}% accuracy
          </p>
          <Button
            variant="primary"
            size="lg"
            onClick={() => act({ type: "next" })}
          >
            Start step {state.round + 2} <Kbd>Enter</Kbd>
          </Button>
        </div>
      </div>
    );
  }

  const header = (
    <>
      <span className={styles.paneLang}>{snippet.language}</span>
      {mode === "sprint" && state.done.length > 0 && (
        <span className={styles.loopTag}>loop {state.done.length + 1}</span>
      )}
      <div
        className={styles.progressTrack}
        role="progressbar"
        aria-label="Progress"
        aria-valuenow={Math.round(progress * 100)}
      >
        <div
          className={styles.progressFill}
          style={{ transform: `scaleX(${progress})` }}
        />
      </div>
      <span className={styles.paneCount}>{Math.round(progress * 100)}%</span>
    </>
  );

  const results = phase === "results";
  const CoachIcon =
    coach.tone === "bad"
      ? Icon.Alert
      : coach.tone === "good"
        ? Icon.Check
        : Icon.Info;

  // Steps list in the side panel: how many are done, and which one is open.
  const inBreak =
    phase === "break" || (phase === "paused" && state.resumeTo === "break");
  const doneSteps = results
    ? steps.length
    : rounds
      ? state.round + (inBreak ? 1 : 0)
      : phase === "start"
        ? 0
        : activeStep;
  const currentStep = results ? -1 : rounds ? doneSteps : activeStep;
  // The right panel only makes sense while there's an explanation or a note to read.
  const hasExplanations = snippet.blocks.some((b) => b.explain);
  const hasNotes = annotated.count > 0;
  const showExplain = !results && (hasExplanations || hasNotes);

  return (
    <div
      className={cx(
        styles.layout,
        showExplain && styles.withExplain,
        hasNotes && settings.notes && styles.hasNotes,
      )}
    >
      <div className={styles.sideArea}>
        <SidePanel
          snippet={snippet}
          best={best}
          actions={actions}
          phase={phase}
          done={doneSteps}
          current={currentStep}
          breakNext={rounds && inBreak}
          settings={settings}
          mode={mode}
          onChange={updateSettings}
          onPause={() => act({ type: "pause", now: Date.now() })}
          onResume={() => act({ type: "resume", now: Date.now() })}
          onRestart={start}
        />
      </div>

      {showExplain && (
        <div className={styles.explainArea}>
          <ExplainPanel
            snippet={snippet}
            current={currentStep}
            breakNext={rounds && inBreak}
            showStep={hasExplanations}
            hasNotes={hasNotes}
            lineNote={lineNote}
            commentToken={commentToken(snippet.language) ?? undefined}
          />
        </div>
      )}

      <div className={styles.main}>
        {notice}
        {touchOnly && (
          <Notice tone="warn">
            This needs a physical keyboard. Connect one, or come back on a
            computer.
          </Notice>
        )}

        {results ? (
          <Results
            summary={summarize(state)}
            outcome={outcome}
            quiz={snippet.quiz}
            nextHref={nextHref}
            onRetry={start}
          />
        ) : (
          <>
            {phase === "start" ? (
              <StartBar
                mode={mode}
                sprintSecs={settings.sprintSecs}
                onStart={start}
              />
            ) : (
              <>
                <Hud
                  score={keyPoints(c.log)}
                  streak={c.streak}
                  wpm={c.wpm}
                  accuracy={c.accuracy}
                  extra={extra}
                />
                <div
                  className={cx(styles.coach, styles[`coach_${coach.tone}`])}
                >
                  <CoachIcon />
                  <span
                    className={styles.coachText}
                    role="status"
                    aria-live="polite"
                  >
                    {withKeys(coach.text)}
                  </span>
                  {phase !== "paused" && (
                    <span className={styles.coachHint}>
                      <Kbd>Esc</Kbd> pause
                    </span>
                  )}
                </div>
              </>
            )}

            <CodePane
              target={paneTarget}
              engine={phase === "start" ? null : engine}
              before={before}
              afterNote={afterNote}
              live={phase === "playing"}
              nudge={nudge}
              overlay={overlay}
              header={header}
              notes={paneNotes}
              beforeNotes={beforeNotes}
              commentToken={commentToken(snippet.language) ?? undefined}
              notesOpen={settings.notes}
              onToggleNotes={() => updateSettings({ notes: !settings.notes })}
              notesWidth={settings.notesWidth}
              onNotesWidth={(notesWidth) => updateSettings({ notesWidth })}
            />

            {settings.keyboard && phase !== "start" && (
              <div className={styles.guide}>
                <Keyboard next={nextChar} last={state.last} />
                <Hands
                  active={fingersFor(nextChar)}
                  n={state.last?.n ?? 0}
                  hint={fingerHint(nextChar)}
                />
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}

/** The finished run's numbers: what gets recorded and what the results screen shows. */
function summarize(s: PlayState): RunSummary {
  const combined = combine(s.done, s.finishedAt ?? s.now);
  return {
    mode: effectiveMode(s.config),
    combined,
    score: score(combined.log, combined.accuracy),
    stars: stars(combined.wpm, combined.accuracy),
  };
}

/** Above the code before a run: the Start button, what the run will be, and what earns stars. */
function StartBar({
  mode,
  sprintSecs,
  onStart,
}: {
  mode: PlayMode;
  sprintSecs: number;
  onStart: () => void;
}) {
  const modeLine =
    mode === "sprint"
      ? `${MODE_NAMES.sprint}, ${sprintSecs}s`
      : MODE_NAMES[mode];
  return (
    <div className={styles.start}>
      <div className={styles.startRow}>
        <Button variant="primary" size="lg" onClick={onStart}>
          <Icon.Play />
          Start <Kbd>Enter</Kbd>
        </Button>
        <div className={styles.startMeta}>
          <span>
            <b>{modeLine}</b> · wrong keys are blocked
          </span>
          <span className={styles.hint}>
            Or just start typing. Change the mode in the panel on the left.
          </span>
        </div>
      </div>
      <div className={styles.starRules}>
        <span>
          <Stars n={1} size={12} label={false} /> finish
        </span>
        <span>
          <Stars n={2} size={12} label={false} /> {STAR_RULES[0].wpm} wpm +{" "}
          {STAR_RULES[0].accuracy}%
        </span>
        <span>
          <Stars n={3} size={12} label={false} /> {STAR_RULES[1].wpm} wpm +{" "}
          {STAR_RULES[1].accuracy}%
        </span>
      </div>
    </div>
  );
}
