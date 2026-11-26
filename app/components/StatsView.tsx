"use client";

import Link from "next/link";
import { useState } from "react";
import { ACHIEVEMENTS, dayStreak, levelFor } from "../../lib/game";
import { keyFor } from "../../lib/keyboard";
import { getProfile, getRuns, type RunRecord } from "../../lib/progress";
import Keyboard from "./play/Keyboard";
import { keyName } from "./play/Results";
import p from "./play/play.module.css";
import styles from "./app.module.css";

export default function StatsView() {
  const [profile] = useState(getProfile);
  const [runs] = useState(getRuns);
  const [today] = useState(() => new Date());
  const level = levelFor(profile.xp);
  const streak = dayStreak(profile.days, today);
  const totalMs = runs.reduce((n, r) => n + r.durationMs, 0);
  const bestWpm = runs.reduce((n, r) => Math.max(n, r.wpm), 0);
  const recent = runs.slice(-20);
  const avgAcc = recent.length ? recent.reduce((n, r) => n + r.accuracy, 0) / recent.length : 0;

  // Lifetime miss rate per physical key.
  const perKey: Record<string, { hits: number; misses: number }> = {};
  for (const [ch, k] of Object.entries(profile.keys)) {
    const id = keyFor(ch)?.key.id;
    if (!id) continue;
    const a = (perKey[id] ??= { hits: 0, misses: 0 });
    a.hits += k.hits;
    a.misses += k.misses;
  }
  const heat: Record<string, number> = {};
  for (const [id, a] of Object.entries(perKey)) {
    const total = a.hits + a.misses;
    if (a.misses > 0 && total > 0) heat[id] = Math.min(1, a.misses / total / 0.25);
  }
  const slow = Object.entries(profile.keys)
    .filter(([, k]) => k.timed >= 10)
    .map(([key, k]) => ({ key, ms: k.ms / k.timed }))
    .sort((a, b) => b.ms - a.ms)
    .slice(0, 5);
  const missed = Object.entries(profile.keys)
    .filter(([, k]) => k.misses > 0)
    .map(([key, k]) => ({ key, rate: k.misses / (k.hits + k.misses), n: k.misses }))
    .sort((a, b) => b.rate - a.rate)
    .slice(0, 5);

  if (runs.length === 0) {
    return (
      <>
        <h1 className={styles.pageTitle}>Stats</h1>
        <div className={styles.empty} style={{ marginTop: "1.5rem" }}>
          No runs yet. Finish one and your level, speed history and weak keys show up here.
          <p style={{ marginTop: "1rem" }}>
            <Link href="/" className={`${styles.btn} ${styles.primary}`}>
              Pick a snippet
            </Link>
          </p>
        </div>
      </>
    );
  }

  return (
    <>
      <div className={styles.pageHead}>
        <div>
          <h1 className={styles.pageTitle}>Stats</h1>
          <p className={styles.pageSub}>Everything is stored in this browser.</p>
        </div>
      </div>

      <section className={styles.statTiles}>
        <div className={`${styles.statTile} ${styles.statTileWide}`}>
          <div className={styles.statTileLabel}>Level</div>
          <div className={styles.statTileValue}>{level.level}</div>
          <div className={p.xpTrack}>
            <div className={p.xpFill} style={{ width: `${(level.into / level.needed) * 100}%` }} />
          </div>
          <div className={styles.cardMeta}>
            {level.into} / {level.needed} XP to level {level.level + 1}
          </div>
        </div>
        <Tile label="Day streak" value={streak ? `🔥 ${streak}` : "0"} />
        <Tile label="Runs" value={runs.length} />
        <Tile label="Typing time" value={`${Math.round(totalMs / 60000)} min`} />
        <Tile label="Best wpm" value={Math.round(bestWpm)} />
        <Tile label="Accuracy (last 20)" value={`${Math.round(avgAcc)}%`} />
      </section>

      <section className={styles.section}>
        <div className={styles.sectionHead}>
          <h2 className={styles.sectionTitle}>Words per minute, last {Math.min(50, runs.length)} runs</h2>
        </div>
        <WpmChart runs={runs.slice(-50)} />
      </section>

      <section className={styles.section}>
        <div className={styles.sectionHead}>
          <h2 className={styles.sectionTitle}>Weak keys</h2>
          <span className={styles.sectionNote}>Redder = missed more often</span>
        </div>
        <div className={styles.statsKeys}>
          <div className={p.kbWrap}>
            <Keyboard heat={heat} />
          </div>
          <div className={styles.statsKeyLists}>
            <div>
              <div className={p.metricTitle}>Most missed</div>
              {missed.length ? (
                <div className={p.keyChips}>
                  {missed.map((m) => (
                    <span key={m.key} className={`${p.keyChip} ${p.keyChipBad}`}>
                      <code>{keyName(m.key)}</code> {Math.round(m.rate * 100)}%
                    </span>
                  ))}
                </div>
              ) : (
                <div className={p.muted}>No misses yet.</div>
              )}
            </div>
            <div>
              <div className={p.metricTitle}>Slowest keys</div>
              {slow.length ? (
                <div className={p.keyChips}>
                  {slow.map((s) => (
                    <span key={s.key} className={p.keyChip}>
                      <code>{keyName(s.key)}</code> {Math.round(s.ms)} ms
                    </span>
                  ))}
                </div>
              ) : (
                <div className={p.muted}>Needs 10+ presses per key.</div>
              )}
            </div>
          </div>
        </div>
      </section>

      <section className={styles.section}>
        <div className={styles.sectionHead}>
          <h2 className={styles.sectionTitle}>Achievements</h2>
          <span className={styles.sectionNote}>
            {Object.keys(profile.achievements).length} / {ACHIEVEMENTS.length}
          </span>
        </div>
        <div className={styles.achGrid}>
          {ACHIEVEMENTS.map((a) => {
            const at = profile.achievements[a.id];
            return (
              <div key={a.id} className={`${styles.ach} ${at ? styles.achOn : ""}`}>
                <span className={styles.achIcon}>{at ? "🏆" : "🔒"}</span>
                <div>
                  <b>{a.title}</b>
                  <div className={styles.cardMeta}>{a.desc}</div>
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </>
  );
}

function Tile({ label, value }: { label: string; value: string | number }) {
  return (
    <div className={styles.statTile}>
      <div className={styles.statTileLabel}>{label}</div>
      <div className={styles.statTileValue}>{value}</div>
    </div>
  );
}

/** Single-series line: wpm per run. Crosshair + tooltip on hover, table view below. */
function WpmChart({ runs }: { runs: RunRecord[] }) {
  const [hover, setHover] = useState<number | null>(null);
  const W = 720;
  const H = 220;
  const L = 36;
  const B = 24;
  const T = 10;
  const R = 12;
  const max = Math.max(20, Math.ceil(Math.max(...runs.map((r) => r.wpm)) / 20) * 20);
  const ticks = [0, max / 2, max];
  const x = (i: number) => L + (runs.length === 1 ? (W - L - R) / 2 : (i / (runs.length - 1)) * (W - L - R));
  const y = (v: number) => T + (1 - v / max) * (H - T - B);
  const d = runs.map((r, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(r.wpm).toFixed(1)}`).join(" ");
  const h = hover !== null ? runs[hover] : null;

  function onMove(e: React.PointerEvent<SVGSVGElement>) {
    const rect = e.currentTarget.getBoundingClientRect();
    const px = ((e.clientX - rect.left) / rect.width) * W;
    let best = 0;
    for (let i = 1; i < runs.length; i++) if (Math.abs(x(i) - px) < Math.abs(x(best) - px)) best = i;
    setHover(best);
  }

  return (
    <div className={styles.chartCard}>
      <div className={styles.chartWrap}>
        <svg
          viewBox={`0 0 ${W} ${H}`}
          className={styles.chart}
          onPointerMove={onMove}
          onPointerLeave={() => setHover(null)}
          role="img"
          aria-label="Words per minute for each recent run"
        >
          {ticks.map((v) => (
            <g key={v}>
              <line x1={L} x2={W - R} y1={y(v)} y2={y(v)} className={styles.chartGrid} />
              <text x={L - 8} y={y(v) + 4} textAnchor="end" className={styles.chartAxis}>
                {v}
              </text>
            </g>
          ))}
          <path d={d} className={styles.chartLine} />
          {runs.length === 1 && <circle cx={x(0)} cy={y(runs[0].wpm)} r={5} className={styles.chartDot} />}
          {h && hover !== null && (
            <>
              <line x1={x(hover)} x2={x(hover)} y1={T} y2={H - B} className={styles.chartCross} />
              <circle cx={x(hover)} cy={y(h.wpm)} r={5} className={styles.chartDot} />
            </>
          )}
          <text x={L} y={H - 6} className={styles.chartAxis}>
            older
          </text>
          <text x={W - R} y={H - 6} textAnchor="end" className={styles.chartAxis}>
            latest
          </text>
        </svg>
        {h && hover !== null && (
          <div
            className={styles.tooltip}
            style={{ left: `${(x(hover) / W) * 100}%`, top: `${(y(h.wpm) / H) * 100}%` }}
          >
            <b>{Math.round(h.wpm)} wpm</b> · {Math.round(h.accuracy)}% · {"★".repeat(h.stars)}
            <div>
              {h.title} · {h.mode}
            </div>
          </div>
        )}
      </div>
      <details className={styles.promptDetails}>
        <summary>Show as table</summary>
        <table className={styles.table}>
          <thead>
            <tr>
              <th>When</th>
              <th>Snippet</th>
              <th>Mode</th>
              <th>wpm</th>
              <th>Accuracy</th>
              <th>Score</th>
            </tr>
          </thead>
          <tbody>
            {[...runs].reverse().map((r) => (
              <tr key={r.at}>
                <td>{new Date(r.at).toLocaleString()}</td>
                <td>{r.title}</td>
                <td>{r.mode}</td>
                <td>{Math.round(r.wpm)}</td>
                <td>{Math.round(r.accuracy)}%</td>
                <td>{r.score.toLocaleString()}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </div>
  );
}
