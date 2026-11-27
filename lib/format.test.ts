import { test } from "node:test";
import assert from "node:assert/strict";
import { parseSnippet, toMarkdown } from "./format.ts";
import { examples } from "./examples.ts";
import { decodeShare, encodeShare } from "./share.ts";

const FULL = [
  "# Sum squares",
  "language: go",
  "concept: Loops",
  "version: 1",
  "",
  "Adds up squares.",
  "Second line of the same paragraph.",
  "",
  "## Step 1: setup",
  "Declare the `total`.",
  "```go",
  "func main() {",
  "\ttotal := 0",
  "```",
  "",
  "## Step",
  "Loop and print.",
  "",
  "Second paragraph.",
  "```go",
  "\tfor i := 1; i <= 3; i++ {   ",
  "\t\ttotal += i * i",
  "\t}",
  "\tfmt.Println(total)",
  "}",
  "```",
  "",
  "## Quiz",
  "What prints?",
  "- [ ] 6",
  "- [x] 14",
  "Why: 1 + 4 + 9.",
].join("\n");

test("parses a full snippet", () => {
  const r = parseSnippet(FULL, "x");
  assert.ok(r.ok, JSON.stringify(!r.ok && r.errors));
  const s = r.snippet;
  assert.equal(s.title, "Sum squares");
  assert.equal(s.language, "Go");
  assert.equal(s.concept, "Loops");
  assert.equal(s.summary, "Adds up squares. Second line of the same paragraph.");
  assert.equal(s.blocks.length, 2);
  assert.equal(s.blocks[0].code, "func main() {\n\ttotal := 0");
  assert.equal(s.blocks[0].explain, "Declare the `total`.");
  assert.equal(s.blocks[1].explain, "Loop and print.\n\nSecond paragraph.");
  // trailing spaces are trimmed, tabs kept
  assert.equal(s.blocks[1].code.split("\n")[0], "\tfor i := 1; i <= 3; i++ {");
  assert.deepEqual(s.quiz?.options, ["6", "14"]);
  assert.equal(s.quiz?.answer, 1);
  assert.equal(s.quiz?.why, "1 + 4 + 9.");
});

test("unwraps a ````markdown wrapper, ignores chatter around it, handles CRLF", () => {
  const wrapped = ("Here you go:\n\n````markdown\n" + FULL + "\n````\n\nWant another?").replace(/\n/g, "\r\n");
  const r = parseSnippet(wrapped);
  assert.ok(r.ok);
  assert.equal(r.snippet.title, "Sum squares");
  assert.equal(r.snippet.blocks.length, 2);
});

test("plain code becomes one step", () => {
  const r = parseSnippet("x = 1\n# a python comment\nprint(x)\n");
  assert.ok(r.ok);
  assert.equal(r.snippet.blocks.length, 1);
  assert.equal(r.snippet.blocks[0].code, "x = 1\n# a python comment\nprint(x)");
  assert.equal(r.snippet.language, "Plain text");
});

test("a single fenced block takes its language", () => {
  const r = parseSnippet("```py\nprint(1)\n```");
  assert.ok(r.ok);
  assert.equal(r.snippet.language, "Python");
  assert.equal(r.snippet.blocks[0].code, "print(1)");
});

test("reports clear errors", () => {
  const cases: [string, RegExp][] = [
    ["", /Nothing here/],
    ["## Step\nNo code here.", /Step 1 .*no code block/],
    ["## Step\n```\na\n```\n```\nb\n```", /more than one code block/],
    ["## Step\n```\nnever closed", /never closed/],
    ["## Step\n```\na\n```\n## Quiz\nQ?\n- [ ] a\n- [ ] b", /exactly one correct option/],
    ["## Step\n```\na\n```\n## Quiz\nQ?\n- [x] a", /at least 2 options/],
    ["```\na\n```\n```\nb\n```", /no "## Step" headings/],
  ];
  for (const [input, re] of cases) {
    const r = parseSnippet(input);
    assert.equal(r.ok, false, input);
    if (!r.ok) assert.match(r.errors.map((e) => e.message).join("\n"), re, input);
  }
});

test("warns about characters that are hard to type", () => {
  const r = parseSnippet("## Step\n```\nprint(\"café\")\n```");
  assert.ok(r.ok);
  assert.match(r.warnings[0].message, /é/);
});

test("turns curly quotes into straight ones without a warning", () => {
  const r = parseSnippet("## Step\n```\nprint(“hi”)\n```");
  assert.ok(r.ok);
  if (r.ok) assert.equal(r.snippet.blocks[0].code, 'print("hi")');
  assert.equal(r.warnings.length, 0);
});

test("toMarkdown round-trips the built-in examples", () => {
  for (const ex of examples) {
    const r = parseSnippet(toMarkdown(ex), ex.id);
    assert.ok(r.ok, ex.id);
    assert.deepEqual(r.snippet, ex);
  }
});

test("toMarkdown uses a longer fence when code contains backticks", () => {
  const ex = { ...examples[0], blocks: [{ code: "s = '```'", explain: "" }] };
  const r = parseSnippet(toMarkdown(ex), ex.id);
  assert.ok(r.ok);
  assert.equal(r.snippet.blocks[0].code, "s = '```'");
});

test("share links round-trip", async () => {
  const md = toMarkdown(examples[1]);
  const data = await encodeShare(md);
  assert.match(data, /^1\.[A-Za-z0-9_-]+$/);
  assert.equal(await decodeShare(data), md);
  await assert.rejects(decodeShare("2.abc"));
});
