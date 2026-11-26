import { expect, test } from "@playwright/test";
import { toMarkdown } from "../lib/format.ts";
import { GO_ERRORS, PY, playAllSteps, startRun, typeCode } from "./helpers.ts";

test("home: clicking an example opens its practice page", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("link", { name: new RegExp(GO_ERRORS.title) }).click();
  await expect(page.getByRole("heading", { name: GO_ERRORS.title })).toBeVisible();
  await expect(page.getByText("No snippet selected")).toHaveCount(0);
  await expect(page.getByRole("button", { name: /Start/ })).toBeVisible();
});

test("step by step: every step, a break between steps, results, stats", async ({ page }) => {
  await page.goto(`/play/?id=${GO_ERRORS.id}`);
  await playAllSteps(page, GO_ERRORS);

  await expect(page.getByText("First clear!")).toBeVisible();
  await expect(page.getByText(/\+\d+ XP/)).toBeVisible();
  await expect(page.getByText("Hello, world")).toBeVisible(); // first-run achievement
  await expect(page.getByText("Check your understanding")).toBeVisible();

  // Quiz: pick the right answer
  await page.getByRole("button", { name: GO_ERRORS.quiz!.options[GO_ERRORS.quiz!.answer] }).click();
  await expect(page.getByText("Correct.")).toBeVisible();

  // Header badge updated without a reload
  await expect(page.getByRole("link", { name: /^Lv [2-9]/ })).toBeVisible();

  // Stats page shows the run
  await page.getByRole("link", { name: "Stats", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Stats" })).toBeVisible();
  await expect(page.getByText("No runs yet")).toHaveCount(0);

  // Library card now shows a best score
  await page.getByRole("link", { name: "Library", exact: true }).click();
  await expect(page.getByRole("link", { name: new RegExp(`${GO_ERRORS.title}.*Practice again`) })).toBeVisible();
});

test("mistakes: red hint mid-line, stuck at the end, Backspace fixes it", async ({ page }) => {
  await page.goto(`/play/?id=${PY.id}`);
  await startRun(page, /Step 1 of 3: type the code/);
  const code = PY.blocks[0].code; // "def adult_names(people):"

  await page.keyboard.type("dex");
  await expect(page.getByText(/Red = mistake/)).toBeVisible();
  await page.keyboard.press("Backspace");
  await page.keyboard.type(code.slice(2, -1) + "X"); // wrong final character
  await expect(page.getByText(/Fix the red characters/)).toBeVisible();
  await page.keyboard.press("Backspace");
  await page.keyboard.type(code.slice(-1));
  await expect(page.getByText("✓ Step 1 done")).toBeVisible();
});

test("results: Enter right after finishing does not skip the results", async ({ page }) => {
  await page.goto(`/play/?id=${PY.id}`);
  await playAllSteps(page, PY);
  await page.keyboard.press("Enter");
  await expect(page.getByRole("heading", { name: "All steps done!" })).toBeVisible();
  await page.keyboard.press("Escape"); // Esc plays again
  await expect(page.getByText(/Get ready/)).toBeVisible();
});

test("all at once mode", async ({ page }) => {
  await page.goto(`/play/?id=${PY.id}`);
  await page.getByRole("button", { name: "Change mode" }).click();
  await page.getByRole("radio", { name: /All at once/ }).click();
  await page.getByRole("button", { name: /^▶ Start/ }).click();
  await expect(page.getByText(/Type the code exactly as shown/)).toBeVisible();
  await typeCode(page, PY.blocks.map((b) => b.code).join("\n"));
  await expect(page.getByRole("heading", { name: "Done!" })).toBeVisible();
});

test("timed mode ends when the clock runs out", async ({ page }) => {
  await page.clock.install();
  await page.goto(`/play/?id=${GO_ERRORS.id}`);
  await page.getByRole("button", { name: "Change mode" }).click();
  await page.getByRole("radio", { name: /Timed/ }).click();
  await page.getByRole("button", { name: "30 seconds" }).click();
  await page.getByRole("button", { name: /^▶ Start/ }).click();
  await page.clock.runFor(2_000); // countdown
  await expect(page.getByText(/timer starts on your first key/)).toBeVisible();
  await page.keyboard.type("var Err");
  await page.clock.runFor(31_000);
  await expect(page.getByRole("heading", { name: "Time's up!" })).toBeVisible();
});

test("keyboard guide names the finger, including Shift", async ({ page }) => {
  await page.goto(`/play/?id=${PY.id}`);
  await startRun(page, /Step 1 of 3: type the code/);
  await expect(page.getByText("Left middle · D")).toBeVisible(); // "d" of def
  await page.keyboard.type("def adult_names");
  await expect(page.getByText(/Shift\s+\+\s+Right ring · 9/)).toBeVisible(); // "("
});

test("add code: paste plain code, save, practice, edit", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("link", { name: "+ Add code", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Add your own code" })).toBeVisible();

  const box = page.getByLabel("Code or AI reply");
  await box.fill("## Step\nno code here");
  await expect(page.getByText("1 problem to fix")).toBeVisible();
  await expect(page.getByRole("button", { name: /Save & start typing/ })).toBeDisabled();

  await box.fill("x = 1\nprint(x)");
  await expect(page.getByText("✓ Ready: 1 step")).toBeVisible();
  await page.getByRole("button", { name: /Save & start typing/ }).click();
  await expect(page.getByRole("heading", { name: "Untitled snippet" })).toBeVisible();

  await page.getByRole("link", { name: "← Library" }).click();
  await expect(page.getByRole("heading", { name: "Your code" })).toBeVisible();
  await page.getByRole("link", { name: "Edit", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Edit your code" })).toBeVisible();
  await expect(page.getByLabel("Code or AI reply")).toHaveValue("x = 1\nprint(x)");
});

test("add code: an AI reply with chatter around it is accepted", async ({ page }) => {
  await page.goto("/new/");
  const reply = "Here you go:\n\n````markdown\n" + toMarkdown(GO_ERRORS) + "````\n\nWant another one?";
  await page.getByLabel("Code or AI reply").fill(reply);
  await expect(page.getByText("✓ Ready: 3 steps + quiz")).toBeVisible();
});

test("delete a saved snippet", async ({ page }) => {
  await page.goto("/new/");
  await page.getByLabel("Code or AI reply").fill("print(1)");
  await page.getByRole("button", { name: /Save & start typing/ }).click();
  await page.getByRole("link", { name: "← Library" }).click();
  page.once("dialog", (d) => d.accept());
  await page.getByRole("button", { name: "Delete" }).click();
  await expect(page.getByRole("heading", { name: "Your code" })).toHaveCount(0);
});

test("share link opens the snippet in a fresh browser", async ({ page, context, browser }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.goto(`/play/?id=${GO_ERRORS.id}`);
  await page.getByRole("button", { name: "Share" }).click();
  await expect(page.getByRole("button", { name: "Link copied ✓" })).toBeVisible();
  const url = await page.evaluate(() => navigator.clipboard.readText());
  expect(url).toContain("/play/#s=1.");

  const other = await browser.newContext();
  const p2 = await other.newPage();
  await p2.goto(url);
  await expect(p2.getByRole("heading", { name: GO_ERRORS.title })).toBeVisible();
  await expect(p2.getByText(/Someone shared this snippet/)).toBeVisible();
  await p2.getByRole("button", { name: "Save to my library" }).click();
  await expect(p2.getByText(/Someone shared this snippet/)).toHaveCount(0);
  await other.close();
});
