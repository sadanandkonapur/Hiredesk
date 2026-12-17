import { expect, test } from "@playwright/test";

const ready = process.env.E2E_SUPABASE_READY === "1";

test.describe("public portfolio", () => {
  test.skip(!ready, "Requires a live Supabase project (E2E_SUPABASE_READY=1).");

  test("the portfolio settings page is not reachable without a session", async ({ page }) => {
    await page.goto("/portfolio");
    await expect(page).toHaveURL(/\/login/);
  });

  test("an unknown public handle returns 404", async ({ page }) => {
    const response = await page.goto("/p/non-existent-handle-999999");
    expect(response?.status()).toBe(404);
  });
});
