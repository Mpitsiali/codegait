"use client";

import { useState } from "react";
import { encodeShare } from "../../lib/share";
import { AI_PROMPT } from "../../lib/prompt";
import styles from "./app.module.css";

export const BASE_PATH = process.env.NEXT_PUBLIC_BASE_PATH ?? "";

export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

export async function shareUrl(markdown: string): Promise<string> {
  return `${location.origin}${BASE_PATH}/play/#s=${await encodeShare(markdown)}`;
}

/** Text with paragraphs (blank-line separated) and `inline code`. */
export function Prose({ text, className }: { text: string; className?: string }) {
  return (
    <div className={className ?? styles.prose}>
      {text.split(/\n{2,}/).map((para, i) => (
        <p key={i}>
          {para.split(/(`[^`]+`)/).map((part, j) =>
            part.length > 2 && part.startsWith("`") && part.endsWith("`") ? (
              <code key={j} className={styles.inlineCode}>
                {part.slice(1, -1)}
              </code>
            ) : (
              part
            ),
          )}
        </p>
      ))}
    </div>
  );
}

/** Button that copies something, then shows a confirmation for 2s. Falls back to a prompt dialog. */
export function CopyButton({
  label,
  getText,
  className = "",
  doneLabel = "Copied ✓",
  plain = false,
}: {
  label: string;
  getText: () => string | Promise<string>;
  className?: string;
  doneLabel?: string;
  /** No button styling (used for text links). */
  plain?: boolean;
}) {
  const [done, setDone] = useState(false);
  async function onClick() {
    const text = await getText();
    if (await copyText(text)) {
      setDone(true);
      setTimeout(() => setDone(false), 2000);
    } else {
      window.prompt("Copy this:", text);
    }
  }
  return (
    <button className={`${plain ? "" : styles.btn} ${done ? styles.ok : ""} ${className}`} onClick={onClick}>
      {done ? doneLabel : label}
    </button>
  );
}

export function CopyPromptButton({ className = "" }: { className?: string }) {
  return (
    <CopyButton
      label="Copy the AI prompt"
      getText={() => AI_PROMPT}
      className={className}
      doneLabel="Copied! Now paste it into your AI ✓"
    />
  );
}

export function ShareButton({ markdown, className = "" }: { markdown: string; className?: string }) {
  return <CopyButton label="Share" getText={() => shareUrl(markdown)} className={className} doneLabel="Link copied ✓" />;
}

export function PromptDetails() {
  return (
    <details className={styles.promptDetails}>
      <summary>See the prompt</summary>
      <pre className={styles.promptText}>{AI_PROMPT}</pre>
    </details>
  );
}
