import { expect, test } from "@playwright/test";

/**
 * Profile core (Phase 3.1). These need a configured Supabase development project, an individual
 * account that is verified and onboarded, and E2E_SUPABASE_READY=1. Without them the tests are skipped,
 * and the skip is reported as blocked, not passed.
 */
const ready = process.env.E2E_SUPABASE_READY === "1";
const userEmail = process.env.E2E_USER_EMAIL ?? "";
const userPassword = process.env.E2E_USER_PASSWORD ?? "";
const blockedReason = "Blocked: needs a configured Supabase development project (E2E_SUPABASE_READY=1).";

test.describe("profile core", () => {
  test.skip(!ready || !userEmail || !userPassword, blockedReason);

  async function logIn(page: import("@playwright/test").Page) {
    await page.goto("/login");
    await page.getByLabel("Email").fill(userEmail);
    await page.getByLabel("Password").fill(userPassword);
    await page.getByRole("button", { name: "Log in" }).click();
    await expect(page).toHaveURL(/\/dashboard/);
  }

  test("saved profile details are still there after a reload", async ({ page }) => {
    await logIn(page);
    await page.goto("/profile");

    const headline = `Headline ${Date.now()}`;
    await page.getByLabel("Headline").fill(headline);
    await page.getByRole("button", { name: "Save profile details" }).click();
    await expect(page.getByRole("status")).toContainText("Your profile is saved.");

    await page.reload();
    await expect(page.getByLabel("Headline")).toHaveValue(headline);
  });

  test("a GitHub link must point to github.com", async ({ page }) => {
    await logIn(page);
    await page.goto("/profile");
    await page.getByLabel("GitHub link").fill("https://example.com/someone");
    await page.getByRole("button", { name: "Save profile details" }).click();
    await expect(page.getByText(/Enter a full https:\/\/github\.com\//)).toBeVisible();
  });

  test("an education entry can be added, edited and deleted with confirmation", async ({ page }) => {
    await logIn(page);
    await page.goto("/profile");

    const school = `E2E School ${Date.now()}`;
    await page.getByRole("button", { name: "Add education" }).click();
    await page.getByLabel("School or institution").fill(school);
    await page.getByLabel("Start date").fill("2019-07-01");
    await page.getByRole("button", { name: "Save education" }).click();
    await expect(page.getByText(school)).toBeVisible();

    await page.reload();
    await expect(page.getByText(school)).toBeVisible();

    const entry = page.getByRole("listitem").filter({ hasText: school });
    await entry.getByRole("button", { name: "Delete" }).click();
    await expect(page.getByText(`Delete ${school}? This cannot be undone.`)).toBeVisible();
    await page.getByRole("button", { name: "Cancel" }).click();
    await expect(page.getByText(school)).toBeVisible();

    await entry.getByRole("button", { name: "Delete" }).click();
    await page.getByRole("button", { name: /Yes, delete/ }).click();
    await expect(page.getByText(school)).toHaveCount(0);
  });

  test("a non-image file is refused before it is uploaded", async ({ page }) => {
    await logIn(page);
    await page.goto("/profile");
    await page.getByLabel("Choose a new photo").setInputFiles({
      name: "not-a-picture.pdf",
      mimeType: "application/pdf",
      buffer: Buffer.from("%PDF-1.7\n"),
    });
    await expect(page.getByText("Upload a JPEG, PNG or WebP image.")).toBeVisible();
    await expect(page.getByRole("button", { name: "Upload photo" })).toBeDisabled();
  });

  test("the completion indicator shows the rule list", async ({ page }) => {
    await logIn(page);
    await page.goto("/profile");
    await expect(page.getByRole("progressbar", { name: "Profile completion" })).toBeVisible();
    await expect(page.getByText(/Counts when:/).first()).toBeVisible();
  });
});

test("the profile page is not reachable without a session", async ({ page }) => {
  test.skip(!ready, blockedReason);
  await page.goto("/profile");
  await expect(page).toHaveURL(/\/login\?next=/);
});
