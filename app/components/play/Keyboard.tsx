"use client";

import { fingerLabel, keyFor, ROWS, type Finger, type KeyDef } from "../../../lib/keyboard";
import { cx } from "../ui";
import styles from "./Keyboard.module.css";

/** Muted tint per finger (same finger, same tint on both hands), from the design tokens. */
export const fingerTint = (f: Finger) => `var(--finger-${f.name})`;

export interface LastPress {
  /** Character actually typed ("\n" for Enter). */
  ch: string;
  ok: boolean;
  /** Increments on every press so the flash animation restarts. */
  n: number;
}

const ROW_UNITS = 15;

export default function Keyboard({
  next,
  last,
  heat,
}: {
  /** Character to type next (guide mode). */
  next?: string | null;
  last?: LastPress | null;
  /** Key id -> 0..1 (heat mode, e.g. miss rate). */
  heat?: Record<string, number>;
}) {
  const target = next != null ? keyFor(next) : null;
  const flashId = last ? keyFor(last.ch)?.key.id : undefined;

  return (
    <div className={cx(styles.keyboard, heat && styles.heat)} aria-hidden="true">
      {ROWS.map((row, ri) => {
        const units = row.reduce((n, k) => n + k.w, 0);
        const pad = (ROW_UNITS - units) / 2;
        return (
          <div key={ri} className={styles.kbRow}>
            {pad > 0 && <div style={{ flex: `${pad} 1 0` }} />}
            {row.map((k) => {
              const isTarget = target?.key.id === k.id || target?.shiftKey?.id === k.id;
              const isFlash = flashId === k.id;
              const h = heat?.[k.id];
              const cls = cx(
                styles.key,
                isTarget && styles.target,
                isFlash && (last!.ok ? styles.flashOk : styles.flashBad),
                h !== undefined && styles.hot,
              );
              return (
                <div
                  key={isFlash ? `${k.id}-${last!.n}` : k.id}
                  className={cls}
                  style={
                    {
                      flex: `${k.w} 1 0`,
                      "--finger": fingerTint(k.finger),
                      ...(h !== undefined ? { "--heat": h } : {}),
                    } as React.CSSProperties
                  }
                >
                  <KeyCap k={k} />
                </div>
              );
            })}
            {pad > 0 && <div style={{ flex: `${pad} 1 0` }} />}
          </div>
        );
      })}
    </div>
  );
}

function KeyCap({ k }: { k: KeyDef }) {
  const symbol = k.base && k.shift && !/[a-z]/.test(k.base);
  if (symbol) {
    return (
      <span className={styles.capPair}>
        <span>{k.shift}</span>
        <span>{k.base}</span>
      </span>
    );
  }
  return <span className={styles.cap}>{k.label}</span>;
}

/** Fingers involved in typing `ch`: the key's finger, plus the opposite pinky when Shift is needed. */
export function fingersFor(ch: string | null | undefined): Finger[] {
  const press = ch != null ? keyFor(ch) : null;
  if (!press) return [];
  return press.shiftKey ? [press.key.finger, press.shiftKey.finger] : [press.key.finger];
}

/** "Right ring · 9" or "Left pinky · Shift  +  Right ring · 9". */
export function fingerHint(ch: string | null | undefined): string {
  const press = ch != null ? keyFor(ch) : null;
  if (ch == null) return "";
  if (!press) return "Not on a US keyboard";
  const name = press.key.id === "Space" ? "Space" : press.key.label;
  const main = `${fingerLabel(press.key.finger)} · ${name}`;
  return press.shiftKey ? `${fingerLabel(press.shiftKey.finger)} · Shift  +  ${main}` : main;
}
