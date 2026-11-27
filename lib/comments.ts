/**
 * Code comments as notes. Line comments are pulled out of the code so they are never
 * typed, and shown beside their line instead.
 *
 *   x := 1 // start at one      ->  typed: "x := 1"            note: "start at one"
 *   // the loop                 ->  (line removed)             note goes on the next code line
 *
 * Only line comments (// # --). Block comments and docstrings stay in the code and are typed.
 */

import type { Snippet } from "./snippets.ts";

const LINE_COMMENT: Record<string, string> = {
  Go: "//",
  JavaScript: "//",
  TypeScript: "//",
  Rust: "//",
  Java: "//",
  Kotlin: "//",
  C: "//",
  "C++": "//",
  "C#": "//",
  PHP: "//",
  Swift: "//",
  Scala: "//",
  Dart: "//",
  Python: "#",
  Ruby: "#",
  Shell: "#",
  Bash: "#",
  R: "#",
  SQL: "--",
};

/** The line comment token for a language display name ("Go" -> "//"), or null if unknown. */
export const commentToken = (language: string): string | null =>
  LINE_COMMENT[language] ?? null;

/** Where a line comment starts, ignoring the token inside string literals. -1 if there is none. */
export function commentStart(line: string, token: string): number {
  let quote: string | null = null;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (quote) {
      if (ch === "\\" && quote !== "`") i++;
      else if (ch === quote) quote = null;
      continue;
    }
    if (ch === '"' || ch === "'" || ch === "`") {
      quote = ch;
      continue;
    }
    if (!line.startsWith(token, i)) continue;
    // "#" only starts a comment at the start of a word (shell: ${#arr[@]} is not a comment).
    if (token === "#" && i > 0 && !/\s/.test(line[i - 1])) continue;
    return i;
  }
  return -1;
}

const TOKEN_RUN: Record<string, RegExp> = {
  "//": /^\/+/,
  "#": /^#+/,
  "--": /^-+/,
};

/** One block of code -> the code to type (comments removed) and one note per remaining line ("" = none). */
export function extractNotes(
  code: string,
  token: string,
): { code: string; notes: string[] } {
  const lines: string[] = [];
  const notes: string[] = [];
  let pending: string[] = []; // full-line comments waiting for the next line of code
  // Consecutive comment lines are usually one sentence: join with a space. A comment above
  // a line and one at its end are separate thoughts: join with " · ".
  const join = (above: string[], ...rest: string[]) =>
    [above.join(" "), ...rest].filter(Boolean).join(" · ");

  for (const raw of code.split("\n")) {
    const at = commentStart(raw, token);
    if (at === -1) {
      lines.push(raw);
      if (raw.trim() === "") notes.push("");
      else {
        notes.push(join(pending));
        pending = [];
      }
      continue;
    }
    const text = raw.slice(at).replace(TOKEN_RUN[token], "").trim();
    const before = raw.slice(0, at).replace(/\s+$/, "");
    if (before.trim() === "") {
      if (text) pending.push(text); // full-line comment: the line disappears
      continue;
    }
    lines.push(before);
    notes.push(join(pending, text));
    pending = [];
  }

  // Comments after the last line of code belong to that line.
  if (pending.length) {
    for (let i = lines.length - 1; i >= 0; i--) {
      if (lines[i].trim() !== "") {
        notes[i] = join([], notes[i], pending.join(" "));
        break;
      }
    }
  }
  // Removing comment lines can leave blank lines at the ends.
  while (lines.length && lines[0].trim() === "") {
    lines.shift();
    notes.shift();
  }
  while (lines.length && lines[lines.length - 1].trim() === "") {
    lines.pop();
    notes.pop();
  }

  return { code: lines.join("\n"), notes };
}

export interface Annotated {
  /** The snippet with comments removed from every block: this is what gets typed. */
  snippet: Snippet;
  /** notes[block][line] for each line of the typed code; "" when a line has none. */
  notes: string[][];
  count: number;
}

const noNotes = (code: string) => code.split("\n").map(() => "");

/** Pull line comments out of every block. Unknown languages and comment-only blocks are left as they are. */
export function withNotes(s: Snippet): Annotated {
  const token = commentToken(s.language);
  if (!token)
    return {
      snippet: s,
      notes: s.blocks.map((b) => noNotes(b.code)),
      count: 0,
    };

  const notes: string[][] = [];
  const blocks = s.blocks.map((b) => {
    const r = extractNotes(b.code, token);
    if (!r.code.trim()) {
      // Nothing left to type: keep the block as written.
      notes.push(noNotes(b.code));
      return b;
    }
    notes.push(r.notes);
    return { ...b, code: r.code };
  });
  const count = notes.reduce((n, ns) => n + ns.filter(Boolean).length, 0);
  return { snippet: { ...s, blocks }, notes, count };
}
