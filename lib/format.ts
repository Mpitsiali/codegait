/**
 * The snippet text format: Markdown that a person or an AI can write.
 *
 *   # Title
 *   language: go
 *   concept: Goroutines
 *
 *   Summary paragraph.
 *
 *   ## Step
 *   What this block does and why.
 *   ```go
 *   code
 *   ```
 *
 *   ## Quiz
 *   Question?
 *   - [x] right answer
 *   - [ ] wrong answer
 *   Why: explanation.
 *
 * Plain code is also accepted and becomes a single step. Text only counts as the step format when it has
 * a "## Step" / "## Quiz" heading, or "## " headings plus a code fence, so code with "## comments"
 * (Python, shell) pastes fine.
 * Pure functions, no DOM: tested with `node --test lib/format.test.ts`.
 */

import type { Block, QuizData, Snippet } from "./snippets.ts";
import { languageName } from "./snippets.ts";

export const FORMAT_VERSION = 1;

export interface Issue {
  /** 1-based line in the pasted text, when known. */
  line?: number;
  message: string;
}

export type ParseResult =
  /** `plain`: pasted as plain code (no step format), so it has no title of its own. */
  | { ok: true; snippet: Snippet; warnings: Issue[]; plain: boolean }
  | { ok: false; errors: Issue[]; warnings: Issue[] };

const OPEN = /^ {0,3}(`{3,}|~{3,})[ \t]*([^\s`]*)[^`]*$/;
const CLOSE = /^ {0,3}(`{3,}|~{3,})[ \t]*$/;
const HEADING = /^(#{1,6})\s+(.*?)\s*#*\s*$/;
const META = /^(language|lang|concept|topic|version)\s*:\s*(.+)$/i;
const OPTION = /^[-*+]\s*\[( |x|X)\]\s*(.*)$/;
const WHY = /^why\s*:\s*(.*)$/i;

type Token =
  | { t: "h"; level: number; text: string; line: number }
  | { t: "code"; lang: string; code: string; line: number }
  | { t: "text"; text: string; line: number }
  | { t: "blank"; line: number };

const isFenceEnd = (line: string, open: string) => {
  const m = CLOSE.exec(line);
  return m !== null && m[1][0] === open[0] && m[1].length >= open.length;
};

/**
 * AIs are told to wrap their answer in ````markdown so chat UIs show it raw.
 * Strip that wrapper, and any chatter before or after it ("Here you go:").
 */
function unwrapOuter(text: string): string {
  const lines = text.split("\n");
  for (let a = 0; a < lines.length; a++) {
    const open = OPEN.exec(lines[a]);
    if (!open) continue;
    const lang = open[2].toLowerCase();
    const wrapper = lang === "markdown" || lang === "md" || (open[1].length >= 4 && lang === "");
    if (!wrapper) return text; // first fence is ordinary code, not a wrapper
    for (let b = lines.length - 1; b > a; b--) {
      if (isFenceEnd(lines[b], open[1])) return lines.slice(a + 1, b).join("\n");
    }
    return text;
  }
  return text;
}

function tokenize(lines: string[], errors: Issue[]): Token[] {
  const out: Token[] = [];
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const n = i + 1;
    const fence = OPEN.exec(line);
    if (fence) {
      const body: string[] = [];
      let j = i + 1;
      while (j < lines.length && !isFenceEnd(lines[j], fence[1])) body.push(lines[j++]);
      if (j >= lines.length) {
        errors.push({ line: n, message: `The code block opened on line ${n} is never closed. Add a closing ${fence[1]} line.` });
      }
      out.push({ t: "code", lang: fence[2].toLowerCase(), code: body.join("\n"), line: n });
      i = j;
      continue;
    }
    const h = HEADING.exec(line);
    if (h) out.push({ t: "h", level: h[1].length, text: h[2], line: n });
    else if (!line.trim()) out.push({ t: "blank", line: n });
    else out.push({ t: "text", text: line.trim(), line: n });
  }
  return out;
}

/** Curly quotes, non-breaking spaces and similar look-alikes become what a keyboard types. */
const LOOKALIKES: Record<string, string> = {
  "\u2018": "'",
  "\u2019": "'",
  "\u201c": '"',
  "\u201d": '"',
  "\u00a0": " ",
  "\u2009": " ",
  "\u202f": " ",
  "\u2013": "-",
  "\u2212": "-",
};

/**
 * Normalise look-alike characters, trim trailing spaces on each line (untypeable noise)
 * and blank lines at both ends. Keeps tabs.
 */
function cleanCode(code: string): string {
  const plain = code.replace(/[\u2018\u2019\u201c\u201d\u00a0\u2009\u202f\u2013\u2212]/g, (c) => LOOKALIKES[c]);
  const lines = plain.split("\n").map((l) => l.replace(/[ \t]+$/, ""));
  while (lines.length && !lines[0]) lines.shift();
  while (lines.length && !lines[lines.length - 1]) lines.pop();
  return lines.join("\n");
}

