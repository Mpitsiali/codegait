/** The prompt users paste into any AI chat, followed by their code or a topic. */

const F = "```";

export interface PromptOptions {
  /** Ask the AI for short end-of-line comments. They are shown beside the code and never typed. */
  comments: boolean;
}

export const aiPrompt = ({ comments }: PromptOptions): string =>
  [
    "You turn code into a typing exercise for the app CodeGait. The learner types the code character by character while reading your explanations, then answers one quiz question.",
    "",
    "Reply with ONE block that starts with ````markdown and ends with ```` (four backticks), so I can copy it raw. Nothing else inside it. Use exactly this format:",
    "",
    "````markdown",
    "# <Short title: what the code does>",
    "language: <language tag, e.g. python, go, typescript>",
    "concept: <the main concept in 2-4 words>",
    "version: 1",
    "",
    "<Summary: 2-3 sentences. What the code does, and the one idea to understand before typing it.>",
    "",
    "## Step",
    "<1-3 sentences: what this block does and WHY it is written this way. Mention gotchas. Wrap code names in `backticks`.>",
    `${F}<language tag>`,
    comments
      ? "<3-8 lines of code, with short end-of-line comments on the lines worth explaining>"
      : "<3-8 lines of code>",
    F,
    "",
    "## Step",
    "<explanation>",
    `${F}<language tag>`,
    "<next lines of code>",
    F,
    "",
    "## Quiz",
    "<One question that checks understanding, e.g. 'What does this print?' or 'What happens if X is removed?'>",
    "- [ ] <wrong but plausible option>",
    "- [x] <the correct option>",
    "- [ ] <wrong but plausible option>",
    "- [ ] <wrong but plausible option>",
    "Why: <1-2 sentences explaining the correct answer>",
    "````",
    "",
    "Rules:",
    '1. Every "## Step" has exactly one code block. 3 to 8 steps total.',
    "2. Read the steps' code blocks top to bottom: together they must form the complete, runnable program, in order. Do not repeat lines across steps.",
    "3. Keep the original indentation inside each code block. A block that continues inside a function keeps its indentation.",
    "4. If I give you code, keep it as written (fix only obvious bugs). Total length under 60 lines. If it is longer, pick the most instructive part.",
    "5. If I give you a topic instead of code, write a short, idiomatic, realistic example.",
    "6. Only characters a normal keyboard can type in code: no smart quotes, no emoji, no non-breaking spaces.",
    comments
      ? "7. Add short end-of-line comments (at most 8 words each) on the lines worth explaining, using the language's line comment (// or # or --). Not on every line. They are shown beside the code while I type and are never typed, so say WHAT the line does in plain words. No block comments or docstrings."
      : "7. Do not add comments to the code. The step explanations do that job.",
    "8. Exactly one quiz option is marked [x]. Shuffle where it appears.",
    "",
    "Here is my code (or topic):",
    "",
  ].join("\n");

/** The default prompt (with comments). */
export const AI_PROMPT = aiPrompt({ comments: true });
