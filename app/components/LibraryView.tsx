"use client";

import Link from "next/link";
import { useState } from "react";
import { examples } from "../../lib/examples";
import { parseSnippet, toMarkdown } from "../../lib/format";
import { deleteEntry, listEntries } from "../../lib/library";
import { getBests, type SnippetBest } from "../../lib/progress";
import { snippetTarget, type Snippet } from "../../lib/snippets";
import { Button, Icon, SectionHead, ShareButton, Stars } from "./ui";
import styles from "./LibraryView.module.css";

interface Item {
  id: string;
  markdown: string;
  snippet: Snippet | null;
}

function loadItems(): Item[] {
  return listEntries().map((e) => {
    const r = parseSnippet(e.markdown, e.id);
    return { id: e.id, markdown: e.markdown, snippet: r.ok ? r.snippet : null };
  });
}

/** Rough typing time at a beginner-friendly 30 wpm. */
function minutes(s: Snippet): string {
  const m = snippetTarget(s).length / 5 / 30;
  return m < 1 ? "under 1 min" : `~${Math.round(m)} min`;
}

export default function LibraryView() {
  const [items, setItems] = useState(loadItems);
  const [bests, setBests] = useState(getBests);

  function remove(item: Item) {
    if (!window.confirm(`Delete "${item.snippet?.title ?? "this snippet"}"? This can't be undone.`)) return;
    deleteEntry(item.id);
    setItems(loadItems());
    setBests(getBests());
  }

  return (
    <>
      <section className={styles.intro}>
        <h1 className={styles.title}>Type the code. Get the idea.</h1>
        <p className={styles.sub}>
          Paste any snippet. Type it step by step while each step explains what it does.
          <br />A quick quiz at the end checks you got it.
        </p>
      </section>

      {items.length > 0 && (
        <section className={styles.section}>
          <SectionHead title="Your snippets" note={items.length} />
          <ul className={styles.list}>
            {items.map((item) => (
              <Row key={item.id} id={item.id} snippet={item.snippet} best={bests[item.id]}>
                <Button href={`/new/?id=${item.id}`} variant="ghost" size="sm" iconOnly aria-label="Edit" title="Edit">
                  <Icon.Edit />
                </Button>
                <ShareButton markdown={item.markdown} iconOnly />
                <Button variant="danger" size="sm" iconOnly aria-label="Delete" title="Delete" onClick={() => remove(item)}>
                  <Icon.Trash />
                </Button>
              </Row>
            ))}
          </ul>
        </section>
      )}

      <section className={styles.section}>
        <SectionHead title={items.length ? "Examples" : "Start with an example"} />
        <ul className={styles.list}>
          {examples.map((ex) => (
            <Row key={ex.id} id={ex.id} snippet={ex} best={bests[ex.id]}>
              <Button href={`/new/?from=${ex.id}`} variant="ghost" size="sm" iconOnly aria-label="Edit a copy" title="Edit a copy">
                <Icon.Edit />
              </Button>
              <ShareButton markdown={toMarkdown(ex)} iconOnly />
            </Row>
          ))}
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
        </ul>
      </section>
    </>
  );
}

function Row({
  id,
  snippet,
  best,
  children,
}: {
  id: string;
  snippet: Snippet | null;
  best?: SnippetBest;
  /** Small actions (edit, share, delete). */
  children: React.ReactNode;
}) {
  if (!snippet) {
    return (
      <li className={styles.row}>
        <div className={styles.main}>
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
      <Link href={href} className={styles.main}>
        <span className={styles.lang}>{snippet.language}</span>
        <span className={styles.rowTitle}>{snippet.title}</span>
        <span className={styles.meta}>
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