/** Lines -> paragraphs. Lines in one paragraph join with a space; paragraphs with a blank line. */
class Prose {
  private paras: string[][] = [[]];
  add(text: string) {
    this.paras[this.paras.length - 1].push(text);
  }
  breakPara() {
    if (this.paras[this.paras.length - 1].length) this.paras.push([]);
  }
  toString() {
    return this.paras
      .filter((p) => p.length)
      .map((p) => p.join(" "))
      .join("\n\n");
  }
}

interface DraftStep {
  line: number;
  explain: Prose;
  code: string | null;
  lang: string;
}

interface DraftQuiz {
  line: number;
  question: Prose;
  code: string | null;
  options: { text: string; correct: boolean }[];
  why: Prose;
  inWhy: boolean;
}

const HARD_TO_TYPE = /[^\x20-\x7e\t\n]/g;

function codeWarnings(code: string, label: string): Issue[] {
  const out: Issue[] = [];
  const odd = [...new Set(code.match(HARD_TO_TYPE) ?? [])];
  if (odd.length) {
    out.push({ message: `${label} has characters a keyboard can't type (${odd.join(" ")}). They'll be filled in for you.` });
  }
  if (code.split("\n").some((l) => l.length > 100)) {
    out.push({ message: `${label} has lines over 100 characters. Shorter lines are easier to type.` });
  }
  return out;
}

function plainCode(tokens: Token[], text: string, id: string): ParseResult {
  const codes = tokens.filter((t) => t.t === "code");
  const warnings: Issue[] = [];
  if (codes.length > 1) {
    return {
      ok: false,
      errors: [{ message: `Found ${codes.length} code blocks but no "## Step" headings. Put each code block under its own "## Step".` }],
      warnings,
    };
  }
  const title = tokens.find((t) => t.t === "h" && t.level === 1);
  const code = cleanCode(codes.length ? codes[0].code : text);
  if (!code) return { ok: false, errors: [{ message: "The code is empty." }], warnings };
  const lang = codes.length ? codes[0].lang : "";
  warnings.push(...codeWarnings(code, "The code"));
  const titled = title && title.t === "h" && codes.length > 0;
  return {
    ok: true,
    warnings,
    plain: !titled,
    snippet: {
      id,
      title: titled ? title.text : "Untitled snippet",
      language: lang ? languageName(lang) : "Plain text",
      concept: "",
      summary: "",
      blocks: [{ code, explain: "" }],
    },
  };
}

