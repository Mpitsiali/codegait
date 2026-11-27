/**
 * Screenshots of every screen, for design review. Not assertions.
 *   npm run e2e:screens  ->  e2e/screens/*.png
 */
import { expect, test, type Page } from "@playwright/test";
import { GO_ERRORS, playAllSteps, startRun, typeCode } from "./helpers.ts";

test.skip(!process.env.SCREENS, "only with npm run e2e:screens");

const shot = (page: Page, name: string) => page.screenshot({ path: `e2e/screens/${name}.png`, fullPage: true });

for (const [label, viewport] of [
  ["desktop", { width: 1280, height: 900 }],
  ["phone", { width: 390, height: 844 }],
] as const) {
  test(`screens ${label}`, async ({ page }) => {
    await page.setViewportSize(viewport);

    await page.goto("/");
    await expect(page.getByRole("heading", { name: /Type the code/ })).toBeVisible();
    await shot(page, `${label}-1-home`);

    await page.goto("/learn/");
    await expect(page.getByRole("heading", { name: "Learn" })).toBeVisible();
    await shot(page, `${label}-1b-learn`);
    for (const lang of ["python", "go"]) {
      await page.goto(`/learn/${lang}/`);
      await expect(page.getByText(/of \d+ practiced/)).toBeVisible();
      await shot(page, `${label}-1c-learn-${lang}`);
    }

    await page.goto("/new/");
    await shot(page, `${label}-2-add-empty`);
    await page.getByRole("button", { name: "Load an example" }).click();
    await shot(page, `${label}-3-add-filled`);
    await page.getByLabel(/Paste the AI/).fill("def add(a, b):\n    ## plain comment\n    return a + b\n");
    await shot(page, `${label}-3b-add-plain`);

    await page.goto(`/play/?id=${GO_ERRORS.id}`);
    await expect(page.getByRole("button", { name: /Start/ })).toBeVisible();
    await shot(page, `${label}-4-play-start`);

    await startRun(page, /Step 1 of 3: type the code/);
    const first = GO_ERRORS.blocks[0].code;
    await typeCode(page, first.slice(0, 20));
    await page.keyboard.type("Q"); // one blocked wrong key, to show the red state
    await page.waitForTimeout(300);
    await shot(page, `${label}-5-play-typing`);
    await page.keyboard.press("Escape");
    await shot(page, `${label}-5b-play-paused`);
    await page.keyboard.press("Escape");
    await typeCode(page, first.slice(20));
    await expect(page.getByRole("heading", { name: "Step 1 done" })).toBeVisible();
    await page.waitForTimeout(400);
    await shot(page, `${label}-6-play-break`);

    await page.goto(`/play/?id=${GO_ERRORS.id}`);
    await playAllSteps(page, GO_ERRORS);
    await page.waitForTimeout(1500); // let the score count up
    await shot(page, `${label}-7-results`);

    await page.goto("/stats/");
    await expect(page.getByRole("heading", { name: "Stats" })).toBeVisible();
    await shot(page, `${label}-8-stats`);

    await page.goto("/");
    await expect(page.getByRole("heading", { name: /Type the code/ })).toBeVisible();
    await shot(page, `${label}-9-home-after`);
  });
}
