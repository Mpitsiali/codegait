# CodeGait

**Type the code. Get the idea.**

Paste any snippet (or an AI-explained version of it), type it step by step while each step explains what it does, then check yourself with a quick quiz. Desktop only (needs a physical US keyboard layout).

Static site: no backend. Snippets and stats live in the browser's `localStorage`; share links carry the snippet in the URL hash.

## Run locally

Needs Node 22.18+ (`nvm use 22`).

```bash
npm install
npm run dev      # http://localhost:3000
npm test         # unit tests: parser, engine, play state machine, progress
npm run e2e      # real-browser flows (Playwright, reuses the dev server)
npm run e2e:screens   # screenshots of every screen into e2e/screens/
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
- Plain code becomes a single step with no explanations; the Add code page then asks for a title. Text only counts as the step format when it has a `## Step` / `## Quiz` heading, or `## ` headings plus a code fence, so Python or shell code with `## comments` pastes fine.
- Curly quotes, non-breaking spaces and dashes become plain ASCII. Anything else a keyboard can't type (é, emoji) is filled in for you and shown dimmed, like indentation.
- A reply wrapped in ````` ````markdown ````` (with chatter around it) is unwrapped automatically.

## How a run works

- **Modes:** Step by step (one step at a time, its explanation above the code, press Enter between steps), Timed (30/60/120 s, the code starts over if you finish) and All at once. A one-step snippet always plays in one go.
- **Wrong keys are blocked.** The caret turns red and shakes; the key doesn't go in. It counts against accuracy and resets the combo.
- **Esc** pauses (Resume, Restart, Quit). The timer stops while paused.
- **Score:** 10 points per key × combo multiplier (×2 at 15 in a row, ×3 at 40, ×4 at 80), plus up to +20% for accuracy above 90%.
- **Stars:** ★ finish, ★★ 30 wpm and 92%, ★★★ 50 wpm and 97%.
- **Progress:** per-snippet bests, run history, day streak, 12 achievements, per-key miss rate and speed. All in `localStorage`.

## Layout

| File | Role |
| --- | --- |
| `lib/engine.ts` | Typing logic for one target: blocked wrong keys, auto-filled indentation and untypeable characters. Pure. |
| `lib/play.ts` | The practice session as one pure state machine: start, countdown, playing, paused, break, results. |
| `lib/coach.ts` | The one-line instruction shown above the code. |
| `lib/session.ts` | Merges the steps / timed loops of a run into one set of numbers. |
| `lib/game.ts` | Score, combo, stars, day streak, achievements, mode names. Tune constants here. |
| `lib/format.ts` | Markdown ↔ snippet parser, with line-numbered errors and warnings. |
| `lib/storage.ts` | The only code that touches `localStorage`. Every read is validated; corrupt data falls back to defaults. |
| `lib/catalog.ts` | Learn pages: languages, topics and the order of built-in snippets. Add a language or topic here. |
| `lib/library.ts` | Saved snippets, next-snippet order, editor draft. |
| `lib/progress.ts` | Run history, bests, achievements, practice days, per-key totals. |
| `lib/settings.ts` | Mode, timed length, keyboard guide, sound. |
| `lib/share.ts` | Share links: deflate + base64url in the URL hash. |
| `lib/keyboard.ts` | US QWERTY layout, finger map, key names. |
| `lib/prompt.ts`, `lib/examples.ts` | The AI prompt; built-in Python and Go snippets (6 each). |
| `app/components/play/PlaySession.tsx` | The practice screen: start card, stats row, instruction line, code pane, keyboard guide, results. |
| `app/components/ui.tsx` | Shared primitives: Button, Kbd, Stars, icons, Notice, Details, Toggle. |
| `app/components/Landing.tsx`, `LandingDemo.tsx` | Landing page; the hero demo drives the real engine and code pane. |

| Route | Page |
| --- | --- |
| `/` | Landing: live typing demo, how it works, languages, bring your own code. "Continue" strip for returning visitors. |
| `/learn/` | Language cards and your own saved snippets. |
| `/learn/python/`, `/learn/go/` | One language's snippets, grouped by topic, with your progress. |
| `/new/` | Add code (`?id=` edit, `?from=` copy a built-in). |
| `/play/` | Practice (`?id=…`, or `#s=…` for a shared link). |
| `/stats/` | Stats. |

## Design

Minimal dark, one accent. All colors, sizes and timings are tokens in `app/globals.css`; components use one CSS module each and no raw colors.

| Token | Value | Use |
| --- | --- | --- |
| `--bg` / `--panel` / `--raised` | `#0f1115` / `#161a21` / `#1d222b` | Page, cards, controls |
| `--text` / `--muted` / `--dim` | `#e6e9ef` / `#8a92a5` / `#666e80` | Text 14:1, secondary + untyped code 5.6:1, decoration only |
| `--accent` | `#7aa2ff` | Primary buttons, next key, caret, progress |
| `--good` / `--bad` / `--warn` | green / red / amber | Right, wrong, stars and streak |

Type: Geist for text, Geist Mono for code; 6 sizes (`--fs-xs` … `--fs-2xl`). Motion (combo pop, wrong-key nudge, star pop, confetti on a new best) is off under reduced motion.

## Later (full-stack)

Keep `lib/engine.ts`, `lib/format.ts` and the UI. Add accounts and a database (e.g. Supabase), Stripe, and AI features (Claude API). Drop `output: "export"` and host on Vercel. Import users' `localStorage` snippets on first login.
