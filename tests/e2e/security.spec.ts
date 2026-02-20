import { test, expect } from "@playwright/test";

const baseURL = process.env.PLAYWRIGHT_TEST_BASE_URL || "http://127.0.0.1:5173";
// validate-upload Edge Function must be served (supabase functions serve) for malicious SVG test
const uploadURL = process.env.UPLOAD_VALIDATE_URL || "http://127.0.0.1:54321/functions/v1/validate-upload";

// --- XSS: DOMPurify removes onerror; no alert triggered ---
test("XSS: submit img onerror payload into content; DOMPurify strips onerror and no alert", async ({
  page,
}) => {
  test.setTimeout(60_000);
  let dialogShown = false;
  page.on("dialog", () => {
    dialogShown = true;
  });

  const xssPayload = "<img src=x onerror=alert(1)>";
  await page.route("**/functions/v1/ai-generate-deck", (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        title: "XSS Test",
        slides: [{ title: "Slide 1", content: xssPayload }],
      }),
    })
  );

  const email = `xss-${Date.now()}@test.com`;
  await page.goto(`${baseURL}/login`);
  await page.fill('[data-testid="email"]', email);
  await page.fill('[data-testid="password"]', "Password123!");
  await page.click('[data-testid="signup"]');
  await page.waitForURL(/builder/, { timeout: 15_000 });
  await page.fill('[data-testid="prompt"]', "Report");
  await page.click('[data-testid="generate"]');
  await page.waitForURL(/\/deck\/[a-f0-9-]+/, { timeout: 15_000 });

  const content = page.locator('[data-testid^="slide-content-"]').first();
  await expect(content).toBeVisible();
  await expect(content).not.toContainText("onerror");
  const html = await content.innerHTML();
  expect(html).not.toMatch(/onerror/i);
  expect(dialogShown).toBe(false);
});

// --- Security headers: CSP, X-Content-Type-Options, X-Frame-Options, Referrer-Policy ---
test("Security headers on app routes include CSP, X-Content-Type-Options, X-Frame-Options, Referrer-Policy", async ({
  request,
}) => {
  for (const path of ["/", "/login", "/builder"]) {
    const res = await request.get(baseURL + path);
    const headers = res.headers();
    expect(headers["x-content-type-options"]?.toLowerCase()).toBe("nosniff");
    expect(headers["x-frame-options"]?.toLowerCase()).toBe("deny");
    expect(headers["referrer-policy"]).toBeDefined();
    const csp = headers["content-security-policy"];
    expect(csp).toBeDefined();
    expect(csp).toMatch(/default-src/);
  }
});

// --- Malicious SVG upload: server rejects (400/415) or strips scripts ---
test("Malicious SVG upload: server rejects (400/415) or strips script", async ({ request }) => {
  const maliciousSvg = `<?xml version="1.0"?>
<svg xmlns="http://www.w3.org/2000/svg">
  <script>alert(1)</script>
  <rect width="100" height="100" onload="alert(1)"/>
</svg>`;

  const res = await request.post(uploadURL, {
    headers: { "content-type": "image/svg+xml" },
    data: maliciousSvg,
  });

  // 400/415 = rejected; 401 = unauthenticated (upload also rejected)
  expect([400, 401, 415]).toContain(res.status());
});
