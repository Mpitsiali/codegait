"use client";

import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent, type ReactNode } from "react";
import { isAuto, type EngineState } from "../../../lib/engine";
import { clampNotesWidth, NOTES_WIDTH } from "../../../lib/settings";
import { cx, Icon } from "../ui";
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
  commentToken,
  notesOpen = true,
  onToggleNotes,
  notesWidth = NOTES_WIDTH.default,
  onNotesWidth,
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
  /** The language's line comment token ("//", "#"), shown before each note so it reads as a comment. */
  commentToken?: string;
  /** Show the notes column. With `onToggleNotes`, a Notes button in the header switches it. */
  notesOpen?: boolean;
  onToggleNotes?: () => void;
  /** Notes column width in px. With `onNotesWidth`, the divider can be dragged (double-click resets). */
  notesWidth?: number;
  onNotesWidth?: (px: number) => void;
  /** Scroll the caret into view as it moves. Off for the landing demo, which must never scroll the page. */
  followCaret?: boolean;
}) {
  const boxRef = useRef<HTMLDivElement>(null);
  const splitRef = useRef<HTMLDivElement>(null);
  const [dragWidth, setDragWidth] = useState<number | null>(null);
  const lines = toLines(target);
  const prevLines = before.flatMap((code) => code.split("\n"));
  const cursor = engine?.cursor ?? -1;

  const hasNotes = !!notes?.some(Boolean) || !!beforeNotes?.some(Boolean);
  const showNotes = hasNotes && notesOpen;
  const width = dragWidth ?? notesWidth;

  // Keep the caret visible: long lines scroll sideways, long snippets scroll the page.
  useEffect(() => {
    if (!live || !followCaret) return;
    boxRef.current
      ?.querySelector("[data-caret]")
      ?.scrollIntoView({ block: "nearest", inline: "nearest" });
  }, [cursor, live, followCaret]);

  /** Drag the divider: moving it left widens the notes. Saved once, on release. */
  function startResize(e: ReactPointerEvent<HTMLDivElement>) {
    if (!onNotesWidth || e.button !== 0) return;
    e.preventDefault();
    const handle = e.currentTarget;
    handle.setPointerCapture(e.pointerId);
    const startX = e.clientX;
    const startWidth = notesWidth;
    // Leave the code at least ~15rem.
    const room = (splitRef.current?.clientWidth ?? 1000) - 240;
    let w = startWidth;
    const move = (ev: PointerEvent) => {
      w = clampNotesWidth(Math.min(room, startWidth + (startX - ev.clientX)));
      setDragWidth(w);
    };
    const end = () => {
      handle.removeEventListener("pointermove", move);
      handle.removeEventListener("pointerup", end);
      handle.removeEventListener("pointercancel", end);
      setDragWidth(null);
      if (w !== startWidth) onNotesWidth(w);
    };
    handle.addEventListener("pointermove", move);
    handle.addEventListener("pointerup", end);
    handle.addEventListener("pointercancel", end);
  }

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

  /** Whether the cursor is on each line of `target`. */
  const onLine = lines.map(
    (line) => cursor >= line.start && cursor <= line.start + line.text.length,
  );

  /** A dotted line from the end of the code to its comment. */
  const leader = (note: string | undefined, active = false) =>
    showNotes && note ? (
      <span className={cx(styles.leader, active && styles.leaderActive)} aria-hidden="true" />
    ) : null;

  /** One comment, written the way the language writes it: "// text" or "# text". */
  const comment = (text: string | undefined) =>
    text ? (
      <>
        {commentToken && <span className={styles.noteToken}>{commentToken} </span>}
        {text}
      </>
    ) : null;

  const code = (
    <>
      {prevLines.map((text, i) => (
        <div key={`p${i}`} className={cx(styles.line, styles.doneLine)}>
          <span className={styles.gutter}>{i + 1}</span>
          <span className={styles.text}>{text || " "}</span>
          {leader(beforeNotes?.[i])}
        </div>
      ))}
      {lines.map((line, li) => {
        const end = line.start + line.text.length; // index of this line's "\n"
        return (
          <div
            key={li}
            className={cx(styles.line, onLine[li] && live && styles.lineActive)}
          >
            <span className={styles.gutter}>{prevLines.length + li + 1}</span>
            <span className={styles.text}>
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
            {leader(notes?.[li], onLine[li] && engine !== null)}
          </div>
        );
      })}
      {afterNote && <div className={styles.afterNote}>{afterNote}</div>}
    </>
  );

  return (
    <div className={cx(styles.frame, live && styles.live)}>
      <div className={styles.bar}>
        {header}
        {hasNotes && onToggleNotes && (
          <button
            type="button"
            className={cx(styles.notesToggle, notesOpen && styles.notesToggleOn)}
            aria-pressed={notesOpen}
            title={
              notesOpen
                ? "Hide the code comments. You never type them."
                : "Show the code comments beside the code. You never type them."
            }
            onClick={(e) => {
              onToggleNotes();
              e.currentTarget.blur(); // keys go back to typing
            }}
          >
            <Icon.Notes size={14} />
            Comments
            {notesOpen && <Icon.Close size={12} />}
          </button>
        )}
      </div>
      <div ref={boxRef} className={styles.code} aria-label="Code to type">
        {showNotes ? (
          // Code and notes are two columns with rows of the same height, so each note stays
          // level with its line while the code column scrolls sideways on its own.
          <div
            ref={splitRef}
            className={cx(styles.split, dragWidth !== null && styles.dragging)}
          >
            <div className={styles.codeCol}>{code}</div>
            <div
              className={cx(styles.divider, onNotesWidth && styles.dividerDrag)}
              role={onNotesWidth ? "separator" : undefined}
              aria-orientation={onNotesWidth ? "vertical" : undefined}
              aria-label={onNotesWidth ? "Resize comments" : undefined}
              title={onNotesWidth ? "Drag to resize. Double-click to reset." : undefined}
              onPointerDown={startResize}
              onDoubleClick={() => onNotesWidth?.(NOTES_WIDTH.default)}
            />
            <div className={styles.notesCol} style={{ width }} aria-label="Code comments, not typed">
              {prevLines.map((_, i) => (
                <div
                  key={`p${i}`}
                  className={styles.note}
                  title={beforeNotes?.[i] || undefined}
                >
                  {comment(beforeNotes?.[i])}
                </div>
              ))}
              {lines.map((_, li) => {
                const active = onLine[li] && engine !== null;
                return (
                  <div
                    key={li}
                    className={cx(
                      styles.note,
                      active && styles.noteActive,
                      active && live && styles.lineActive,
                    )}
                    title={notes?.[li] || undefined}
                  >
                    {comment(notes?.[li])}
                  </div>
                );
              })}
            </div>
          </div>
        ) : (
          code
        )}
      </div>
      {overlay}
    </div>
  );
}
