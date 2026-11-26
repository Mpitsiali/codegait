"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { keyLatency, wpmSeries, type PlayMode } from "../../../lib/game";
import { keyFor } from "../../../lib/keyboard";
import type { RunOutcome } from "../../../lib/progress";
import { topMissed, type Combined } from "../../../lib/session";
import type { QuizData } from "../../../lib/snippets";
import Quiz from "../Quiz";
import Keyboard from "./Keyboard";
import styles from "./play.module.css";

export interface RunSummary {
  mode: PlayMode;
  combined: Combined;
  score: number;
  stars: 1 | 2 | 3;
}

export const keyName = (k: string) => (k === "\n" ? "Enter" : k === " " ? "Space" : k === "\t" ? "Tab" : k);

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
  if (values.length < 2) return <div className={styles.muted}>Type a bit longer to see your speed over time.</div>;
  const W = 320;
  const H = 70;
  const max = Math.max(...values, 10);
  const pts = values.map((v, i) => [(i / (values.length - 1)) * W, H - (v / max) * (H - 6) - 3]);
  const d = pts.map(([x, y], i) => `${i ? "L" : "M"}${x.toFixed(1)},${y.toFixed(1)}`).join(" ");
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className={styles.spark} role="img" aria-label="Words per minute over time">
      <path d={`${d} L${W},${H} L0,${H} Z`} className={styles.sparkArea} />
      <path d={d} className={styles.sparkLine} />
    </svg>
  );
}

export default function Results({
  summary,
  outcome,
  quiz,
  onRetry,
  onChangeMode,
}: {
  summary: RunSummary;
  outcome?: RunOutcome;
  quiz?: QuizData;
  onRetry: () => void;
  onChangeMode: () => void;
}) {
  const c = summary.combined;
  const shown = useCountUp(summary.score);
  const xpFill = outcome ? (outcome.after.into / outcome.after.needed) * 100 : 0;
  const levelUp = outcome && outcome.after.level > outcome.before.level;
  const firstClear = outcome && !outcome.previous;
  const newBest = outcome && outcome.previous && outcome.newBestScore;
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
    <section className={styles.results}>
      {(newBest || firstClear) && <Confetti />}
      <div className={styles.resultsTop}>
        <div className={styles.stars} aria-label={`${summary.stars} of 3 stars`}>
          {[1, 2, 3].map((n) => (
            <span
              key={n}
              className={`${styles.star} ${n <= summary.stars ? styles.starOn : ""}`}
              style={{ animationDelay: `${n * 0.18}s` }}
            >
              ★
            </span>
          ))}
        </div>
        <h2 className={styles.resultsTitle}>{TITLES[summary.mode]}</h2>
        {newBest && <div className={styles.badgeBest}>New best!</div>}
        {firstClear && <div className={styles.badgeBest}>First clear!</div>}
        <div className={styles.bigScore}>{shown.toLocaleString()}</div>
        {outcome?.previous?.bestScore !== undefined && !newBest && (
          <div className={styles.muted}>Best: {outcome.previous.bestScore.toLocaleString()}</div>
        )}
      </div>

      <div className={styles.resultStats}>
        <Stat v={Math.round(c.wpm)} l="wpm" />
        <Stat v={`${Math.round(c.accuracy)}%`} l="accuracy" />
        <Stat v={c.maxStreak} l="best combo" />
        <Stat v={`${(c.ms / 1000).toFixed(1)}s`} l="typing time" />
        <Stat v={c.correct} l="characters" />
      </div>

      <div className={styles.resultActions}>
        <button className={`${styles.btn} ${styles.btnPrimary}`} onClick={onRetry}>
          ↺ Play again <kbd>Esc</kbd>
        </button>
        <button className={styles.btn} onClick={onChangeMode}>
          Change mode
        </button>
        <Link href="/" className={styles.btn}>
          Pick another snippet
        </Link>
      </div>

      {outcome && (
        <div className={styles.xpBlock}>
          <div className={styles.xpHead}>
            <span>
              Level <b>{outcome.after.level}</b>
              {levelUp && <span className={styles.levelUp}>Level up!</span>}
            </span>
            <span className={styles.xpGain}>+{outcome.xpGained} XP</span>
          </div>
          <div className={styles.xpTrack}>
            <div className={styles.xpFill} style={{ width: `${xpFill}%` }} />
          </div>
          <div className={styles.muted}>
            {outcome.after.into} / {outcome.after.needed} XP to level {outcome.after.level + 1}
            {outcome.dayStreak > 0 && ` · 🔥 ${outcome.dayStreak}-day streak`}
          </div>
        </div>
      )}

      {outcome && outcome.unlocked.length > 0 && (
        <div className={styles.unlocks}>
          {outcome.unlocked.map((a, i) => (
            <div key={a.id} className={styles.unlock} style={{ animationDelay: `${0.4 + i * 0.15}s` }}>
              <span className={styles.unlockIcon}>🏆</span>
              <div>
                <b>{a.title}</b>
                <div className={styles.muted}>{a.desc}</div>
              </div>
            </div>
          ))}
        </div>
      )}

      {quiz && <Quiz quiz={quiz} />}

      <details className={styles.details}>
        <summary>Typing details: speed over time, slow keys, misses</summary>
        <div className={styles.detailsBody}>
      <div className={styles.metrics}>
        <div className={styles.metricCard}>
          <div className={styles.metricTitle}>Speed over time</div>
          <Sparkline values={series} />
        </div>
        <div className={styles.metricCard}>
          <div className={styles.metricTitle}>Slowest keys</div>
          {slow.length ? (
            <div className={styles.keyChips}>
              {slow.map((s) => (
                <span key={s.key} className={styles.keyChip}>
                  <code>{keyName(s.key)}</code> {Math.round(s.avgMs)} ms
                </span>
              ))}
            </div>
          ) : (
            <div className={styles.muted}>Not enough data yet.</div>
          )}
          <div className={styles.metricTitle} style={{ marginTop: "1rem" }}>
            Most missed
          </div>
          {missed.length ? (
            <div className={styles.keyChips}>
              {missed.map(([k, n]) => (
                <span key={k} className={`${styles.keyChip} ${styles.keyChipBad}`}>
                  <code>{keyName(k)}</code> ×{n}
                </span>
              ))}
            </div>
          ) : (
            <div className={styles.muted}>No misses. Clean run.</div>
          )}
        </div>
      </div>

      {missed.length > 0 && (
        <div className={styles.metricCard}>
          <div className={styles.metricTitle}>Where you missed</div>
          <Keyboard heat={heat} />
        </div>
      )}

        </div>
      </details>

    </section>
  );
}

function Stat({ v, l }: { v: string | number; l: string }) {
  return (
    <div className={styles.resultStat}>
      <div className={styles.resultStatValue}>{v}</div>
      <div className={styles.hudLabel}>{l}</div>
    </div>
  );
}

function Confetti() {
  const pieces = Array.from({ length: 28 }, (_, i) => i);
  return (
    <div className={styles.confetti} aria-hidden>
      {pieces.map((i) => (
        <i
          key={i}
          style={
            {
              "--x": `${(i * 37) % 100}%`,
              "--d": `${(i % 7) * 0.06}s`,
              "--r": `${(i * 53) % 360}deg`,
              "--hue": (i * 47) % 360,
            } as React.CSSProperties
          }
        />
      ))}
    </div>
  );
}
