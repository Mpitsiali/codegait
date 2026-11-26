"use client";

import { useEffect, type KeyboardEvent, type ReactNode, type RefObject } from "react";
import { needsFixing, type EngineState } from "../../../lib/engine";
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
  flash,
  focused,
  overlay,
  header,
  boxRef,
  onKeyDown,
  onFocus,
  onBlur,
}: {
  target: string;
  /** Null before the run starts: the code is shown untyped. */
  engine: EngineState | null;
  /** Code already finished in earlier rounds, shown dimmed above. */
  before?: string[];
  /** E.g. "2 more steps", shown faded below. */
  afterNote?: string;
  /** True while keys are accepted (caret shown). */
  live: boolean;
  flash: boolean;
  focused: boolean;
  overlay?: ReactNode;
  header: ReactNode;
  boxRef: RefObject<HTMLDivElement | null>;
  onKeyDown: (e: KeyboardEvent<HTMLDivElement>) => void;
  onFocus: () => void;
  onBlur: () => void;
}) {
  const lines = toLines(target);
  const prevLines = before.flatMap((code) => code.split("\n"));
  const cursor = engine?.cursor ?? -1;
  const stuck = live && engine !== null && needsFixing(engine);

  // Keep the caret visible: long lines scroll sideways, long snippets scroll the page.
  useEffect(() => {
    if (!live) return;
    boxRef.current?.querySelector("[data-caret]")?.scrollIntoView({ block: "nearest", inline: "nearest" });
  }, [cursor, live, boxRef]);

  function charClass(i: number): string {
    const typed = engine?.typed[i];
    if (i === cursor && live) return `${t.current} ${flash ? t.flash : ""}`;
    if (typed === undefined) return t.pending;
    return typed === target[i] ? t.correct : t.wrong;
  }

  return (
    <div className={`${t.editor} ${focused ? t.editorFocused : ""}`}>
      <div className={t.editorBar}>{header}</div>
      <div
        ref={boxRef}
        className={`${t.code} ${styles.code}`}
        tabIndex={0}
        onKeyDown={onKeyDown}
        onFocus={onFocus}
        onBlur={onBlur}
        aria-label="Typing area"
      >
        {prevLines.map((text, i) => (
          <div key={`p${i}`} className={`${t.line} ${styles.doneLine}`}>
            <span className={t.gutter}>{i + 1}</span>
            <span className={t.text}>{text || " "}</span>
          </div>
        ))}
        {lines.map((line, li) => {
          const end = line.start + line.text.length; // index of this line's "\n"
          const onLine = cursor >= line.start && cursor <= end;
          const hasNewline = end < target.length;
          return (
            <div key={li} className={`${t.line} ${onLine && live ? t.lineActive : ""}`}>
              <span className={t.gutter}>{prevLines.length + li + 1}</span>
              <span className={t.text}>
                {line.text.split("").map((ch, ci) => {
                  const i = line.start + ci;
                  return (
                    <span key={i} className={charClass(i)} data-caret={i === cursor && live ? "" : undefined}>
                      {ch}
                    </span>
                  );
                })}
                {hasNewline && (
                  <span className={charClass(end)} data-caret={end === cursor && live ? "" : undefined}>
                    {cursor === end && live ? <span className={t.enterGlyph}>↵</span> : " "}
                  </span>
                )}
                {stuck && li === lines.length - 1 && (
                  <span className={styles.endCaret} data-caret="">
                    {" "}
                  </span>
                )}
              </span>
            </div>
          );
        })}
        {afterNote && <div className={styles.afterNote}>{afterNote}</div>}
        {overlay}
      </div>
    </div>
  );
}
