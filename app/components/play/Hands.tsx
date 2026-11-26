"use client";

import { fingerIndex, type Finger, type FingerName, type Hand } from "../../../lib/keyboard";
import { FINGER_HUES } from "./Keyboard";
import styles from "./play.module.css";

/** Left-hand finger shapes (x, top, width, height). The right hand is drawn mirrored. */
const FINGERS: { name: FingerName; x: number; y: number; w: number; h: number }[] = [
  { name: "pinky", x: 12, y: 72, w: 30, h: 96 },
  { name: "ring", x: 48, y: 40, w: 32, h: 128 },
  { name: "middle", x: 86, y: 26, w: 32, h: 142 },
  { name: "index", x: 124, y: 44, w: 32, h: 124 },
];

function HandShape({ hand, active, n }: { hand: Hand; active: Finger[]; n: number }) {
  const on = (name: FingerName) => active.some((f) => f.hand === hand && f.name === name);
  const thumbOn = active.some((f) => f.name === "thumb");
  const fill = (name: FingerName) =>
    `hsl(${FINGER_HUES[fingerIndex({ hand, name })]} 45% 55% / ${on(name) ? 1 : 0.16})`;

  return (
    <g transform={hand === "L" ? "translate(20 0)" : "translate(620 0) scale(-1 1)"}>
      {/* palm */}
      <rect x={8} y={140} width={156} height={74} rx={30} className={styles.palm} />
      {FINGERS.map((fg) => (
        <rect
          key={on(fg.name) ? `${fg.name}-${n}` : fg.name}
          x={fg.x}
          y={fg.y}
          width={fg.w}
          height={fg.h}
          rx={fg.w / 2}
          className={`${styles.finger} ${on(fg.name) ? styles.fingerOn : ""}`}
          style={{ fill: fill(fg.name) }}
        />
      ))}
      {/* thumb, angled toward the space bar */}
      <rect
        key={thumbOn ? `thumb-${n}` : "thumb"}
        x={160}
        y={128}
        width={34}
        height={84}
        rx={17}
        transform="rotate(-38 177 170)"
        className={`${styles.finger} ${thumbOn ? styles.fingerOn : ""}`}
        style={{ fill: `hsl(${FINGER_HUES[8]} 45% 55% / ${thumbOn ? 1 : 0.16})` }}
      />
    </g>
  );
}

/** Two simple hands. Active fingers light up in their keyboard color and dip on each press. */
export default function Hands({ active, n, hint }: { active: Finger[]; n: number; hint: string }) {
  return (
    <div className={styles.hands}>
      <svg viewBox="0 0 640 220" className={styles.handsSvg} aria-hidden>
        <HandShape hand="L" active={active} n={n} />
        <HandShape hand="R" active={active} n={n} />
      </svg>
      <div className={styles.fingerHint} aria-live="polite">
        {hint}
      </div>
    </div>
  );
}
