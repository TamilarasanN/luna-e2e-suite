import { test, expect } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";

const baseURL = process.env.PLAYWRIGHT_TEST_BASE_URL || "http://127.0.0.1:5173";
const supabaseUrl = process.env.VITE_SUPABASE_URL || "http://127.0.0.1:54321";
const anonKey = process.env.VITE_SUPABASE_ANON_KEY || "";

async function getClientAsUser(email: string, password: string) {
  const client = createClient(supabaseUrl, anonKey);
  const { error } = await client.auth.signInWithPassword({ email, password });
  if (error) throw error;
  return client;
}

test.describe("RLS: User B cannot access User A deck", () => {
  test("B forbidden from reading/updating A's deck via UI, SDK, and REST", async ({ browser }) => {
    const ctxA = await browser.newContext();
    const ctxB = await browser.newContext();
    const pageA = await ctxA.newPage();
    const pageB = await ctxB.newPage();

    try {
      await pageA.goto(`${baseURL}/login`);
      await pageA.fill('[data-testid="email"]', "rls-a@test.com");
      await pageA.fill('[data-testid="password"]', "Password123!");
      await pageA.click('[data-testid="signup"]');
      await pageA.waitForURL(/builder/);

      await pageA.fill('[data-testid="prompt"]', "RLS Test Deck");
      await pageA.click('[data-testid="generate"]');
      await pageA.waitForURL(/\/deck\/[a-f0-9-]+/);
      const match = pageA.url().match(/\/deck\/([a-f0-9-]+)/);
      const deckId = match?.[1];
      expect(deckId).toBeTruthy();

      await pageB.goto(`${baseURL}/login`);
      await pageB.fill('[data-testid="email"]', "rls-b@test.com");
      await pageB.fill('[data-testid="password"]', "Password123!");
      await pageB.click('[data-testid="signup"]');
      await pageB.waitForURL(/builder/);

      await pageB.goto(`${baseURL}/deck/${deckId}`);
      await pageB.waitForLoadState("networkidle");

      const deckTitleB = pageB.locator('[data-testid="deck-title"]');
      await expect(deckTitleB).not.toContainText("RLS Test Deck", { timeout: 5000 });

      if (!anonKey) return;

      const clientB = await getClientAsUser("rls-b@test.com", "Password123!");
      const tokenB = (await clientB.auth.getSession()).data.session?.access_token;
      expect(tokenB).toBeTruthy();

      // SDK: B cannot read A's deck (empty or error)
      const { data: rows, error: readError } = await clientB
        .from("decks")
        .select("id,title")
        .eq("id", deckId);
      expect(readError || (Array.isArray(rows) && rows.length === 0)).toBeTruthy();

      // Direct REST: B cannot read A's deck (empty array or 403)
      const restRes = await fetch(
        `${supabaseUrl}/rest/v1/decks?id=eq.${deckId}&select=id,title`,
        {
          method: "GET",
          headers: {
            apikey: anonKey,
            Authorization: `Bearer ${tokenB}`,
            "Content-Type": "application/json",
          },
        }
      );
      expect(restRes.status).toBe(200);
      const restJson = await restRes.json();
      expect(Array.isArray(restJson) && restJson.length === 0).toBe(true);

      // SDK: B cannot update A's deck (error)
      const { error: updateDeckError } = await clientB
        .from("decks")
        .update({ title: "Hacked" })
        .eq("id", deckId);
      expect(updateDeckError).toBeTruthy();

      // SDK: B cannot update A's slides (get one slide id from A's client then try as B)
      const clientA = await getClientAsUser("rls-a@test.com", "Password123!");
      const { data: slides } = await clientA.from("slides").select("id").eq("deck_id", deckId).limit(1);
      if (slides?.[0]?.id) {
        const { error: updateSlideError } = await clientB
          .from("slides")
          .update({ title: "Hacked" })
          .eq("id", slides[0].id);
        expect(updateSlideError).toBeTruthy();
      }
    } finally {
      await ctxA.close();
      await ctxB.close();
    }
  });
});
