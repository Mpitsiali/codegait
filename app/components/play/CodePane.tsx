"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { isAuto, type EngineState } from "../../../lib/engine";
import t from "../typing.module.css";
import styles from "./play.module.css";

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
}) {
  const boxRef = useRef<HTMLDivElement>(null);
  const lines = toLines(target);
  const prevLines = before.flatMap((code) => code.split("\n"));
  const cursor = engine?.cursor ?? -1;

  // Keep the caret visible: long lines scroll sideways, long snippets scroll the page.
  useEffect(() => {
    if (!live) return;
    boxRef.current?.querySelector("[data-caret]")?.scrollIntoView({ block: "nearest", inline: "nearest" });
  }, [cursor, live]);

  /** One character cell. The caret cell is keyed by `nudge` so its shake animation replays. */
  function cell(i: number, content: ReactNode) {
    if (i === cursor && live) {
      return (
        <span key={`caret-${i}-${nudge}`} data-caret="" className={`${t.current} ${nudge ? styles.nudge : ""}`}>
          {content}
        </span>
      );
    }
    const ch = target[i];
    const auto = isAuto(target, i) && ch !== " " && ch !== "\t";
    return (
      <span key={i} className={auto ? styles.autoChar : i < cursor ? t.correct : t.pending}>
        {content}
      </span>
    );
  }

  return (
    <div className={`${t.editor} ${styles.editorFrame} ${live ? t.editorFocused : ""}`}>
      <div className={t.editorBar}>{header}</div>
      <div ref={boxRef} className={`${t.code} ${styles.code}`} aria-label="Code to type">
        {prevLines.map((text, i) => (
          <div key={`p${i}`} className={`${t.line} ${styles.doneLine}`}>
            <span className={t.gutter}>{i + 1}</span>
            <span className={t.text}>{text || " "}</span>
          </div>
        ))}
        {lines.map((line, li) => {
          const end = line.start + line.text.length; // index of this line's "\n"
          const onLine = cursor >= line.start && cursor <= end;
          return (
            <div key={li} className={`${t.line} ${onLine && live ? t.lineActive : ""}`}>
              <span className={t.gutter}>{prevLines.length + li + 1}</span>
              <span className={t.text}>
                {line.text.split("").map((ch, ci) => cell(line.start + ci, ch))}
                {end < target.length &&
                  cell(end, end === cursor && live ? <span className={t.enterGlyph}>↵</span> : " ")}
              </span>
            </div>
          );
        })}
        {afterNote && <div className={styles.afterNote}>{afterNote}</div>}
      </div>
      {overlay}
    </div>
  );
}