export function parseSnippet(input: string, id = "draft"): ParseResult {
  const text = unwrapOuter(input.replace(/^﻿/, "").replace(/\r\n?/g, "\n"));
  const errors: Issue[] = [];
  const warnings: Issue[] = [];
  if (!text.trim()) {
    return { ok: false, errors: [{ message: "Nothing here yet. Paste a snippet or plain code." }], warnings };
  }

  const tokens = tokenize(text.split("\n"), errors);
  if (errors.length) return { ok: false, errors, warnings };
  const h2 = tokens.filter((t) => t.t === "h" && t.level === 2);
  const stepFormat =
    h2.length > 0 &&
    (tokens.some((t) => t.t === "code") || h2.some((t) => t.t === "h" && /^(step|quiz)\b/i.test(t.text)));
  if (!stepFormat) return plainCode(tokens, text, id);

  let title = "";
  let language = "";
  let concept = "";
  const summary = new Prose();
  const steps: DraftStep[] = [];
  let quiz: DraftQuiz | null = null;
  let section: "head" | "step" | "quiz" = "head";

  for (const tok of tokens) {
    if (tok.t === "h" && tok.level <= 2) {
      if (tok.level === 1) {
        if (section === "head" && !title) title = tok.text;
        else warnings.push({ line: tok.line, message: `Extra "# " title on line ${tok.line} was ignored.` });
      } else if (/^quiz\b/i.test(tok.text)) {
        if (quiz) errors.push({ line: tok.line, message: "Only one \"## Quiz\" section is allowed." });
        section = "quiz";
        quiz = { line: tok.line, question: new Prose(), code: null, options: [], why: new Prose(), inWhy: false };
      } else {
        if (section === "quiz") {
          errors.push({ line: tok.line, message: `"## ${tok.text}" comes after the quiz. Steps must come before "## Quiz".` });
        }
        section = "step";
        steps.push({ line: tok.line, explain: new Prose(), code: null, lang: "" });
      }
      continue;
    }

    const step = steps[steps.length - 1];
    if (section === "head") {
      if (tok.t === "text") {
        const m = META.exec(tok.text);
        if (m) {
          const key = m[1].toLowerCase();
          if (key === "language" || key === "lang") language = m[2].trim();
          else if (key === "concept" || key === "topic") concept = m[2].trim();
        } else summary.add(tok.text);
      } else if (tok.t === "blank") summary.breakPara();
      else if (tok.t === "code") {
        warnings.push({ line: tok.line, message: `Code on line ${tok.line} is before the first "## Step" and was ignored.` });
      }
    } else if (section === "step") {
      if (tok.t === "code") {
        if (step.code !== null) {
          errors.push({
            line: tok.line,
            message: `Step ${steps.length} has more than one code block (line ${tok.line}). Split it into separate "## Step" sections.`,
          });
        } else {
          step.code = tok.code;
          step.lang = tok.lang;
        }
      } else if (tok.t === "blank") step.explain.breakPara();
      else step.explain.add(tok.text);
    } else if (quiz) {
      if (tok.t === "code") {
        if (quiz.options.length) quiz.why.add(tok.code);
        else quiz.code = cleanCode(tok.code);
        continue;
      }
      if (tok.t === "blank") {
        (quiz.inWhy ? quiz.why : quiz.question).breakPara();
        continue;
      }
      const opt = OPTION.exec(tok.text);
      const why = WHY.exec(tok.text);
      if (opt && !quiz.inWhy) quiz.options.push({ text: opt[2], correct: opt[1] !== " " });
      else if (why) {
        quiz.inWhy = true;
        if (why[1]) quiz.why.add(why[1]);
      } else if (quiz.inWhy || quiz.options.length) {
        quiz.inWhy = true;
        quiz.why.add(tok.text);
      } else quiz.question.add(tok.text);
    }
  }

  const blocks: Block[] = [];
  steps.forEach((s, i) => {
    const label = `Step ${i + 1}`;
    if (s.code === null) {
      errors.push({ line: s.line, message: `${label} (line ${s.line}) has no code block. Add one fenced with \`\`\`.` });
      return;
    }
    const code = cleanCode(s.code);
    if (!code) {
      errors.push({ line: s.line, message: `${label} (line ${s.line}) has an empty code block.` });
      return;
    }
    warnings.push(...codeWarnings(code, label));
    blocks.push({ code, explain: s.explain.toString() });
  });

  let quizData: QuizData | undefined;
  if (quiz) {
    const correct = quiz.options.filter((o) => o.correct).length;
    const question = quiz.question.toString();
    if (!question) errors.push({ line: quiz.line, message: "The quiz has no question." });
    if (quiz.options.length < 2) {
      errors.push({ line: quiz.line, message: "The quiz needs at least 2 options, written as \"- [ ] option\"." });
    } else if (correct !== 1) {
      errors.push({
        line: quiz.line,
        message: `The quiz needs exactly one correct option marked "- [x]". Found ${correct}.`,
      });
    }
    quizData = {
      question,
      ...(quiz.code ? { code: quiz.code } : {}),
      options: quiz.options.map((o) => o.text),
      answer: quiz.options.findIndex((o) => o.correct),
      why: quiz.why.toString(),
    };
  }

  if (errors.length) return { ok: false, errors, warnings };

  const total = blocks.reduce((n, b) => n + b.code.length, 0);
  if (total > 3000) warnings.push({ message: `This is long (${total} characters). Around 300 to 1,500 is a good session.` });

  const lang = language || steps.find((s) => s.lang)?.lang || "";
  return {
    ok: true,
    plain: false,
    warnings,
    snippet: {
      id,
      title: title || "Untitled snippet",
      language: lang ? languageName(lang) : "Plain text",
      concept,
      summary: summary.toString(),
      blocks,
      ...(quizData ? { quiz: quizData } : {}),
    },
  };
}

/** A fence longer than any backtick run inside the code. */
function fenceFor(code: string): string {
  const longest = Math.max(2, ...(code.match(/`+/g) ?? []).map((r) => r.length));
  return "`".repeat(Math.max(3, longest + 1));
}

const LANG_TAGS: Record<string, string> = {
  Python: "python",
  Go: "go",
  JavaScript: "javascript",
  TypeScript: "typescript",
  "Plain text": "text",
  "C++": "cpp",
  "C#": "csharp",
};

/** Snippet -> Markdown. `parseSnippet(toMarkdown(s))` gives back the same snippet. */
export function toMarkdown(s: Snippet): string {
  const tag = LANG_TAGS[s.language] ?? s.language.toLowerCase();
  const out: string[] = [`# ${s.title}`, `language: ${tag}`];
  if (s.concept) out.push(`concept: ${s.concept}`);
  out.push(`version: ${FORMAT_VERSION}`, "");
  if (s.summary) out.push(s.summary, "");
  for (const b of s.blocks) {
    const fence = fenceFor(b.code);
    out.push("## Step");
    if (b.explain) out.push(b.explain);
    out.push(fence + tag, b.code, fence, "");
  }
  if (s.quiz) {
    out.push("## Quiz", s.quiz.question);
    if (s.quiz.code) {
      const fence = fenceFor(s.quiz.code);
      out.push(fence + tag, s.quiz.code, fence);
    }
    s.quiz.options.forEach((o, i) => out.push(`- [${i === s.quiz!.answer ? "x" : " "}] ${o}`));
    if (s.quiz.why) out.push(`Why: ${s.quiz.why}`);
    out.push("");
  }
  return out.join("\n");
}
