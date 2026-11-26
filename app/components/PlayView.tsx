"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { parseSnippet } from "../../lib/format";
import { isExample, loadSnippet, markdownFor, nextSnippetId, saveEntry } from "../../lib/library";
import { getBests, recordRun, type SnippetBest } from "../../lib/progress";
import { decodeShare } from "../../lib/share";
import type { Snippet } from "../../lib/snippets";
import PlaySession from "./play/PlaySession";
import { ShareButton } from "./ui";
import styles from "./app.module.css";

type State =
  | { status: "loading" }
  | { status: "error"; message: string }
  | { status: "ready"; snippet: Snippet; markdown: string; source: "saved" | "example" | "shared" };

function initialState(id: string | null): State {
  if (id) {
    const snippet = loadSnippet(id);
    const markdown = markdownFor(id);
    if (!snippet || !markdown) return { status: "error", message: "This snippet doesn't exist in this browser." };
    return { status: "ready", snippet, markdown, source: isExample(id) ? "example" : "saved" };
  }
  if (new URLSearchParams(location.hash.slice(1)).get("s")) return { status: "loading" };
  return { status: "error", message: "No snippet selected." };
}

/**
 * Read the id with useSearchParams, not location.search: on client-side navigation
 * Next renders the new page before the browser URL changes.
 * Keyed by id so a different snippet always starts from fresh state, with two exceptions:
 * - saving a shared snippet changes the URL to its new id but keeps the same session (and results screen);
 * - a new share link pasted into this tab (only the #hash changes) loads fresh.
 */
export default function PlayView() {
  const id = useSearchParams().get("id");
  const [adopted, setAdopted] = useState<string | null>(null);
  const [hashLoads, setHashLoads] = useState(0);
  useEffect(() => {
    const onHash = () => setHashLoads((n) => n + 1);
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, []);
  const key = id && id !== adopted ? id : `shared-${hashLoads}`;
  return <Play key={key} id={id} onAdopt={setAdopted} />;
}

function Play({ id, onAdopt }: { id: string | null; onAdopt: (id: string) => void }) {
  const router = useRouter();
  const [state, setState] = useState(() => initialState(id));
  const [stats, setStats] = useState<SnippetBest | undefined>(() =>
    state.status === "ready" && state.source !== "shared" ? getBests()[state.snippet.id] : undefined,
  );

  // Shared links carry the snippet in the URL hash; decoding is async.
  useEffect(() => {
    const data = new URLSearchParams(location.hash.slice(1)).get("s");
    if (!data || state.status !== "loading") return;
    decodeShare(data)
      .then((markdown) => {
        const r = parseSnippet(markdown, "shared");
        setState(
          r.ok
            ? { status: "ready", snippet: r.snippet, markdown, source: "shared" }
            : { status: "error", message: `This shared snippet has errors: ${r.errors[0].message}` },
        );
      })
      .catch(() => setState({ status: "error", message: "This share link is broken or incomplete." }));
    // Runs once per mount: the component is re-keyed for every new share link.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (state.status === "loading") return <p className={styles.loading}>Loading shared snippet…</p>;
  if (state.status === "error") {
    return (
      <div className={styles.empty}>
        <p>{state.message}</p>
        <p style={{ marginTop: "1rem" }}>
          <Link href="/" className={styles.btn}>
            Back to library
          </Link>
        </p>
      </div>
    );
  }

  const { snippet, markdown, source } = state;
  const next = nextSnippetId(snippet.id);
  const nextHref = next ? `/play/?id=${next}` : "/";

  function saveShared() {
    const newId = saveEntry(markdown);
    if (!newId) return window.alert("Couldn't save: this browser's storage is blocked or full.");
    onAdopt(newId); // keep this session mounted when the URL changes
    router.replace(`/play/?id=${newId}`);
    setState({ status: "ready", snippet: { ...snippet, id: newId }, markdown, source: "saved" });
  }

  return (
    <>
      {source === "shared" && (
        <div className={styles.notice}>
          <span>Someone shared this snippet with you. Save it to keep it and track your best score.</span>
          <button className={`${styles.btn} ${styles.small} ${styles.primary}`} onClick={saveShared}>
            Save to my library
          </button>
        </div>
      )}
      <div className={styles.playBar}>
        <Link href="/" className={`${styles.btn} ${styles.small}`}>
          ← Library
        </Link>
        <span className={styles.playBarSpacer} />
        {stats && (
          <span className={styles.best}>
            {"★".repeat(stats.bestStars ?? 1)} · Best <b>{stats.bestWpm} wpm</b> · {stats.runs}{" "}
            {stats.runs === 1 ? "run" : "runs"}
          </span>
        )}
        {source === "saved" && (
          <Link href={`/new/?id=${snippet.id}`} className={`${styles.btn} ${styles.small}`}>
            Edit
          </Link>
        )}
        {source === "example" && (
          <Link href={`/new/?from=${snippet.id}`} className={`${styles.btn} ${styles.small}`}>
            Edit a copy
          </Link>
        )}
        <ShareButton markdown={markdown} className={styles.small} />
      </div>
      <PlaySession
        snippet={snippet}
        best={stats}
        nextHref={nextHref}
        onFinish={(s) => {
          const tracked = source !== "shared";
          const outcome = recordRun({
            snippetId: snippet.id,
            title: snippet.title,
            language: snippet.language,
            mode: s.mode,
            wpm: s.combined.wpm,
            accuracy: s.combined.accuracy,
            score: s.score,
            stars: s.stars,
            chars: s.combined.correct,
            durationMs: s.combined.ms,
            maxStreak: s.combined.maxStreak,
            log: s.combined.log,
            trackBest: tracked,
          });
          if (tracked) setStats(getBests()[snippet.id]);
          return outcome;
        }}
      />
    </>
  );
}
