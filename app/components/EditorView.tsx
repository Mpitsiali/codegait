"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useMemo, useState, type KeyboardEvent } from "react";
import { examples } from "../../lib/examples";
import { parseSnippet, toMarkdown, type ParseResult } from "../../lib/format";
import { clearDraft, getEntry, loadDraft, markdownFor, saveDraft, saveEntry } from "../../lib/library";
import { CopyPromptButton, PromptDetails, Prose } from "./ui";
import styles from "./app.module.css";

/** useSearchParams, not location.search: see PlayView. Keyed so switching snippets resets the editor. */
export default function EditorView() {
  const params = useSearchParams();
  const id = params.get("id");
  const from = params.get("from");
  return <Editor key={`${id}|${from}`} id={id} from={from} />;
}

function Editor({ id, from }: { id: string | null; from: string | null }) {
  const router = useRouter();
  const [{ editId, initial }] = useState(() => {
    const entry = id ? getEntry(id) : undefined;
    if (entry) return { editId: entry.id, initial: entry.markdown };
    return { editId: null, initial: (from && markdownFor(from)) || loadDraft() };
  });
  const [text, setText] = useState(initial);
  const [saveError, setSaveError] = useState("");
  const result = useMemo(() => parseSnippet(text), [text]);
  const empty = !text.trim();

  function update(next: string) {
    setText(next);
    if (!editId) saveDraft(next);
  }

  function onKeyDown(e: KeyboardEvent<HTMLTextAreaElement>) {
    // Tab inserts a tab character, so pasted code can be fixed by hand. Esc then Tab leaves the box.
    if (e.key !== "Tab" || e.shiftKey) return;
    e.preventDefault();
    const el = e.currentTarget;
    const { selectionStart: a, selectionEnd: b } = el;
    update(text.slice(0, a) + "\t" + text.slice(b));
    requestAnimationFrame(() => el.setSelectionRange(a + 1, a + 1));
  }

  function save() {
    const id = saveEntry(text, editId ?? undefined);
    if (!id) {
      setSaveError("Couldn't save: this browser's storage is blocked or full.");
      return;
    }
    if (!editId) clearDraft();
    router.push(`/play/?id=${id}`);
  }

  const status = empty
    ? { tone: "idle", text: "Waiting for code" }
    : result.ok
      ? {
          tone: "ok",
          text: `✓ Ready: ${result.snippet.blocks.length} ${result.snippet.blocks.length === 1 ? "step" : "steps"}${
            result.snippet.quiz ? " + quiz" : ""
          }`,
        }
      : {
          tone: "bad",
          text: `${result.errors.length} ${result.errors.length === 1 ? "problem" : "problems"} to fix`,
        };

  return (
    <>
      <div className={styles.pageHead}>
        <div>
          <h1 className={styles.pageTitle}>{editId ? "Edit your code" : "Add your own code"}</h1>
          <p className={styles.pageSub}>Paste plain code, or let an AI split it into explained steps first.</p>
        </div>
        <Link href="/" className={styles.btn}>
          Cancel
        </Link>
      </div>

      <div className={styles.editorGrid}>
        <ol className={styles.wizard}>
          <li className={styles.wizStep}>
            <div className={styles.wizNum}>1</div>
            <div className={styles.wizBody}>
              <div className={styles.wizTitle}>
                Get explanations from an AI <span className={styles.optional}>optional</span>
              </div>
              <p className={styles.wizText}>
                Copy the prompt, paste it into ChatGPT, Claude or any AI, then paste your code under it. Copy the
                AI&apos;s whole reply.
              </p>
              <div className={styles.actions}>
                <CopyPromptButton />
              </div>
              <PromptDetails />
            </div>
          </li>

          <li className={styles.wizStep}>
            <div className={styles.wizNum}>2</div>
            <div className={styles.wizBody}>
              <div className={styles.wizTitle}>Paste the AI&apos;s reply, or any code</div>
              <textarea
                className={styles.textarea}
                value={text}
                onChange={(e) => update(e.target.value)}
                onKeyDown={onKeyDown}
                placeholder="Paste here…"
                spellCheck={false}
                autoFocus
                aria-label="Code or AI reply"
              />
              {empty && (
                <p className={styles.wizText}>
                  Just want to see the format?{" "}
                  <button className={styles.inlineLink} onClick={() => update(toMarkdown(examples[1]))}>
                    Load an example
                  </button>
                </p>
              )}
            </div>
          </li>

          <li className={styles.wizStep}>
            <div className={styles.wizNum}>3</div>
            <div className={styles.wizBody}>
              <div className={styles.wizTitle}>Check it and start</div>
              <div className={styles.saveRow}>
                <span className={`${styles.status} ${styles[`status_${status.tone}`]}`}>{status.text}</span>
                <button className={`${styles.btn} ${styles.primary} ${styles.big}`} disabled={!result.ok} onClick={save}>
                  Save &amp; start typing →
                </button>
              </div>
              {saveError && <div className={`${styles.issue} ${styles.issueError}`}>{saveError}</div>}
              {!result.ok && !empty && (
                <div className={styles.issues}>
                  {result.errors.map((e, i) => (
                    <div key={i} className={`${styles.issue} ${styles.issueError}`}>
                      {e.message}
                    </div>
                  ))}
                </div>
              )}
              {result.warnings.length > 0 && (
                <div className={styles.issues}>
                  {result.warnings.map((w, i) => (
                    <div key={i} className={`${styles.issue} ${styles.issueWarn}`}>
                      {w.message}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </li>
        </ol>

        <Preview result={result} empty={empty} />
      </div>
    </>
  );
}

function Preview({ result, empty }: { result: ParseResult; empty: boolean }) {
  return (
    <div className={styles.preview}>
      <div className={styles.previewLabel}>Preview</div>
      {empty && <p className={styles.prose}>Your steps will show up here.</p>}
      {!empty && !result.ok && <p className={styles.prose}>Fix the problems on the left to see the preview.</p>}
      {result.ok && (
        <>
          <div className={styles.tags}>
            <span className={`${styles.tag} ${styles.tagLang}`}>{result.snippet.language}</span>
            {result.snippet.concept && <span className={styles.tag}>{result.snippet.concept}</span>}
          </div>
          <div className={styles.previewTitle}>{result.snippet.title}</div>
          {result.snippet.summary && <Prose text={result.snippet.summary} />}
          {result.snippet.blocks.map((b, i) => (
            <div key={i} className={styles.previewStep}>
              <div className={styles.previewStepNum}>Step {i + 1}</div>
              {b.explain ? <Prose text={b.explain} /> : <p className={styles.prose}>No explanation.</p>}
              <pre className={styles.pre}>{b.code}</pre>
            </div>
          ))}
          {result.snippet.quiz && (
            <div className={styles.previewStep}>
              <div className={styles.previewStepNum}>Quiz</div>
              <Prose text={result.snippet.quiz.question} />
              {result.snippet.quiz.code && <pre className={styles.pre}>{result.snippet.quiz.code}</pre>}
              {result.snippet.quiz.options.map((o, i) => (
                <div
                  key={i}
                  className={`${styles.quizOption} ${i === result.snippet.quiz!.answer ? styles.quizOptionRight : ""}`}
                >
                  {i === result.snippet.quiz!.answer ? "✓ " : "· "}
                  {o}
                </div>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}
