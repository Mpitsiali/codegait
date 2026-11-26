"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { coachMessage } from "../../../lib/coach";
import { keyPoints, MODE_NAMES, score, stars, STAR_RULES, type PlayMode } from "../../../lib/game";
import { effectiveMode, fullTarget, initPlay, reduce, shownEngine, type PlayAction, type PlayConfig, type PlayState } from "../../../lib/play";
import type { RunOutcome, SnippetBest } from "../../../lib/progress";
import { combine } from "../../../lib/session";
import { loadSettings, saveSettings, type Settings, type SprintSecs } from "../../../lib/settings";
import { blockIndexAt, type Snippet } from "../../../lib/snippets";
import { Button, Icon, Kbd, Notice, Prose, Stars, Tags, Toggle, cx, withKeys } from "../ui";
import CodePane from "./CodePane";
import Hands from "./Hands";
import Hud, { type HudExtra } from "./Hud";
import Keyboard, { fingerHint, fingersFor } from "./Keyboard";
import Results, { type RunSummary } from "./Results";
import { play } from "./sounds";
import styles from "./PlaySession.module.css";

const INTERACTIVE = "button, a, input, select, textarea, summary, [role='radio']";

export default function PlaySession({
  snippet,
  best,
  nextHref,
  onFinish,
}: {
  snippet: Snippet;
  best?: SnippetBest;
  nextHref: string;
  /** Records the run; the returned outcome (new best, achievements) shows on the results screen. */
  onFinish: (summary: RunSummary) => RunOutcome | undefined;
}) {
  const steps = useMemo(() => snippet.blocks.map((b) => b.code), [snippet]);
  const [settings, setSettings] = useState<Settings>(loadSettings);
  const configFor = useCallback(
    (s: Settings): PlayConfig => ({ mode: s.playMode, sprintSecs: s.sprintSecs, steps }),
    [steps],
  );

  const [state, setState] = useState<PlayState>(() => initPlay(configFor(settings)));
  const [outcome, setOutcome] = useState<RunOutcome | undefined>();
  const [capsLock, setCapsLock] = useState(false);
  const [showOptions, setShowOptions] = useState(false);
  const [touchOnly] = useState(() => window.matchMedia("(pointer: coarse) and (hover: none)").matches);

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

    if (soundRef.current && next.last !== prev.last && next.last) play(next.last.ok ? "key" : "error");
    if (soundRef.current && next.phase === "break" && prev.phase !== "break") play("round");

    if (next.phase === "results" && recordedRun.current !== next.runId) {
      recordedRun.current = next.runId;
      const summary = summarize(next);
      const out = summary.combined.keystrokes > 0 ? onFinishRef.current(summary) : undefined;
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
      const onControl = e.target instanceof Element && e.target.closest(INTERACTIVE) !== null;

      if (e.key === "Escape") {
        if (phase === "start" || phase === "results") return;
        e.preventDefault();
        return act({ type: "key", key: "Escape", now: Date.now() });
      }
      if (phase === "results" || phase === "paused") return;
      // On the start screen, Enter/Space on a focused button belongs to that button.
      if ((phase === "start" || phase === "break") && onControl && (e.key === "Enter" || e.key === " ")) return;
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
  const running = state.phase === "playing" && (state.engine?.startedAt != null || state.done.length > 0);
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
    afterNote = left > 0 ? `${left} more ${left === 1 ? "step" : "steps"} after this one` : undefined;
    const doneChars = before.reduce((n, code) => n + code.length + 1, 0);
    progress = (doneChars + (engine?.cursor ?? 0)) / full.length;
  } else if (mode === "sprint") {
    progress = state.endAt ? 1 - Math.max(0, state.endAt - state.now) / (state.config.sprintSecs * 1000) : 0;
  } else {
    progress = (engine?.cursor ?? 0) / full.length;
  }
  progress = Math.min(1, Math.max(0, progress));

  const activeStep = rounds ? state.round : engine ? blockIndexAt(snippet, engine.cursor) : 0;
  const typing = phase === "playing" || phase === "countdown";
  const nextChar = typing && engine && engine.cursor < engine.target.length ? engine.target[engine.cursor] : null;
  const nudge = state.last && !state.last.ok ? state.last.n : 0;

  const remaining = state.endAt ? Math.max(0, state.endAt - state.now) : state.config.sprintSecs * 1000;
  const extra: HudExtra =
    mode === "sprint"
      ? { value: `${(remaining / 1000).toFixed(1)}s`, label: "time left", warn: state.endAt !== null && remaining < 10_000 }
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
        <div className={styles.card} role="dialog" aria-modal="true" aria-labelledby="paused-title">
          <h2 id="paused-title" className={styles.cardTitle}>
            <Icon.Pause /> Paused
          </h2>
          <p className={styles.cardText}>The timer is stopped.</p>
          <div className={styles.cardActions}>
            <Button variant="primary" onClick={() => act({ type: "resume", now: Date.now() })} autoFocus>
              <Icon.Play />
              Resume <Kbd>Esc</Kbd>
            </Button>
            <Button onClick={start}>
              <Icon.Restart />
              Restart
            </Button>
            <Button href="/" variant="ghost">
              Quit to library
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
        <div className={styles.card} role="dialog" aria-labelledby="step-done-title">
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
          <Button variant="primary" size="lg" onClick={() => act({ type: "next" })}>
            Start step {state.round + 2} <Kbd>Enter</Kbd>
          </Button>
        </div>
      </div>
    );
  }

  const header = (
    <>
      <span className={styles.paneLang}>{snippet.language}</span>
      {mode === "sprint" && state.done.length > 0 && <span className={styles.loopTag}>loop {state.done.length + 1}</span>}
      <div className={styles.progressTrack} role="progressbar" aria-label="Progress" aria-valuenow={Math.round(progress * 100)}>
        <div className={styles.progressFill} style={{ transform: `scaleX(${progress})` }} />
      </div>
      <span className={styles.paneCount}>{Math.round(progress * 100)}%</span>
    </>
  );

  const step = snippet.blocks[activeStep];
  const results = phase === "results";
  const CoachIcon = coach.tone === "bad" ? Icon.Alert : coach.tone === "good" ? Icon.Check : Icon.Info;

  return (
    <div className={styles.session}>
      <header className={styles.head}>
        <Tags items={[snippet.language, snippet.concept]} />
        <h1 className={styles.title}>{snippet.title}</h1>
      </header>

      {touchOnly && (
        <Notice tone="warn">This needs a physical keyboard. Connect one, or come back on a computer.</Notice>
      )}

      {results ? (
        <Results
          summary={summarize(state)}
          outcome={outcome}
          quiz={snippet.quiz}
          nextHref={nextHref}
          onRetry={start}
          onChangeMode={() => {
            setShowOptions(true);
            act({ type: "menu" });
          }}
        />
      ) : (
        <>
          {phase === "start" ? (
            <StartCard
              snippet={snippet}
              settings={settings}
              best={best}
              showOptions={showOptions}
              onToggleOptions={() => setShowOptions(!showOptions)}
              onChange={updateSettings}
              onStart={start}
            />
          ) : (
            <>
              <Hud score={keyPoints(c.log)} streak={c.streak} wpm={c.wpm} accuracy={c.accuracy} extra={extra} />
              <div className={cx(styles.coach, styles[`coach_${coach.tone}`])}>
                <CoachIcon />
                <span className={styles.coachText} role="status" aria-live="polite">
                  {withKeys(coach.text)}
                </span>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => act({ type: phase === "paused" ? "resume" : "pause", now: Date.now() })}
                >
                  {phase === "paused" ? <Icon.Play /> : <Icon.Pause />}
                  {phase === "paused" ? "Resume" : "Pause"} <Kbd>Esc</Kbd>
                </Button>
              </div>
              {step?.explain && (
                <div className={styles.stepCard}>
                  <div className={styles.stepLabel}>
                    {steps.length > 1 ? `Step ${activeStep + 1} of ${steps.length}` : "What this code does"}
                  </div>
                  <Prose text={step.explain} />
                </div>
              )}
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
          />

          {settings.keyboard && phase !== "start" && (
            <div className={styles.guide}>
              <Keyboard next={nextChar} last={state.last} />
              <Hands active={fingersFor(nextChar)} n={state.last?.n ?? 0} hint={fingerHint(nextChar)} />
            </div>
          )}

          <div className={styles.toggles}>
            <Toggle checked={settings.keyboard} onChange={() => updateSettings({ keyboard: !settings.keyboard })}>
              Keyboard guide
            </Toggle>
            <Toggle checked={settings.sound} onChange={() => updateSettings({ sound: !settings.sound })}>
              Sound
            </Toggle>
          </div>
        </>
      )}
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

function StartCard({
  snippet,
  settings,
  best,
  showOptions,
  onToggleOptions,
  onChange,
  onStart,
}: {
  snippet: Snippet;
  settings: Settings;
  best?: SnippetBest;
  showOptions: boolean;
  onToggleOptions: () => void;
  onChange: (patch: Partial<Settings>) => void;
  onStart: () => void;
}) {
  const steps = snippet.blocks.length;
  const chars = snippet.blocks.reduce((n, b) => n + b.code.length + 1, -1);
  const modes: PlayMode[] = steps > 1 ? ["rounds", "sprint", "full"] : ["full", "sprint"];
  const current: PlayMode = settings.playMode === "rounds" && steps < 2 ? "full" : settings.playMode;
  const desc: Record<PlayMode, string> = {
    rounds: `One step at a time (${steps} steps), with its explanation and a short break between each.`,
    sprint: "Type as much as you can before the timer runs out. The code starts over if you finish.",
    full: `All ${chars} characters in one go.`,
  };
  const modeLine = current === "sprint" ? `${MODE_NAMES.sprint}, ${settings.sprintSecs}s` : MODE_NAMES[current];

  return (
    <div className={styles.start}>
      {snippet.summary && <Prose text={snippet.summary} className={styles.summary} />}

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
            Or just start typing ·{" "}
            <button className={styles.linkBtn} onClick={onToggleOptions} aria-expanded={showOptions}>
              {showOptions ? "Hide options" : "Change mode"}
            </button>
          </span>
        </div>
        {best?.bestScore !== undefined && (
          <div className={styles.startBest}>
            <span className={styles.hint}>Your best</span>
            <span>
              <Stars n={best.bestStars ?? 1} size={13} /> {best.bestWpm} wpm · {best.bestAccuracy}% ·{" "}
              {best.bestScore.toLocaleString()}
            </span>
          </div>
        )}
      </div>

      <div className={styles.starRules}>
        <span>
          <Stars n={1} size={12} label={false} /> finish
        </span>
        <span>
          <Stars n={2} size={12} label={false} /> {STAR_RULES[0].wpm} wpm + {STAR_RULES[0].accuracy}%
        </span>
        <span>
          <Stars n={3} size={12} label={false} /> {STAR_RULES[1].wpm} wpm + {STAR_RULES[1].accuracy}%
        </span>
      </div>

      {showOptions && (
        <div className={styles.options}>
          <div className={styles.optionLabel} id="mode-label">
            Mode
          </div>
          <div className={styles.tiles} role="radiogroup" aria-labelledby="mode-label">
            {modes.map((m) => (
              <button
                key={m}
                role="radio"
                aria-checked={current === m}
                className={cx(styles.tile, current === m && styles.tileOn)}
                onClick={() => onChange({ playMode: m })}
              >
                <span className={styles.tileTitle}>{MODE_NAMES[m]}</span>
                <span className={styles.tileDesc}>{desc[m]}</span>
              </button>
            ))}
          </div>
          {current === "sprint" && (
            <>
              <div className={styles.optionLabel} id="time-label">
                Time
              </div>
              <div className={styles.segmented} role="group" aria-labelledby="time-label">
                {([30, 60, 120] as SprintSecs[]).map((sec) => (
                  <button key={sec} aria-pressed={settings.sprintSecs === sec} onClick={() => onChange({ sprintSecs: sec })}>
                    {sec} seconds
                  </button>
                ))}
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}
