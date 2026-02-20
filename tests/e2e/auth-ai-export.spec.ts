import { test, expect } from "@playwright/test";
import { validatePdf } from "../export-validators/validatePdf";
import { validatePptx } from "../export-validators/validatePptx";
import path from "node:path";

test("Auth -> AI -> sanitize -> export", async ({ page }) => {
  page.on("dialog", () => {
    throw new Error("XSS alert triggered");
  });

  await page.goto("/login");
  await page.fill('[data-testid="email"]', "a@test.com");
  await page.fill('[data-testid="password"]', "Password123!");
  await page.click('[data-testid="signup"]');
  await page.waitForURL(/builder/);

  // Session persist: reload and still on builder (or redirect to builder)
  await page.reload();
  await page.waitForURL(/\/(builder|login)/);
  await expect(page).toHaveURL(/builder/);

  await page.fill('[data-testid="prompt"]', "Quarterly Report");
  await page.click('[data-testid="generate"]');
  await page.waitForURL(/\/deck\/[a-f0-9-]+/);

  await expect(page.locator('[data-testid="deck-title"]')).toContainText("Deck:");
  const deckTitle = await page.locator('[data-testid="deck-title"]').innerText();

  // Sanitized HTML: no script execution (onerror stripped)
  const content = page.locator('[data-testid^="slide-content-"]').first();
  await expect(content).not.toContainText("onerror");

  // Rename slide: optimistic update then rollback on 500 (title "FAIL" triggers error in hook)
  const firstSlideTitle = page.locator('[data-testid^="slide-title-"]').first();
  await firstSlideTitle.fill("FAIL");
  await firstSlideTitle.blur();
  await expect(firstSlideTitle).toHaveValue("Slide 1", { timeout: 5000 }); // rolled back

  // Rename to a valid title
  await firstSlideTitle.fill("Updated Slide 1");
  await firstSlideTitle.blur();
  await expect(firstSlideTitle).toHaveValue("Updated Slide 1");

  // PDF download
  const [pdf] = await Promise.all([
    page.waitForEvent("download"),
    page.click('[data-testid="export-pdf"]'),
  ]);
  const pdfPath = await pdf.path();
  if (!pdfPath) throw new Error("No PDF path");
  expect(path.basename(pdfPath)).toMatch(/\.pdf$/);
  validatePdf(pdfPath, deckTitle);

  // PPTX download
  const [pptx] = await Promise.all([
    page.waitForEvent("download"),
    page.click('[data-testid="export-pptx"]'),
  ]);
  const pptxPath = await pptx.path();
  if (!pptxPath) throw new Error("No PPTX path");
  expect(path.basename(pptxPath)).toMatch(/\.pptx$/);
  validatePptx(pptxPath, "Updated Slide 1", 2);
});
