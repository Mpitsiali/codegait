"use client";

import { useEffect, useState } from "react";
import { keyLatency, wpmSeries, type PlayMode } from "../../../lib/game";
import { keyFor, keyName } from "../../../lib/keyboard";
import type { RunOutcome } from "../../../lib/progress";
import { topMissed, type Combined } from "../../../lib/session";
import type { QuizData } from "../../../lib/snippets";
import Quiz from "../Quiz";
import { Button, Details, Icon, Stars } from "../ui";
import Keyboard from "./Keyboard";
import styles from "./Results.module.css";

export interface RunSummary {
  mode: PlayMode;
  combined: Combined;
  score: number;
  stars: 1 | 2 | 3;
}

const TITLES: Record<PlayMode, string> = { rounds: "All steps done!", sprint: "Time's up!", full: "Done!" };

function useCountUp(to: number, ms = 900): number {
  const [v, setV] = useState(0);
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      const id = requestAnimationFrame(() => setV(to));
      return () => cancelAnimationFrame(id);
    }
    const t0 = performance.now();
    let id = 0;
    const step = (t: number) => {
      const p = Math.min(1, (t - t0) / ms);
      setV(Math.round(to * (1 - (1 - p) ** 3)));
      if (p < 1) id = requestAnimationFrame(step);
    };
    id = requestAnimationFrame(step);
    return () => cancelAnimationFrame(id);
  }, [to, ms]);
  return v;
}

function Sparkline({ values }: { values: number[] }) {
  if (values.length < 2) return <p className={styles.muted}>Type a bit longer to see your speed over time.</p>;
  const W = 320;
  const H = 72;
  const max = Math.max(...values, 10);
  const pts = values.map((v, i) => [(i / (values.length - 1)) * W, H - (v / max) * (H - 8) - 4]);
  const d = pts.map(([x, y], i) => `${i ? "L" : "M"}${x.toFixed(1)},${y.toFixed(1)}`).join(" ");
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className={styles.spark} role="img" aria-label="Words per minute over the run">
      <path d={`${d} L${W},${H} L0,${H} Z`} className={styles.sparkArea} />
      <path d={d} className={styles.sparkLine} />
    </svg>
  );
}

