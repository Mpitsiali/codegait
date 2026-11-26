export interface Block {
  /** Code for this block (no trailing newline). Blocks are joined with "\n". */
  code: string;
  /** What this block does and why, shown while the user types it. May be empty. */
  explain: string;
}

export interface QuizData {
  question: string;
  /** Optional code shown under the question. */
  code?: string;
  options: string[];
  /** Index into `options`. */
  answer: number;
  why: string;
}

export interface Snippet {
  id: string;
  title: string;
  language: string;
  concept: string;
  /** Read-first summary shown before typing. Paragraphs separated by blank lines. */
  summary: string;
  blocks: Block[];
  quiz?: QuizData;
}

export const snippetTarget = (s: Snippet): string =>
  s.blocks.map((b) => b.code).join("\n");

/** Which block contains the cursor. A block's trailing newline belongs to it. */
export function blockIndexAt(s: Snippet, cursor: number): number {
  let start = 0;
  for (let i = 0; i < s.blocks.length; i++) {
    const end = start + s.blocks[i].code.length; // index of the "\n" after block i
    if (cursor <= end) return i;
    start = end + 1;
  }
  return s.blocks.length - 1;
}

const LANGUAGE_NAMES: Record<string, string> = {
  py: "Python",
  python: "Python",
  go: "Go",
  golang: "Go",
  js: "JavaScript",
  javascript: "JavaScript",
  jsx: "JavaScript",
  ts: "TypeScript",
  typescript: "TypeScript",
  tsx: "TypeScript",
  rs: "Rust",
  rust: "Rust",
  rb: "Ruby",
  ruby: "Ruby",
  java: "Java",
  kt: "Kotlin",
  kotlin: "Kotlin",
  c: "C",
  cpp: "C++",
  "c++": "C++",
  cs: "C#",
  csharp: "C#",
  php: "PHP",
  swift: "Swift",
  sql: "SQL",
  sh: "Shell",
  bash: "Bash",
  shell: "Shell",
  html: "HTML",
  css: "CSS",
  text: "Plain text",
};

/** "py" -> "Python", "golang" -> "Go". Unknown names are returned as written. */
export function languageName(lang: string): string {
  return LANGUAGE_NAMES[lang.trim().toLowerCase()] ?? lang.trim();
}
