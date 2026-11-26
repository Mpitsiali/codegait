"use client";

import type { Finger, FingerName, Hand } from "../../../lib/keyboard";
import { cx } from "../ui";
import { fingerTint } from "./Keyboard";
import styles from "./Hands.module.css";

/** Left-hand finger shapes (x, top, width, height) in a 300 x 200 box. The right hand is mirrored. */
const FINGERS: { name: FingerName; x: number; y: number; w: number; h: number }[] = [
  { name: "pinky", x: 24, y: 62, w: 26, h: 88 },
  { name: "ring", x: 56, y: 32, w: 28, h: 118 },
  { name: "middle", x: 90, y: 18, w: 28, h: 132 },
  { name: "index", x: 124, y: 34, w: 28, h: 116 },
];

function HandShape({ hand, active, n }: { hand: Hand; active: Finger[]; n: number }) {
  const on = (name: FingerName) => active.some((f) => f.hand === hand && f.name === name);
  const thumbOn = active.some((f) => f.name === "thumb");
  return (
    <g transform={hand === "L" ? "translate(10 0)" : "translate(590 0) scale(-1 1)"}>
      <rect x={20} y={124} width={140} height={64} rx={26} className={styles.palm} />
      {FINGERS.map((fg) => (
        <rect
          key={on(fg.name) ? `${fg.name}-${n}` : fg.name}
          x={fg.x}
          y={fg.y}
          width={fg.w}
          height={fg.h}
          rx={fg.w / 2}
          className={cx(styles.finger, on(fg.name) && styles.on)}
          style={{ "--finger": fingerTint({ hand, name: fg.name }) } as React.CSSProperties}
        />
      ))}
      {/* thumb, angled toward the space bar; stays inside the box. Rotated by its group so the
          dip animation (a CSS transform) doesn't undo the angle. */}
      <g transform="rotate(35 169 160)">
        <rect
          key={thumbOn ? `thumb-${n}` : "thumb"}
          x={156}
          y={96}
          width={26}
          height={70}
          rx={13}
          className={cx(styles.finger, thumbOn && styles.on)}
          style={{ "--finger": "var(--finger-thumb)" } as React.CSSProperties}
        />
      </g>
    </g>
  );
}

/** Two simple hands. The finger to use lights up in the accent color and dips on each press. */
export default function Hands({ active, n, hint }: { active: Finger[]; n: number; hint: string }) {
  return (
    <div className={styles.hands}>
      <svg viewBox="0 0 600 200" className={styles.svg} aria-hidden="true">
        <HandShape hand="L" active={active} n={n} />
        <HandShape hand="R" active={active} n={n} />
      </svg>
      <div className={styles.hint}>{hint || "\u00a0"}</div>
    </div>
  );
}
