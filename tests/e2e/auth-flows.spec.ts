import { expect, test } from "@playwright/test";

/**
 * Auth workflows from docs/PHASE_02_AUTHENTICATION.md.
 * These need a configured Supabase development project. Set E2E_SUPABASE_READY=1 and the E2E_USER_*
 * variables. The individual account must already be verified and onboarded. Without them the tests are
 * skipped, and the skip is reported as blocked, not passed.
 */
const ready = process.env.E2E_SUPABASE_READY === "1";
const userEmail = process.env.E2E_USER_EMAIL ?? "";
const userPassword = process.env.E2E_USER_PASSWORD ?? "";
const blockedReason = "Blocked: needs a configured Supabase development project (E2E_SUPABASE_READY=1).";

test.describe("auth workflows", () => {
  test.skip(!ready, blockedReason);

  test("forgot password shows the same neutral confirmation for an unknown email", async ({ page }) => {
    await page.goto("/forgot-password");
    await page.getByLabel("Email").fill(`nobody-${Date.now()}@example.com`);
    await page.getByRole("button", { name: "Send reset instructions" }).click();
    await expect(page.getByRole("status").or(page.getByRole("alert"))).toContainText(
      "If an account exists for that email",
    );
  });

  test("registration moves to the verify-email state", async ({ page }) => {
    await page.goto("/register");
    await page.getByLabel("Full name").fill("Test Individual");
    await page.getByLabel("Email").fill(`e2e-${Date.now()}@example.com`);
    await page.getByLabel("Password", { exact: true }).fill("correct horse battery staple");
    await page.getByLabel("An individual looking for opportunities").check();
    await page.getByRole("checkbox").check();
    await page.getByRole("button", { name: "Create account" }).click();
    await expect(page).toHaveURL(/\/verify-email/);
  });

  test("login reaches the individual dashboard", async ({ page }) => {
    test.skip(!userEmail || !userPassword, "Blocked: set E2E_USER_EMAIL and E2E_USER_PASSWORD.");
    await page.goto("/login");
    await page.getByLabel("Email").fill(userEmail);
    await page.getByLabel("Password").fill(userPassword);
    await page.getByRole("button", { name: "Log in" }).click();
    await expect(page).toHaveURL(/\/dashboard/);
  });

  test("logout ends the session and protected routes redirect to login", async ({ page }) => {
    test.skip(!userEmail || !userPassword, "Blocked: set E2E_USER_EMAIL and E2E_USER_PASSWORD.");
    await page.goto("/login");
    await page.getByLabel("Email").fill(userEmail);
    await page.getByLabel("Password").fill(userPassword);
    await page.getByRole("button", { name: "Log in" }).click();
    await expect(page).toHaveURL(/\/dashboard/);

    await page.getByRole("button", { name: "Log out" }).click();
    await expect(page).toHaveURL(/\/login/);

    await page.goto("/dashboard");
    await expect(page).toHaveURL(/\/login\?next=%2Fdashboard|\/login\?next=\/dashboard/);
  });

  test("an individual account cannot open /admin", async ({ page }) => {
    test.skip(!userEmail || !userPassword, "Blocked: set E2E_USER_EMAIL and E2E_USER_PASSWORD.");
    await page.goto("/login");
    await page.getByLabel("Email").fill(userEmail);
    await page.getByLabel("Password").fill(userPassword);
    await page.getByRole("button", { name: "Log in" }).click();
    await expect(page).toHaveURL(/\/dashboard/);

    await page.goto("/admin");
    await expect(page).not.toHaveURL(/\/admin/);
  });
});

test("anonymous visitors are sent to login from a protected route", async ({ page }) => {
  test.skip(!ready, blockedReason);
  await page.goto("/dashboard");
  await expect(page).toHaveURL(/\/login\?next=/);
});
