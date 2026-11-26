"use client";

import { comboProgress, multiplier } from "../../../lib/game";
import { cx } from "../ui";
import styles from "./Hud.module.css";

export interface HudExtra {
  value: string;
  label: string;
  /** Running out (timed mode, last 10 s). */
  warn?: boolean;
}

/** One slim row: wpm, accuracy, score with combo, and step / time / % done. */
export default function Hud({
  score,
  streak,
  wpm,
  accuracy,
  extra,
}: {
  score: number;
  streak: number;
  wpm: number;
  accuracy: number;
  extra: HudExtra;
}) {
  const m = multiplier(streak);
  return (
    <div className={styles.hud}>
      <Stat value={Math.round(wpm)} label="wpm" />
      <Stat value={`${Math.round(accuracy)}%`} label="accuracy" />
      <div
        className={styles.score}
        title="Type without mistakes to build a combo. A higher combo gives more points per key."
      >
        <div className={styles.scoreTop}>
          <span className={styles.value}>{score.toLocaleString()}</span>
          <span key={m} className={cx(styles.combo, m > 1 && styles.comboOn)}>
            ×{m}
          </span>
        </div>
        <div className={styles.comboTrack} aria-hidden="true">
          <div className={styles.comboFill} style={{ transform: `scaleX(${m < 4 ? comboProgress(streak) : 1})` }} />
        </div>
        <span className={styles.label}>score · {m < 4 ? "no mistakes = bigger combo" : "max combo"}</span>
      </div>
      <Stat value={extra.value} label={extra.label} warn={extra.warn} />
    </div>
  );
}

function Stat({ value, label, warn }: { value: string | number; label: string; warn?: boolean }) {
  return (
    <div className={styles.stat}>
      <span className={cx(styles.value, warn && styles.warn)}>{value}</span>
      <span className={styles.label}>{label}</span>
    </div>
  );
}
