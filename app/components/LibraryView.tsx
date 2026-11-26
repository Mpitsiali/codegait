"use client";

import Link from "next/link";
import { useState } from "react";
import { examples } from "../../lib/examples";
import { parseSnippet, toMarkdown } from "../../lib/format";
import { deleteEntry, listEntries } from "../../lib/library";
import { getBests, type SnippetBest } from "../../lib/progress";
import { snippetTarget, type Snippet } from "../../lib/snippets";
import { CopyButton, shareUrl } from "./ui";
import styles from "./app.module.css";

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
  const [stats, setStats] = useState(getBests);

  function remove(item: Item) {
    if (!window.confirm(`Delete "${item.snippet?.title ?? "this snippet"}"? This can't be undone.`)) return;
    deleteEntry(item.id);
    setItems(loadItems());
    setStats(getBests());
  }

  return (
    <>
      <section className={styles.hero}>
        <h1 className={styles.heroTitle}>Learn code by typing it.</h1>
        <p className={styles.heroSub}>
          Pick a snippet below and type it one step at a time. Each step explains what the code does.
        </p>
      </section>

      {items.length > 0 && (
        <section className={styles.section}>
          <div className={styles.sectionHead}>
            <h2 className={styles.sectionTitle}>Your code</h2>
            <Link href="/new/" className={`${styles.btn} ${styles.small}`}>
              + Add code
            </Link>
          </div>
          <div className={styles.cards}>
            {items.map((item) => (
              <Card key={item.id} id={item.id} snippet={item.snippet} stats={stats[item.id]}>
                <Link href={`/new/?id=${item.id}`} className={styles.footLink}>
                  Edit
                </Link>
                <ShareLink markdown={item.markdown} />
                <button className={`${styles.footLink} ${styles.footDanger}`} onClick={() => remove(item)}>
                  Delete
                </button>
              </Card>
            ))}
          </div>
        </section>
      )}

      <section className={styles.section}>
        <div className={styles.sectionHead}>
          <h2 className={styles.sectionTitle}>{items.length ? "Examples" : "Start with an example"}</h2>
        </div>
        <div className={styles.cards}>
          {examples.map((ex) => (
            <Card key={ex.id} id={ex.id} snippet={ex} stats={stats[ex.id]}>
              <Link href={`/new/?from=${ex.id}`} className={styles.footLink}>
                Edit a copy
              </Link>
              <ShareLink markdown={toMarkdown(ex)} />
            </Card>
          ))}
          {items.length === 0 && (
            <Link href="/new/" className={`${styles.card} ${styles.addCard}`}>
              <span className={styles.addIcon}>+</span>
              <span className={styles.cardTitle}>Add your own code</span>
              <span className={styles.cardMeta}>
                Paste any code. Optionally let an AI add step-by-step explanations first.
              </span>
            </Link>
          )}
        </div>
      </section>
    </>
  );
}

function ShareLink({ markdown }: { markdown: string }) {
  return <CopyButton label="Share link" doneLabel="Link copied ✓" getText={() => shareUrl(markdown)} className={styles.footLink} plain />;
}

function Card({
  id,
  snippet,
  stats,
  children,
}: {
  id: string;
  snippet: Snippet | null;
  stats?: SnippetBest;
  /** Secondary actions in the card footer. */
  children: React.ReactNode;
}) {
  if (!snippet) {
    return (
      <div className={styles.card}>
        <div className={styles.cardBody}>
          <div className={styles.cardTitle}>This snippet has errors</div>
          <div className={styles.cardMeta}>Click Edit to fix it.</div>
        </div>
        <div className={styles.cardFoot}>{children}</div>
      </div>
    );
  }
  const steps = snippet.blocks.length;
  return (
    <div className={styles.card}>
      <Link href={`/play/?id=${id}`} className={styles.cardBody}>
        <div className={styles.tags}>
          <span className={`${styles.tag} ${styles.tagLang}`}>{snippet.language}</span>
          {snippet.concept && <span className={styles.tag}>{snippet.concept}</span>}
        </div>
        <div className={styles.cardTitle}>{snippet.title}</div>
        <div className={styles.cardMeta}>
          {steps} {steps === 1 ? "step" : "steps"} · {minutes(snippet)}
          {snippet.quiz ? " · quiz at the end" : ""}
        </div>
        <div className={styles.cardStats}>
          {stats ? (
            <>
              <span className={styles.cardStars}>
                {"★".repeat(stats.bestStars ?? 1)}
                <span>{"★".repeat(3 - (stats.bestStars ?? 1))}</span>
              </span>
              Best <b>{stats.bestWpm} wpm</b>, <b>{stats.bestAccuracy}%</b>
            </>
          ) : (
            "Not practiced yet"
          )}
        </div>
        <span className={styles.cardCta}>{stats ? "Practice again →" : "Start →"}</span>
      </Link>
      <div className={styles.cardFoot}>{children}</div>
    </div>
  );
}
