"use client";

import { useState } from "react";
import { ACHIEVEMENTS, dayStreak, MODE_NAMES } from "../../lib/game";
import { keyFor, keyName } from "../../lib/keyboard";
import { getProfile, getRuns, type RunRecord } from "../../lib/progress";
import Keyboard from "./play/Keyboard";
import { Button, cx, Details, Icon, PageHead, SectionHead, Stars } from "./ui";
import styles from "./StatsView.module.css";

export default function StatsView() {
  const [profile] = useState(getProfile);
  const [runs] = useState(getRuns);
  const [today] = useState(() => new Date());
  const streak = dayStreak(profile.days, today);
  const totalMs = runs.reduce((n, r) => n + r.durationMs, 0);
  const bestWpm = runs.reduce((n, r) => Math.max(n, r.wpm), 0);
  const recent = runs.slice(-20);
  const avgAcc = recent.length ? recent.reduce((n, r) => n + r.accuracy, 0) / recent.length : 0;
  const unlockedCount = Object.keys(profile.achievements).length;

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
        <PageHead title="Stats" />
        <div className={styles.empty}>
          <p>No runs yet. Finish one and your speed history, weak keys and achievements show up here.</p>
          <Button href="/learn/" variant="primary">
            Pick a snippet
            <Icon.ArrowRight />
          </Button>
        </div>
      </>
    );
  }

  return (
    <>
      <PageHead title="Stats" sub="Everything is stored in this browser." />

      <section className={styles.tiles}>
        <Tile label="Day streak" value={streak} icon={streak > 0 ? <Icon.Flame size={20} /> : undefined} />
        <Tile label="Runs" value={runs.length} />
        <Tile label="Best wpm" value={Math.round(bestWpm)} />
        <Tile label="Accuracy, last 20" value={`${Math.round(avgAcc)}%`} />
        <Tile label="Typing time" value={totalMs < 60_000 ? "<1 min" : `${Math.round(totalMs / 60000)} min`} />
      </section>

      <section className={styles.section}>
        <SectionHead title="Words per minute" note={runs.length === 1 ? "your first run" : `last ${Math.min(50, runs.length)} runs`} />
        <WpmChart runs={runs.slice(-50)} />
      </section>

      <section className={styles.section}>
        <SectionHead title="Weak keys" note="redder = missed more often" />
        <div className={styles.panel}>
          <div className={styles.keys}>
            <Keyboard heat={heat} />
          </div>
          <div className={styles.keyLists}>
            <div>
              <h3 className={styles.listTitle}>Most missed</h3>
              {missed.length ? (
                <div className={styles.chips}>
                  {missed.map((m) => (
                    <span key={m.key} className={cx(styles.chip, styles.chipBad)}>
                      <code>{keyName(m.key)}</code> {Math.round(m.rate * 100)}%
                    </span>
                  ))}
                </div>
              ) : (
                <p className={styles.muted}>No misses yet.</p>
              )}
            </div>
            <div>
              <h3 className={styles.listTitle}>Slowest keys</h3>
              {slow.length ? (
                <div className={styles.chips}>
                  {slow.map((k) => (
                    <span key={k.key} className={styles.chip}>
                      <code>{keyName(k.key)}</code> {Math.round(k.ms)} ms
                    </span>
                  ))}
                </div>
              ) : (
                <p className={styles.muted}>Needs 10+ presses per key.</p>
              )}
            </div>
          </div>
        </div>
      </section>

      <section className={styles.section}>
        <SectionHead title="Achievements" note={`${unlockedCount} of ${ACHIEVEMENTS.length}`} />
        <ul className={styles.achievements}>
          {ACHIEVEMENTS.map((a) => {
            const at = profile.achievements[a.id];
            return (
              <li key={a.id} className={cx(styles.ach, at && styles.achOn)}>
                <span className={styles.achIcon}>{at ? <Icon.Trophy /> : <Icon.Lock />}</span>
                <div>
                  <div className={styles.achTitle}>{a.title}</div>
                  <div className={styles.achDesc}>{a.desc}</div>
                </div>
              </li>
            );
          })}
        </ul>
      </section>
    </>
  );
}

function Tile({ label, value, icon }: { label: string; value: string | number; icon?: React.ReactNode }) {
  return (
    <div className={styles.tile}>
      <div className={styles.tileValue}>
        {icon}
        {value}
      </div>
      <div className={styles.tileLabel}>{label}</div>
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
    <div className={styles.panel}>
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
          {runs.map((r, i) => (
            <circle key={r.at} cx={x(i)} cy={y(r.wpm)} r={runs.length > 25 ? 2 : 3} className={styles.chartPoint} />
          ))}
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
            <div className={styles.tooltipHead}>
              <b>{Math.round(h.wpm)} wpm</b> · {Math.round(h.accuracy)}% <Stars n={h.stars} size={11} />
            </div>
            <div>
              {h.title} · {MODE_NAMES[h.mode]}
            </div>
          </div>
        )}
      </div>
      <Details summary="Show as table" className={styles.tableDetails}>
        <div className={styles.tableWrap}>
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
                <td>{MODE_NAMES[r.mode]}</td>
                <td>{Math.round(r.wpm)}</td>
                <td>{Math.round(r.accuracy)}%</td>
                <td>{r.score.toLocaleString()}</td>
              </tr>
            ))}
          </tbody>
        </table>
        </div>
      </Details>
    </div>
  );
}