export default function Results({
  summary,
  outcome,
  quiz,
  nextHref,
  onRetry,
  onChangeMode,
}: {
  summary: RunSummary;
  outcome?: RunOutcome;
  quiz?: QuizData;
  /** Where "Next snippet" goes (the library when there is no next one). */
  nextHref: string;
  onRetry: () => void;
  onChangeMode: () => void;
}) {
  const c = summary.combined;
  const shown = useCountUp(summary.score);
  // Bests only exist for saved snippets: no "first clear" or "new best" on a shared link.
  const firstClear = !!outcome?.tracked && !outcome.previous;
  const newBest = !!outcome?.tracked && !!outcome.previous && outcome.newBestScore;
  const series = wpmSeries(c.log, 3000);
  const slow = keyLatency(c.log).slice(0, 5);
  const missed = topMissed(c);

  // Heat map of this run: miss rate per physical key.
  const heat: Record<string, number> = {};
  const hits: Record<string, number> = {};
  for (const e of c.log) {
    const id = keyFor(e.key)?.key.id;
    if (!id) continue;
    hits[id] = (hits[id] ?? 0) + 1;
    if (!e.ok) heat[id] = (heat[id] ?? 0) + 1;
  }
  for (const id of Object.keys(heat)) heat[id] = Math.min(1, heat[id] / hits[id] / 0.5);

  return (
    <section className={styles.results} aria-labelledby="results-title">
      {newBest && <Confetti />}

      <div className={styles.top}>
        <Stars n={summary.stars} size={30} pop />
        <h2 id="results-title" className={styles.title}>
          {TITLES[summary.mode]}
        </h2>
        {newBest && <span className={styles.badge}>New best</span>}
        {firstClear && <span className={styles.badgeQuiet}>First clear</span>}
      </div>

      <div className={styles.headline}>
        <Big value={Math.round(c.wpm)} label="wpm" />
        <Big value={`${Math.round(c.accuracy)}%`} label="accuracy" />
        <Big value={shown.toLocaleString()} label="score" />
      </div>
      {outcome?.previous && !newBest && (
        <p className={styles.best}>
          Your best: {outcome.previous.bestWpm} wpm · {outcome.previous.bestAccuracy}% ·{" "}
          {(outcome.previous.bestScore ?? 0).toLocaleString()}
        </p>
      )}

      <div className={styles.actions}>
        <Button variant="primary" size="lg" onClick={onRetry}>
          <Icon.Restart />
          Play again
        </Button>
        <Button href={nextHref} size="lg">
          Next snippet
          <Icon.ArrowRight />
        </Button>
        <Button variant="ghost" onClick={onChangeMode}>
          Change mode
        </Button>
      </div>

      {quiz && <Quiz quiz={quiz} />}

      {outcome && outcome.unlocked.length > 0 && (
        <div>
          <h3 className={styles.metricTitle}>
            {outcome.unlocked.length === 1 ? "New achievement" : `${outcome.unlocked.length} new achievements`}
          </h3>
        <div className={styles.unlocks}>
          {outcome.unlocked.map((a, i) => (
            <div key={a.id} className={styles.unlock} style={{ animationDelay: `${400 + i * 150}ms` }}>
              <span className={styles.unlockIcon}>
                <Icon.Trophy size={18} />
              </span>
              <div>
                <div className={styles.unlockTitle}>{a.title}</div>
                <div className={styles.unlockDesc}>{a.desc}</div>
              </div>
            </div>
          ))}
        </div>
        </div>
      )}

      <Details summary="Typing details: speed over time, slow keys, misses">
        <div className={styles.detailStats}>
          <Small value={c.maxStreak} label="best combo" />
          <Small value={`${(c.ms / 1000).toFixed(1)}s`} label="typing time" />
          <Small value={c.correct} label="characters" />
          <Small value={c.errors} label="blocked keys" />
          {outcome && outcome.dayStreak > 0 && <Small value={outcome.dayStreak} label="day streak" />}
        </div>
        <div className={styles.metrics}>
          <div>
            <h3 className={styles.metricTitle}>Speed over time</h3>
            <Sparkline values={series} />
          </div>
          <div>
            <h3 className={styles.metricTitle}>Slowest keys</h3>
            {slow.length ? (
              <div className={styles.chips}>
                {slow.map((s) => (
                  <span key={s.key} className={styles.chip}>
                    <code>{keyName(s.key)}</code> {Math.round(s.avgMs)} ms
                  </span>
                ))}
              </div>
            ) : (
              <p className={styles.muted}>Not enough data yet.</p>
            )}
            <h3 className={styles.metricTitle}>Most missed</h3>
            {missed.length ? (
              <div className={styles.chips}>
                {missed.map(([k, n]) => (
                  <span key={k} className={`${styles.chip} ${styles.chipBad}`}>
                    <code>{keyName(k)}</code> ×{n}
                  </span>
                ))}
              </div>
            ) : (
              <p className={styles.muted}>No misses. Clean run.</p>
            )}
          </div>
        </div>
        {missed.length > 0 && (
          <div className={styles.heat}>
            <h3 className={styles.metricTitle}>Where you missed</h3>
            <Keyboard heat={heat} />
          </div>
        )}
      </Details>
    </section>
  );
}

function Big({ value, label }: { value: string | number; label: string }) {
  return (
    <div className={styles.big}>
      <span className={styles.bigValue}>{value}</span>
      <span className={styles.bigLabel}>{label}</span>
    </div>
  );
}

function Small({ value, label }: { value: string | number; label: string }) {
  return (
    <div className={styles.small}>
      <span className={styles.smallValue}>{value}</span>
      <span className={styles.bigLabel}>{label}</span>
    </div>
  );
}

/** A small burst from the top, only for a new best. Theme colors only. */
function Confetti() {
  return (
    <div className={styles.confetti} aria-hidden="true">
      {Array.from({ length: 22 }, (_, i) => (
        <i
          key={i}
          style={
            {
              "--x": `${8 + ((i * 37) % 84)}%`,
              "--d": `${(i % 6) * 60}ms`,
              "--r": `${(i * 53) % 360}deg`,
              "--c": ["var(--accent)", "var(--good)", "var(--warn)"][i % 3],
            } as React.CSSProperties
          }
        />
      ))}
    </div>
  );
}
