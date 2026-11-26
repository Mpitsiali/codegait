"use client";

import type { ReactNode } from "react";
import { comboProgress, multiplier } from "../../../lib/game";
import styles from "./play.module.css";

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
  /** Time left, step N/M, or % done. */
  extra: ReactNode;
}) {
  const m = multiplier(streak);
  return (
    <div className={styles.hud}>
      <div
        className={`${styles.hudCell} ${styles.hudScore}`}
        data-level={m}
        title="Type without mistakes to build a combo. Higher combo = more points per key."
      >
        <div className={styles.scoreRow}>
          <span className={styles.hudValue}>{score.toLocaleString()}</span>
          <span key={m} className={styles.comboBadge}>
            x{m}
          </span>
        </div>
        <div className={styles.comboTrack}>
          <div className={styles.comboFill} style={{ width: `${comboProgress(streak) * 100}%` }} />
        </div>
        <div className={styles.hudLabel}>
          points · {m < 4 ? "no mistakes = bigger multiplier" : "max multiplier!"}
        </div>
      </div>
      <div className={styles.hudCell}>
        <div className={styles.hudValue}>{Math.round(wpm)}</div>
        <div className={styles.hudLabel}>words / min</div>
      </div>
      <div className={styles.hudCell}>
        <div className={styles.hudValue}>{Math.round(accuracy)}%</div>
        <div className={styles.hudLabel}>accuracy</div>
      </div>
      <div className={styles.hudCell}>{extra}</div>
    </div>
  );
}
