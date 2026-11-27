import { expect, type Page } from "@playwright/test";
import { withNotes } from "../lib/comments.ts";
import { examples } from "../lib/examples.ts";

export const PY = examples.find((e) => e.id === "ex-python-list-comprehension")!;
/** Code comments are never typed, so tests type the snippet with comments removed. */
export const GO_ERRORS = withNotes(examples.find((e) => e.id === "ex-go-errors")!).snippet;

/** Type code the way a person would: the app fills leading indentation, so skip it after each Enter. */
export async function typeCode(page: Page, code: string) {
  const lines = code.split("\n");
  for (let i = 0; i < lines.length; i++) {
    await page.keyboard.type(lines[i].replace(/^[ \t]+/, ""));
    if (i < lines.length - 1) await page.keyboard.press("Enter");
  }
}

/** On the practice page: press Enter to start and wait out the 3-2-1 countdown. */
export async function startRun(page: Page, firstPrompt: RegExp) {
  // The practice view loads after the page; wait for it like a person would.
  await expect(page.getByRole("button", { name: /Start/ })).toBeVisible();
  await page.keyboard.press("Enter");
  await expect(page.getByText(firstPrompt)).toBeVisible();
}

/** Play every step of a snippet in step-by-step mode, through to the results screen. */
export async function playAllSteps(page: Page, snippet: typeof PY) {
  const n = snippet.blocks.length;
  await startRun(page, new RegExp(`Step 1 of ${n}: type the code`));
  for (let i = 0; i < n; i++) {
    await typeCode(page, snippet.blocks[i].code);
    if (i < n - 1) {
      await expect(page.getByRole("heading", { name: `Step ${i + 1} done` })).toBeVisible();
      await page.keyboard.press("Enter");
      await expect(page.getByText(new RegExp(`Step ${i + 2} of ${n}: type the code`))).toBeVisible();
    }
  }
  await expect(page.getByRole("heading", { name: "All steps done!" })).toBeVisible();
}
