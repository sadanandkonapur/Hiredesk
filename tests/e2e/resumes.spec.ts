import { expect, test } from "@playwright/test";

const ready = process.env.E2E_SUPABASE_READY === "1";

test.describe("resumes", () => {
  test.skip(!ready, "Requires a live Supabase project (E2E_SUPABASE_READY=1).");

  test("the resumes page is not reachable without a session", async ({ page }) => {
    await page.goto("/resumes");
    await expect(page).toHaveURL(/\/login/);
  });
});
