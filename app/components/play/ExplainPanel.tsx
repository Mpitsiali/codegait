"use client";

import type { Snippet } from "../../../lib/snippets";
import { Prose } from "../ui";
import { firstSentence } from "./SidePanel";
import styles from "./ExplainPanel.module.css";

/** Right panel of the practice screen: the full explanation of the open step. */
export default function ExplainPanel({
  snippet,
  current,
  breakNext,
  showStep,
  hasNotes,
  lineNote,
  commentToken,
}: {
  snippet: Snippet;
  /** The open step: the one being typed, or the next one during a break. */
  current: number;
  breakNext: boolean;
  /** The snippet has step explanations. */
  showStep: boolean;
  /** The code has comments (shown as notes). */
  hasNotes: boolean;
  /** Full note for the line being typed; "" when it has none. */
  lineNote: string;
  /** "//" or "#": the comment is shown the way the code writes it. */
  commentToken?: string;
}) {
  const steps = snippet.blocks;
  const step = steps[current];
  const upNext = !breakNext ? steps[current + 1] : undefined;

  return (
    <aside className={styles.panel} aria-label="Explanation">
      {showStep && (
        <>
          <div className={styles.head}>
            <h2 id="explain-title" className={styles.label}>
              {steps.length > 1
                ? `Step ${current + 1} of ${steps.length}`
                : "What this code does"}
            </h2>
            {breakNext && <span className={styles.next}>next</span>}
          </div>
          {/* keyed so the text fades in again when the step changes */}
          <div key={current} className={styles.body}>
            {step?.explain ? (
              <Prose text={step.explain} className={styles.prose} />
            ) : (
              <p className={styles.muted}>No explanation for this step.</p>
            )}
          </div>
          {upNext?.explain && (
            <p className={styles.upNext}>
              <span className={styles.upNextLabel}>Up next</span>
              {firstSentence(upNext.explain)}
            </p>
          )}
        </>
      )}
      {hasNotes && (
        <div className={showStep ? styles.lineNote : undefined}>
          <h3 className={styles.label}>Comment on this line</h3>
          {lineNote ? (
            <p key={lineNote} className={styles.lineNoteText}>
              {commentToken && (
                <span className={styles.lineNoteToken}>{commentToken} </span>
              )}
              {lineNote}
            </p>
          ) : (
            <p className={styles.muted}>No comment on this line.</p>
          )}
        </div>
      )}
    </aside>
  );
}
