import { test, expect } from "@playwright/test";

const baseURL = process.env.PLAYWRIGHT_TEST_BASE_URL || "http://127.0.0.1:5173";
const password = "Password123!";

// Realtime Update Verification: two contexts same user; one edits slide title (DB update), other reflects via
// Supabase Realtime (postgres_changes or broadcast fallback) within 2s; UI consistent with TanStack Query cache; no duplicate events.
// Deck generation is mocked; supabase functions serve not required.

const mockDeckResponse = {
  title: "Realtime Deck",
  slides: [
    { title: "Slide 1", content: "<p>Hello World</p>" },
    { title: "Slide 2", content: "<p>Summary</p>" },
  ],
};

test("Realtime: two contexts same user, edit in one visible in other within 2s, no duplicate events", async ({
  browser,
}) => {
  test.setTimeout(90_000);

  const email = `realtime-${Date.now()}@test.com`;

  const ctx1 = await browser.newContext();
  const page1 = await ctx1.newPage();
  // Mock the AI generate-deck call so we don't need supabase functions serve
  await page1.route("**/functions/v1/ai-generate-deck", (route) =>
    route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(mockDeckResponse) })
  );
  await page1.goto(`${baseURL}/login`);
  await page1.fill('[data-testid="email"]', email);
  await page1.fill('[data-testid="password"]', password);
  await page1.click('[data-testid="signup"]');
  await page1.waitForURL(/builder/, { timeout: 15_000 });
  await page1.fill('[data-testid="prompt"]', "Realtime Deck");
  await page1.click('[data-testid="generate"]');
  await page1.waitForURL(/\/deck\/[a-f0-9-]+/, { timeout: 15_000 });
  const deckUrl = page1.url();

  // Context 2: same user — log in, open same deck (separate client; Realtime + TanStack Query)
  const ctx2 = await browser.newContext();
  const page2 = await ctx2.newPage();
  await page2.goto(`${baseURL}/login`);
  await page2.fill('[data-testid="email"]', email);
  await page2.fill('[data-testid="password"]', password);
  await page2.click('[data-testid="login"]');
  await page2.waitForURL(/builder/, { timeout: 15_000 });
  await page2.goto(deckUrl);
  await page2.waitForLoadState("networkidle");
  // Wait for Realtime subscription to be active so client 2 receives the UPDATE
  await page2.waitForSelector('body[data-realtime-ready="true"]', { timeout: 10_000 });

  // Target the slide titled "Slide 1" (from mock) so order differences between clients don't matter
  const input1 = page1.locator('[data-testid^="slide-title-"]').filter({ hasValue: "Slide 1" }).first();
  const firstTestId = await input1.getAttribute("data-testid");
  if (!firstTestId) throw new Error('No slide with title "Slide 1" found on page1');
  const input2 = page2.locator(`[data-testid="${firstTestId}"]`);

  const slideCountBefore = await page2.locator('[data-testid^="slide-title-"]').count();

  const uniqueTitle = `Realtime-${Date.now()}`;
  await input1.fill(uniqueTitle);
  await input1.blur();

  // Success: other client reflects change via Supabase Realtime within 2s (postgres_changes or broadcast)
  await expect(
    input2,
    "Realtime update not seen on other client within 2s."
  ).toHaveValue(uniqueTitle, { timeout: 2000 });

  // No duplicate events: UI state consistent with cache — same number of slides (no duplicate refetch/slides)
  const slideCountAfter = await page2.locator('[data-testid^="slide-title-"]').count();
  expect(slideCountAfter).toBe(slideCountBefore);

  await ctx1.close();
  await ctx2.close();
});
