"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import type { SnippetBest } from "../../lib/progress";
import { snippetTarget, type Snippet } from "../../lib/snippets";
import { Button, cx, Icon, Stars } from "./ui";
import styles from "./SnippetRow.module.css";

/** Rough typing time at a beginner-friendly 30 wpm. */
export function minutes(s: Snippet): string {
  const m = snippetTarget(s).length / 5 / 30;
  return m < 1 ? "under 1 min" : `~${Math.round(m)} min`;
}

/** The bordered list that holds snippet rows. */
export function SnippetList({ children }: { children: ReactNode }) {
  return <ul className={styles.list}>{children}</ul>;
}

/**
 * One snippet: title and size, your best, small actions, and Start / Practice.
 * `tag` fills the narrow left column (the language, in mixed lists); without it the column is dropped.
 */
export function SnippetRow({
  id,
  snippet,
  best,
  tag,
  children,
}: {
  id: string;
  snippet: Snippet | null;
  best?: SnippetBest;
  tag?: string;
  /** Small actions (edit, share, delete). */
  children: ReactNode;
}) {
  if (!snippet) {
    return (
      <li className={styles.row}>
        <div className={cx(styles.main, styles.noTag)}>
          <span className={styles.rowTitle}>This snippet has errors</span>
          <span className={styles.meta}>Edit it to fix them.</span>
        </div>
        <div className={styles.actions}>{children}</div>
      </li>
    );
  }
  const steps = snippet.blocks.length;
  const href = `/play/?id=${id}`;
  return (
    <li className={styles.row}>
      <Link href={href} className={cx(styles.main, !tag && styles.noTag)}>
        {tag && <span className={styles.tag}>{tag}</span>}
        <span className={styles.rowTitle}>{snippet.title}</span>
        <span className={styles.meta}>
          {!tag && snippet.concept && <>{snippet.concept} · </>}
          {steps} {steps === 1 ? "step" : "steps"} · {minutes(snippet)}
          {snippet.quiz ? " · quiz" : ""}
        </span>
      </Link>
      <div className={styles.best}>
        {best ? (
          <>
            <Stars n={best.bestStars ?? 1} size={13} />
            <span>
              {best.bestWpm} wpm · {best.bestAccuracy}%
              {best.bestScore !== undefined && <> · {best.bestScore.toLocaleString()}</>}
            </span>
          </>
        ) : (
          <span className={styles.new}>Not practiced yet</span>
        )}
      </div>
      <div className={styles.actions}>{children}</div>
      <Button href={href} variant={best ? "secondary" : "primary"} size="sm" className={styles.start}>
        {best ? "Practice" : "Start"}
        <Icon.ArrowRight />
      </Button>
    </li>
  );
}

/** Last row of a list: go paste your own code. */
export function AddCodeRow() {
  return (
    <li>
      <Link href="/new/" className={styles.addRow}>
        <span className={styles.addIcon}>
          <Icon.Plus />
        </span>
        <span>
          <span className={styles.addTitle}>Add your own code</span>
          <span className={styles.meta}>Paste any code. An AI can split it into explained steps first.</span>
        </span>
      </Link>
    </li>
  );
}
