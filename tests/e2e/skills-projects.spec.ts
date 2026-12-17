import { expect, test } from "@playwright/test";

const ready = process.env.E2E_SUPABASE_READY === "1";

test.describe("skills and projects", () => {
  test.skip(!ready, "Requires a live Supabase project (E2E_SUPABASE_READY=1).");

  test("the skills page is not reachable without a session", async ({ page }) => {
    await page.goto("/skills");
    await expect(page).toHaveURL(/\/login/);
  });
});
