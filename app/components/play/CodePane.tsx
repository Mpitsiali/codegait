"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { isAuto, type EngineState } from "../../../lib/engine";
import { cx } from "../ui";
import styles from "./CodePane.module.css";

/** Split target into lines, keeping each char's absolute index. The "\n" belongs to the line it ends. */
function toLines(target: string): { start: number; text: string }[] {
  const lines: { start: number; text: string }[] = [];
  let start = 0;
  for (const part of target.split("\n")) {
    lines.push({ start, text: part });
    start += part.length + 1;
  }
  return lines;
}

export default function CodePane({
  target,
  engine,
  before = [],
  afterNote,
  live,
  nudge,
  overlay,
  header,
  notes,
  beforeNotes,
  followCaret = true,
}: {
  target: string;
  /** Null before the run starts: the code is shown untyped. */
  engine: EngineState | null;
  /** Code finished in earlier steps, shown dimmed above. */
  before?: string[];
  /** E.g. "2 more steps after this one", shown faded below. */
  afterNote?: string;
  /** True while keys are accepted (caret shown). */
  live: boolean;
  /** Changes on every rejected key, to replay the caret nudge. 0 = no nudge yet. */
  nudge: number;
  /** Drawn over the code (countdown, step done, paused). Outside the scroll area so it is never clipped. */
  overlay?: ReactNode;
  header: ReactNode;
  /** One note per line of `target` (code comments, never typed); "" for none. */
  notes?: string[];
  /** Notes for the `before` lines. */
  beforeNotes?: string[];
  /** Scroll the caret into view as it moves. Off for the landing demo, which must never scroll the page. */
  followCaret?: boolean;
}) {
  const boxRef = useRef<HTMLDivElement>(null);
  const lines = toLines(target);
  const prevLines = before.flatMap((code) => code.split("\n"));
  const cursor = engine?.cursor ?? -1;

  // Notes column: line up every note at the same column, just past the longest line.
  const hasNotes = !!notes?.some(Boolean) || !!beforeNotes?.some(Boolean);
  const width = (t: string) => t.replace(/\t/g, "    ").length;
  const cols = hasNotes
    ? Math.max(0, ...prevLines.map(width), ...lines.map((l) => width(l.text))) +
      1
    : 0;
  const note = (text: string | undefined, active: boolean) =>
    hasNotes && (
      <span
        className={cx(styles.note, active && styles.noteActive)}
        title={text || undefined}
      >
        {text}
      </span>
    );
  const textStyle = hasNotes ? { minWidth: `${cols}ch` } : undefined;

  // Keep the caret visible: long lines scroll sideways, long snippets scroll the page.
  useEffect(() => {
    if (!live || !followCaret) return;
    boxRef.current
      ?.querySelector("[data-caret]")
      ?.scrollIntoView({ block: "nearest", inline: "nearest" });
  }, [cursor, live, followCaret]);

  /** One character cell. The caret cell is keyed by `nudge` so its shake animation replays. */
  function cell(i: number, content: ReactNode) {
    if (i === cursor && live) {
      return (
        <span
          key={`caret-${i}-${nudge}`}
          data-caret=""
          className={cx(styles.caret, nudge > 0 && styles.nudge)}
        >
          {content}
        </span>
      );
    }
    const ch = target[i];
    const auto = isAuto(target, i) && ch !== " " && ch !== "\t";
    return (
      <span
        key={i}
        className={auto ? styles.auto : i < cursor ? styles.typed : undefined}
      >
        {content}
      </span>
    );
  }

  return (
    <div className={cx(styles.frame, live && styles.live)}>
      <div className={styles.bar}>{header}</div>
      <div ref={boxRef} className={styles.code} aria-label="Code to type">
        {prevLines.map((text, i) => (
          <div key={`p${i}`} className={cx(styles.line, styles.doneLine)}>
            <span className={styles.gutter}>{i + 1}</span>
            <span className={styles.text} style={textStyle}>
              {text || " "}
            </span>
            {note(beforeNotes?.[i], false)}
          </div>
        ))}
        {lines.map((line, li) => {
          const end = line.start + line.text.length; // index of this line's "\n"
          const onLine = cursor >= line.start && cursor <= end;
          return (
            <div
              key={li}
              className={cx(styles.line, onLine && live && styles.lineActive)}
            >
              <span className={styles.gutter}>{prevLines.length + li + 1}</span>
              <span className={styles.text} style={textStyle}>
                {line.text.split("").map((ch, ci) => cell(line.start + ci, ch))}
                {end < target.length &&
                  cell(
                    end,
                    end === cursor && live ? (
                      <span className={styles.enter}>↵</span>
                    ) : (
                      " "
                    ),
                  )}
              </span>
              {note(notes?.[li], onLine && engine !== null)}
            </div>
          );
        })}
        {afterNote && <div className={styles.afterNote}>{afterNote}</div>}
      </div>
      {overlay}
    </div>
  );
}
