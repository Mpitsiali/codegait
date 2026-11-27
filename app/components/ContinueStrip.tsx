"use client";

import { loadSnippet } from "../../lib/library";
import { getBests, getRuns } from "../../lib/progress";
import type { Snippet } from "../../lib/snippets";
import { Button, Icon, Stars } from "./ui";
import styles from "./ContinueStrip.module.css";

/** The most recently practiced snippet that still exists (shared or deleted ones are skipped). */
function lastPracticed(): Snippet | undefined {
  const runs = getRuns();
  for (let i = runs.length - 1; i >= 0; i--) {
    const s = loadSnippet(runs[i].snippetId);
    if (s) return s;
  }
  return undefined;
}

/** Landing page, returning visitors only: jump back into the last snippet. */
export default function ContinueStrip() {
  const snippet = lastPracticed();
  if (!snippet) return null;
  const best = getBests()[snippet.id];
  const href = `/play/?id=${snippet.id}`;
  return (
    <div className={styles.strip}>
      <span className={styles.label}>Continue</span>
      <span className={styles.lang}>{snippet.language}</span>
      <span className={styles.title}>{snippet.title}</span>
      {best?.bestStars !== undefined && <Stars n={best.bestStars} size={13} />}
      <Button href={href} variant="secondary" size="sm" className={styles.go}>
        Practice
        <Icon.ArrowRight />
      </Button>
    </div>
  );
}
