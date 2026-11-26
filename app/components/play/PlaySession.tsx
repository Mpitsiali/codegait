"use client";

import { useEffect, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { createEngine, finish, needsFixing, press, type EngineState } from "../../../lib/engine";
import { keyPoints, score, stars, type PlayMode } from "../../../lib/game";
import type { RunOutcome, SnippetBest } from "../../../lib/progress";
import { combine } from "../../../lib/session";
import { loadSettings, saveSettings, type Settings, type SprintSecs } from "../../../lib/settings";
import { blockIndexAt, snippetTarget, type Snippet } from "../../../lib/snippets";
import { Prose } from "../ui";
import t from "../typing.module.css";
import CodePane from "./CodePane";
import Hands from "./Hands";
import Hud from "./Hud";
import Keyboard, { fingerHint, fingersFor, type LastPress } from "./Keyboard";
import Results, { type RunSummary } from "./Results";
import { play } from "./sounds";
import styles from "./play.module.css";

type Phase = "pick" | "countdown" | "playing" | "break" | "results";

export const MODE_NAMES: Record<PlayMode, string> = {
  rounds: "Step by step",
  sprint: "Timed",
  full: "All at once",
};

const Key = ({ children }: { children: ReactNode }) => <kbd className={styles.key2}>{children}</kbd>;

export default function PlaySession({
  snippet,
  best,
  onFinish,
}: {
  snippet: Snippet;
  best?: SnippetBest;
  /** Records the run and returns XP/achievement outcome for the results screen. */
  onFinish: (summary: RunSummary) => RunOutcome | undefined;
}) {
  const full = useMemo(() => snippetTarget(snippet), [snippet]);
  const blocks = snippet.blocks;

  const [settings, setSettings] = useState<Settings>(loadSettings);
  const [phase, setPhase] = useState<Phase>("pick");
  const [showOptions, setShowOptions] = useState(false);
  const [count, setCount] = useState(3);
  const [round, setRound] = useState(0);
  /** Finished rounds (step by step) or loops (timed). */
  const [done, setDone] = useState<EngineState[]>([]);
  const [engine, setEngine] = useState<EngineState | null>(null);
  const [endAt, setEndAt] = useState<number | null>(null);
  const [now, setNow] = useState(0);
  const [last, setLast] = useState<LastPress | null>(null);
  const [flash, setFlash] = useState(false);
  const [focused, setFocused] = useState(false);
  const [result, setResult] = useState<{ summary: RunSummary; outcome?: RunOutcome } | null>(null);
  const boxRef = useRef<HTMLDivElement>(null);
  /** Set once a session is recorded, so a late timer tick can't record it twice. */
  const ended = useRef(false);
  const [touchOnly] = useState(() => window.matchMedia("(pointer: coarse) and (hover: none)").matches);

  const mode = settings.playMode;
  const rounds = mode === "rounds" && blocks.length > 1;

  function updateSettings(patch: Partial<Settings>) {
    const next = { ...settings, ...patch };
    setSettings(next);
    saveSettings(next);
    // Clicking a setting moves focus to that button; give it back so keys reach the code.
    requestAnimationFrame(() => boxRef.current?.focus());
  }

  function start() {
    ended.current = false;
    setRound(0);
    setDone([]);
    setEngine(createEngine(rounds ? blocks[0].code : full, settings.errorMode));
    setEndAt(null);
    setNow(0);
    setLast(null);
    setResult(null);
    setShowOptions(false);
    setCount(3);
    setPhase("countdown");
  }

  function nextRound() {
    const r = round + 1;
    setRound(r);
    setEngine(createEngine(blocks[r].code, settings.errorMode));
    setPhase("playing");
  }

  function finishSession(all: EngineState[], endT: number, m: PlayMode) {
    if (ended.current) return;
    ended.current = true;
    const combined = combine(all, endT);
    const summary: RunSummary = {
      mode: m,
      combined,
      score: score(combined.log, combined.accuracy),
      stars: stars(combined.wpm, combined.accuracy),
    };
    const outcome = combined.keystrokes > 0 ? onFinish(summary) : undefined;
    setResult({ summary, outcome });
    setDone(all);
    setEngine(null);
    setPhase("results");
    if (settings.sound) play(outcome && outcome.after.level > outcome.before.level ? "level" : "finish");
  }

  // Latest state for timers (interval callbacks would otherwise see stale values).
  const live = useRef({ done, engine, finishSession, start });
  useEffect(() => {
    live.current = { done, engine, finishSession, start };
  });

  // 3-2-1 countdown.
  useEffect(() => {
    if (phase !== "countdown") return;
    const id = setTimeout(() => (count <= 1 ? setPhase("playing") : setCount(count - 1)), 550);
    return () => clearTimeout(id);
  }, [phase, count]);

  // Keep keyboard focus on the code whenever it is on screen.
  useEffect(() => {
    if (phase !== "results") boxRef.current?.focus();
  }, [phase]);

  // Clock: live WPM, and the timed-mode deadline.
  const running = phase === "playing" && (engine?.startedAt != null || done.length > 0);
  useEffect(() => {
    if (!running) return;
    const id = setInterval(() => {
      const tNow = Date.now();
      setNow(tNow);
      if (endAt !== null && tNow >= endAt) {
        const { done: d, engine: e, finishSession: end } = live.current;
        end(e ? [...d, finish(e, endAt)] : d, endAt, "sprint");
      }
    }, 100);
    return () => clearInterval(id);
  }, [running, endAt]);

  // Esc on the results screen plays again (focus is on the buttons there, not the code).
  useEffect(() => {
    if (phase !== "results") return;
    const onKey = (e: globalThis.KeyboardEvent) => {
      if (e.key === "Escape") live.current.start();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [phase]);

  function onKeyDown(e: KeyboardEvent<HTMLDivElement>) {
    if (e.ctrlKey || e.metaKey || e.altKey || e.nativeEvent.isComposing) return;
    if (e.key === "Escape") {
      e.preventDefault();
      if (phase !== "pick") start();
      return;
    }
    if (phase === "pick") {
      if (e.key === "Enter") {
        e.preventDefault();
        start();
      }
      return;
    }
    if (phase === "break") {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        nextRound();
      }
      return;
    }
    if (phase !== "playing" || !engine) return;
    // Stop Space scrolling, Tab leaving the box, "/" opening quick-find.
    if (e.key.length === 1 || e.key === "Backspace" || e.key === "Enter" || e.key === "Tab") e.preventDefault();

    const tNow = Date.now();
    if (endAt !== null && tNow >= endAt) return;
    const next = press(engine, e.key, tNow);
    if (next === engine) return;
    setNow(tNow);

    if (next.log.length > engine.log.length) {
      const ev = next.log[next.log.length - 1];
      setLast({ ch: e.key === "Enter" ? "\n" : e.key, ok: ev.ok, n: (last?.n ?? 0) + 1 });
      if (!ev.ok) {
        setFlash(true);
        setTimeout(() => setFlash(false), 150);
      }
      if (settings.sound) play(ev.ok ? "key" : "error");
    }

    if (mode === "sprint" && endAt === null && next.startedAt !== null) {
      setEndAt(next.startedAt + settings.sprintSecs * 1000);
    }

    if (next.finishedAt === null) {
      setEngine(next);
    } else if (rounds) {
      const all = [...done, next];
      if (round + 1 < blocks.length) {
        setDone(all);
        setEngine(null);
        setPhase("break");
        if (settings.sound) play("round");
      } else finishSession(all, next.finishedAt, "rounds");
    } else if (mode === "sprint") {
      // Finished the code before time ran out: go around again.
      setDone([...done, next]);
      setEngine(createEngine(full, settings.errorMode));
    } else {
      finishSession([next], next.finishedAt, mode);
    }
  }

  // ---------- derived view state ----------
  const engines = engine ? [...done, engine] : done;
  const c = combine(engines, now);
  const liveScore = keyPoints(c.log);
  const inBreak = phase === "break";
  const shownEngine = inBreak ? done[done.length - 1] : phase === "pick" ? null : engine;

  let paneTarget = full;
  let before: string[] = [];
  let afterNote: string | undefined;
  let progress = 0;
  if (rounds && phase !== "pick") {
    paneTarget = blocks[round].code;
    before = blocks.slice(0, round).map((b) => b.code);
    const left = blocks.length - round - 1;
    afterNote = left > 0 ? `${left} more ${left === 1 ? "step" : "steps"} after this one` : undefined;
    const doneChars = before.reduce((n, code) => n + code.length + 1, 0);
    progress = (doneChars + (shownEngine?.cursor ?? 0)) / full.length;
  } else if (mode === "sprint") {
    progress = endAt ? 1 - Math.max(0, endAt - now) / (settings.sprintSecs * 1000) : 0;
  } else {
    progress = (shownEngine?.cursor ?? 0) / full.length;
  }
  progress = Math.min(1, Math.max(0, progress));

  const activeStep = rounds ? round : shownEngine ? blockIndexAt(snippet, shownEngine.cursor) : 0;
  const typing = phase === "playing" || phase === "countdown";
  const nextChar =
    typing && engine && engine.cursor < engine.target.length ? engine.target[engine.cursor] : null;

  const remaining = endAt ? Math.max(0, endAt - now) : settings.sprintSecs * 1000;
  const extra =
    mode === "sprint" ? (
      <>
        <div className={`${styles.timer} ${remaining < 10_000 && endAt ? styles.timerLow : ""}`}>
          {(remaining / 1000).toFixed(1)}s
        </div>
        <div className={styles.hudLabel}>time left</div>
      </>
    ) : rounds ? (
      <>
        <div className={styles.hudValue}>
          {Math.min(round + 1, blocks.length)}/{blocks.length}
        </div>
        <div className={styles.hudLabel}>step</div>
      </>
    ) : (
      <>
        <div className={styles.hudValue}>{Math.round(progress * 100)}%</div>
        <div className={styles.hudLabel}>done</div>
      </>
    );

  // ---------- the one instruction line ----------
  const unit = rounds ? "step" : "run";
  const hasMistake =
    !!engine && engine.typed.some((ch, i) => i < engine.cursor && ch !== undefined && ch !== engine.target[i]);
  let coach: { tone: "info" | "good" | "bad"; text: ReactNode };
  if (phase === "countdown") {
    coach = { tone: "info", text: "Get ready… start typing when the countdown ends." };
  } else if (inBreak) {
    coach = {
      tone: "good",
      text: (
        <>
          Step {round + 1} done! Press <Key>Enter</Key> to start step {round + 2}.
        </>
      ),
    };
  } else if (phase === "playing" && !focused) {
    coach = { tone: "info", text: "Click the code to keep typing." };
  } else if (engine && needsFixing(engine)) {
    coach = {
      tone: "bad",
      text: (
        <>
          Fix the <b>red</b> characters with <Key>Backspace</Key> to finish this {unit}.
        </>
      ),
    };
  } else if (hasMistake) {
    coach = {
      tone: "bad",
      text: (
        <>
          Red = mistake. Press <Key>Backspace</Key> to go back and fix it.
        </>
      ),
    };
  } else if (engine && engine.startedAt === null) {
    coach = {
      tone: "info",
      text:
        mode === "sprint"
          ? `The timer starts on your first key. Type as much as you can in ${settings.sprintSecs} seconds.`
          : rounds
            ? `Step ${round + 1} of ${blocks.length}: type the code exactly as shown. Indentation is filled in for you.`
            : "Type the code exactly as shown. Indentation is filled in for you.",
    };
  } else if (nextChar === "\n") {
    coach = {
      tone: "info",
      text: (
        <>
          Press <Key>Enter</Key> for the next line.
        </>
      ),
    };
  } else {
    coach = {
      tone: "info",
      text:
        mode === "sprint"
          ? "Keep going. The code starts over when you reach the end."
          : rounds
            ? `Step ${round + 1} of ${blocks.length}. Keep going.`
            : "Keep going.",
    };
  }

  let overlay = null;
  if (phase === "countdown") {
    overlay = (
      <div className={styles.overlay}>
        <span key={count} className={styles.countdown}>
          {count}
        </span>
      </div>
    );
  } else if (inBreak) {
    const r = done[done.length - 1];
    const rc = combine([r], r.finishedAt ?? now);
    const prevLog = done.slice(0, -1).flatMap((e) => e.log);
    const pts = keyPoints([...prevLog, ...r.log]) - keyPoints(prevLog);
    overlay = (
      <div className={styles.overlay}>
        <div className={styles.breakCard}>
          <div className={styles.breakTitle}>✓ Step {round + 1} done</div>
          <div className={styles.breakStats}>
            <span>
              <b>{Math.round(rc.wpm)}</b> wpm
            </span>
            <span>
              <b>{Math.round(rc.accuracy)}%</b> accuracy
            </span>
            <span className={styles.breakPts}>+{pts.toLocaleString()} pts</span>
          </div>
          <button className={`${styles.btn} ${styles.btnPrimary} ${styles.btnBig}`} onClick={nextRound}>
            Start step {round + 2} <kbd>Enter</kbd>
          </button>
        </div>
      </div>
    );
  } else if (phase === "playing" && !focused) {
    overlay = <div className={t.hint}>Click here to keep typing</div>;
  }

  const header = (
    <>
      <span>{snippet.language}</span>
      {mode === "sprint" && done.length > 0 && <span className={styles.loopTag}>loop {done.length + 1}</span>}
      <div className={t.progressTrack}>
        <div className={t.progressFill} style={{ width: `${progress * 100}%` }} />
      </div>
      <span>{Math.round(progress * 100)}%</span>
    </>
  );

  const step = blocks[activeStep];
  const stepCard =
    phase !== "pick" && step?.explain ? (
      <div className={styles.stepCard}>
        <div className={styles.stepLabel}>
          {blocks.length > 1 ? `Step ${activeStep + 1} of ${blocks.length}` : "What this code does"}
        </div>
        <Prose text={step.explain} className={styles.stepText} />
      </div>
    ) : null;

  return (
    <div className={styles.session}>
      <header className={styles.head}>
        <div className={t.tags}>
          <span className={t.tag}>{snippet.language}</span>
          {snippet.concept && <span className={t.tag}>{snippet.concept}</span>}
        </div>
        <h1 className={styles.headTitle}>{snippet.title}</h1>
      </header>

      {touchOnly && (
        <div className={styles.touchNote}>This needs a physical keyboard. Connect one, or come back on a computer.</div>
      )}

      {phase === "results" && result ? (
        <Results
          summary={result.summary}
          outcome={result.outcome}
          quiz={snippet.quiz}
          onRetry={start}
          onChangeMode={() => {
            setShowOptions(true);
            setPhase("pick");
          }}
        />
      ) : (
        <>
          {phase === "pick" ? (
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
            <Hud score={liveScore} streak={c.streak} wpm={c.wpm} accuracy={c.accuracy} extra={extra} />
          )}

          {phase !== "pick" && (
            <div className={`${styles.coach} ${styles[`coach_${coach.tone}`]}`} role="status" aria-live="polite">
              <span className={styles.coachText}>{coach.text}</span>
              <button className={styles.textBtn} onClick={start} title="Restart (Esc)">
                ↺ Restart <kbd>Esc</kbd>
              </button>
            </div>
          )}

          {stepCard}

          <CodePane
            target={paneTarget}
            engine={shownEngine}
            before={before}
            afterNote={afterNote}
            live={phase === "playing"}
            flash={flash}
            focused={focused}
            overlay={overlay}
            header={header}
            boxRef={boxRef}
            onKeyDown={onKeyDown}
            onFocus={() => setFocused(true)}
            onBlur={() => setFocused(false)}
          />

          {settings.keyboard && phase !== "pick" && (
            <div className={styles.kbWrap}>
              <Keyboard next={nextChar} last={last} />
              <Hands active={fingersFor(nextChar)} n={last?.n ?? 0} hint={fingerHint(nextChar)} />
            </div>
          )}

          <div className={styles.toggles}>
            <label className={styles.toggle}>
              <input
                type="checkbox"
                checked={settings.keyboard}
                onChange={() => updateSettings({ keyboard: !settings.keyboard })}
              />
              Show keyboard &amp; fingers
            </label>
            <label className={styles.toggle}>
              <input type="checkbox" checked={settings.sound} onChange={() => updateSettings({ sound: !settings.sound })} />
              Sound
            </label>
          </div>
        </>
      )}
    </div>
  );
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
  const chars = snippetTarget(snippet).length;
  const desc: Record<PlayMode, string> = {
    rounds:
      steps > 1
        ? `Type one step at a time (${steps} steps), with a short break and its explanation between each.`
        : "This snippet has one step, so it plays in one go.",
    sprint: "Type as much as you can before the timer runs out. The code starts over if you finish.",
    full: `Type all ${chars} characters in one go.`,
  };
  const modeLine =
    settings.playMode === "sprint" ? `${MODE_NAMES.sprint}, ${settings.sprintSecs}s` : MODE_NAMES[settings.playMode];

  return (
    <div className={styles.startCard}>
      {snippet.summary && <Prose text={snippet.summary} className={styles.startSummary} />}

      <div className={styles.startRow}>
        <button className={`${styles.btn} ${styles.btnPrimary} ${styles.btnBig}`} onClick={onStart}>
          ▶ Start <kbd>Enter</kbd>
        </button>
        <div className={styles.startMeta}>
          <div>
            <b>{modeLine}</b> · {settings.errorMode === "natural" ? "fix mistakes with Backspace" : "wrong keys are blocked"}
          </div>
          <button className={styles.linkBtn} onClick={onToggleOptions} aria-expanded={showOptions}>
            {showOptions ? "Hide options" : "Change mode"}
          </button>
        </div>
        {best?.bestScore !== undefined && (
          <div className={styles.startBest}>
            Your best
            <b>
              {best.bestScore.toLocaleString()} {"★".repeat(best.bestStars ?? 1)}
            </b>
          </div>
        )}
      </div>

      {showOptions && (
        <div className={styles.options}>
          <div className={styles.optionLabel}>Mode</div>
          <div className={styles.pickerTiles} role="radiogroup" aria-label="Mode">
            {(["rounds", "sprint", "full"] as const).map((m) => (
              <button
                key={m}
                role="radio"
                aria-checked={settings.playMode === m}
                className={`${styles.tile} ${settings.playMode === m ? styles.tileOn : ""}`}
                onClick={() => onChange({ playMode: m })}
              >
                <span className={styles.tileTitle}>{MODE_NAMES[m]}</span>
                <span className={styles.tileDesc}>{desc[m]}</span>
              </button>
            ))}
          </div>
          {settings.playMode === "sprint" && (
            <>
              <div className={styles.optionLabel}>Time</div>
              <div className={t.segmented} role="group" aria-label="Time limit">
                {([30, 60, 120] as SprintSecs[]).map((s) => (
                  <button key={s} aria-pressed={settings.sprintSecs === s} onClick={() => onChange({ sprintSecs: s })}>
                    {s} seconds
                  </button>
                ))}
              </div>
            </>
          )}
          <div className={styles.optionLabel}>Mistakes</div>
          <div className={t.segmented} role="group" aria-label="Mistakes">
            <button aria-pressed={settings.errorMode === "natural"} onClick={() => onChange({ errorMode: "natural" })}>
              Show them, fix with Backspace
            </button>
            <button aria-pressed={settings.errorMode === "forced"} onClick={() => onChange({ errorMode: "forced" })}>
              Block wrong keys
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
