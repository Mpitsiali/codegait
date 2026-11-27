"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useMemo, useState, type KeyboardEvent } from "react";
import { examples } from "../../lib/examples";
import { parseSnippet, toMarkdown, type ParseResult } from "../../lib/format";
import {
  clearDraft,
  getEntry,
  loadDraft,
  markdownFor,
  saveDraft,
  saveEntry,
} from "../../lib/library";
import { withNotes } from "../../lib/comments";
import { loadSettings, saveSettings } from "../../lib/settings";
import {
  Button,
  cx,
  CopyPromptButton,
  Icon,
  PageHead,
  PromptDetails,
  Prose,
  Tags,
  Toggle,
} from "./ui";
import styles from "./EditorView.module.css";

/** useSearchParams, not location.search: see PlayView. Keyed so switching snippets resets the editor. */
export default function EditorView() {
  const params = useSearchParams();
  const id = params.get("id");
  const from = params.get("from");
  return <Editor key={`${id}|${from}`} id={id} from={from} />;
}

function Editor({ id, from }: { id: string | null; from: string | null }) {
  const router = useRouter();
  // The unsaved draft belongs to a fresh "Add code" page only. Editing a snippet or a copy of an
  // example never reads or overwrites it.
  const useDraft = !id && !from;
  const [{ editId, initial }] = useState(() => {
    const entry = id ? getEntry(id) : undefined;
    if (entry) return { editId: entry.id, initial: entry.markdown };
    if (from) return { editId: null, initial: markdownFor(from) ?? "" };
    return { editId: null, initial: useDraft ? loadDraft() : "" };
  });
  const [text, setText] = useState(initial);
  const [title, setTitle] = useState("");
  const [saveError, setSaveError] = useState("");
  const [promptComments, setPromptComments] = useState(
    () => loadSettings().promptComments,
  );
  function togglePromptComments() {
    const next = !promptComments;
    setPromptComments(next);
    saveSettings({ ...loadSettings(), promptComments: next });
  }
  const result = useMemo(() => parseSnippet(text), [text]);
  const empty = !text.trim();
  const needsTitle = result.ok && result.plain;

  function update(next: string) {
    setText(next);
    if (useDraft) saveDraft(next);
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
    if (!result.ok) return;
    // Plain code has no title of its own: store it in the snippet format with the title typed here.
    const markdown = result.plain
      ? toMarkdown({
          ...result.snippet,
          title: title.trim() || "Untitled snippet",
        })
      : text;
    const savedId = saveEntry(markdown, editId ?? undefined);
    if (!savedId) {
      setSaveError("Couldn't save: this browser's storage is blocked or full.");
      return;
    }
    if (useDraft) clearDraft();
    router.push(`/play/?id=${savedId}`);
  }

  // Code comments become notes beside the code (never typed).
  const noteCount = result.ok ? withNotes(result.snippet).count : 0;

  const status = empty
    ? { tone: "idle", text: "Waiting for code" }
    : result.ok
      ? {
          tone: "ok",
          text: `Ready: ${result.snippet.blocks.length} ${result.snippet.blocks.length === 1 ? "step" : "steps"}${
            result.snippet.quiz ? " + quiz" : ""
          }${noteCount ? ` + ${noteCount} ${noteCount === 1 ? "note" : "notes"}` : ""}`,
        }
      : {
          tone: "bad",
          text: `${result.errors.length} ${result.errors.length === 1 ? "problem" : "problems"} to fix`,
        };

  return (
    <>
      <PageHead
        title={editId ? "Edit snippet" : "Add your own code"}
        sub="Paste plain code, or let an AI split it into explained steps first."
      >
        <Button href="/learn/" variant="ghost">
          Cancel
        </Button>
      </PageHead>

      <div className={styles.grid}>
        <ol className={styles.steps}>
          <li className={styles.step}>
            <span className={styles.num}>1</span>
            <div className={styles.body}>
              <h2 className={styles.stepTitle}>
                Get explanations from an AI{" "}
                <span className={styles.optional}>optional</span>
              </h2>
              <p className={styles.text}>
                Copy the prompt, paste it into ChatGPT, Claude or any AI, then
                paste your code under it. Copy the AI&apos;s whole reply.
              </p>
              <Toggle checked={promptComments} onChange={togglePromptComments}>
                Ask for short code comments
              </Toggle>
              <p className={styles.hint}>
                Comments show beside the code as notes while you type. They are
                never typed.
              </p>
              <div className={styles.row}>
                <CopyPromptButton comments={promptComments} />
              </div>
              <PromptDetails comments={promptComments} />
            </div>
          </li>

          <li className={styles.step}>
            <span className={styles.num}>2</span>
            <div className={styles.body}>
              <h2 className={styles.stepTitle}>
                <label htmlFor="snippet-input">
                  Paste the AI&apos;s reply, or any code
                </label>
              </h2>
              <textarea
                id="snippet-input"
                className={styles.textarea}
                value={text}
                onChange={(e) => update(e.target.value)}
                onKeyDown={onKeyDown}
                placeholder="Paste here…"
                spellCheck={false}
                autoFocus
              />
              <p className={styles.text}>
                Tab inserts a tab. Press Esc, then Tab, to leave the box.
                {empty && (
                  <>
                    {" "}
                    Want to see the format?{" "}
                    <button
                      className={styles.linkBtn}
                      onClick={() => update(toMarkdown(examples[1]))}
                    >
                      Load an example
                    </button>
                  </>
                )}
              </p>
            </div>
          </li>

          <li className={styles.step}>
            <span className={styles.num}>3</span>
            <div className={styles.body}>
              <h2 className={styles.stepTitle}>Check it and start</h2>
              {needsTitle && (
                <label className={styles.field}>
                  <span className={styles.fieldLabel}>Title</span>
                  <input
                    className={styles.input}
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="e.g. Reverse a linked list"
                    maxLength={80}
                  />
                </label>
              )}
              <div className={styles.saveRow}>
                <span
                  className={cx(styles.status, styles[`status_${status.tone}`])}
                  role="status"
                >
                  {status.tone === "ok" && <Icon.Check />}
                  {status.tone === "bad" && <Icon.Alert />}
                  {status.text}
                </span>
                <Button
                  variant="primary"
                  size="lg"
                  disabled={!result.ok}
                  onClick={save}
                >
                  Save and start typing
                  <Icon.ArrowRight />
                </Button>
              </div>
              {saveError && (
                <div className={cx(styles.issue, styles.issueError)}>
                  {saveError}
                </div>
              )}
              {!result.ok && !empty && (
                <ul className={styles.issues}>
                  {result.errors.map((e, i) => (
                    <li key={i} className={cx(styles.issue, styles.issueError)}>
                      {e.message}
                    </li>
                  ))}
                </ul>
              )}
              {result.warnings.length > 0 && (
                <ul className={styles.issues}>
                  {result.warnings.map((w, i) => (
                    <li key={i} className={cx(styles.issue, styles.issueWarn)}>
                      {w.message}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </li>
        </ol>

        <Preview
          result={result}
          empty={empty}
          title={needsTitle ? title.trim() || "Untitled snippet" : undefined}
        />
      </div>
    </>
  );
}

function Preview({
  result,
  empty,
  title,
}: {
  result: ParseResult;
  empty: boolean;
  title?: string;
}) {
  return (
    <aside className={styles.preview} aria-label="Preview">
      <div className={styles.previewLabel}>Preview</div>
      {empty && <p className={styles.text}>Your steps will show up here.</p>}
      {!empty && !result.ok && (
        <p className={styles.text}>
          Fix the problems on the left to see the preview.
        </p>
      )}
      {result.ok && (
        <>
          <Tags items={[result.snippet.language, result.snippet.concept]} />
          <div className={styles.previewTitle}>
            {title ?? result.snippet.title}
          </div>
          {result.snippet.summary && <Prose text={result.snippet.summary} />}
          {result.snippet.blocks.map((b, i) => (
            <div key={i} className={styles.previewStep}>
              <div className={styles.previewStepNum}>Step {i + 1}</div>
              {b.explain ? (
                <Prose text={b.explain} />
              ) : (
                <p className={styles.text}>No explanation.</p>
              )}
              <pre className={styles.pre}>{b.code}</pre>
            </div>
          ))}
          {result.snippet.quiz && (
            <div className={styles.previewStep}>
              <div className={styles.previewStepNum}>Quiz</div>
              <Prose text={result.snippet.quiz.question} />
              {result.snippet.quiz.code && (
                <pre className={styles.pre}>{result.snippet.quiz.code}</pre>
              )}
              <ul className={styles.quizOptions}>
                {result.snippet.quiz.options.map((o, i) => (
                  <li
                    key={i}
                    className={cx(
                      i === result.snippet.quiz!.answer && styles.quizRight,
                    )}
                  >
                    {i === result.snippet.quiz!.answer && <Icon.Check />}
                    {o}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </>
      )}
    </aside>
  );
}
