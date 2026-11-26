# code_typer

Learn code by typing it. Paste code (or an AI-generated exercise), type it line by line with an explanation per step, then answer a quiz.

Static site: no backend. Snippets and stats live in the browser's `localStorage`; share links carry the snippet in the URL hash.

## Run locally

Needs Node 22.18+ (`nvm use 22`).

```bash
npm install
npm run dev      # http://localhost:3000
npm test         # parser, share links, typing engine
npm run build    # static site in out/
```

## Deploy to GitHub Pages

1. Push this folder to a GitHub repo, on branch `main`.
2. In the repo: **Settings → Pages → Source: GitHub Actions**.
3. Push again (or run the workflow by hand). `.github/workflows/deploy.yml` tests, builds and deploys.

The site appears at `https://<user>.github.io/<repo>/`. The workflow sets the base path from the repo name automatically.

## Snippet format

Markdown, so both people and AIs can write it. The **Copy AI prompt** button gives users a prompt that makes any AI output this format.

````markdown
# Title
language: go
concept: Goroutines
version: 1

Summary paragraph.

## Step
What this block does and why. `inline code` works.
```go
func main() {
```

## Quiz
What does it print?
- [x] right answer
- [ ] wrong answer
Why: explanation.
````

- Each `## Step` has exactly one code block. Steps joined top to bottom form the full program.
- `## Quiz` is optional. Exactly one `- [x]`.
- Plain code with no `## ` headings becomes a single step with no explanations.
- A reply wrapped in ````` ````markdown ````` (with chatter around it) is unwrapped automatically.

## Layout

| File | Role |
| --- | --- |
| `lib/engine.ts` | Typing logic. Pure, no React. |
| `lib/format.ts` | Markdown ↔ snippet parser, with line-numbered errors and warnings. |
| `lib/prompt.ts` | The AI prompt. |
| `lib/library.ts` | `localStorage`: saved snippets, run stats, editor draft. |
| `lib/share.ts` | Share links: deflate + base64url in the URL hash. |
| `lib/examples.ts` | Built-in Python and Go examples. |
| `app/page.tsx` | Library (`/`). |
| `app/new/page.tsx` | Paste/edit with live preview (`/new/`, `?id=` edit, `?from=` copy an example). |
| `app/play/page.tsx` | Practice (`/play/?id=…` or `/play/#s=…` shared). |
| `lib/game.ts` | Score, combo multiplier, stars, XP/levels, day streak, achievements. Tune constants here. |
| `lib/session.ts` | Merges rounds/sprint loops into one run's numbers. |
| `lib/keyboard.ts` | US QWERTY layout and finger map. |
| `lib/progress.ts` | `localStorage`: run history, bests, XP, achievements, per-key totals. |
| `app/components/play/PlaySession.tsx` | Modes (Rounds, Sprint, Full), countdown, round breaks, results. |
| `app/components/play/Keyboard.tsx`, `Hands.tsx` | On-screen keyboard and finger guide. |
| `app/stats/page.tsx` | Stats (`/stats/`): level, WPM history, weak keys, achievements. |

## Later (full-stack)

Keep `lib/engine.ts`, `lib/format.ts` and the UI. Add accounts and a database (e.g. Supabase), Stripe, and AI features (Claude API). Drop `output: "export"` and host on Vercel. Import users' `localStorage` snippets on first login.
