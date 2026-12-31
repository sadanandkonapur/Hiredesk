import { expect, test } from "@playwright/test";

/**
 * Layout checks that do not need Supabase. They run against the public auth and marketing pages
 * at the three widths required by the phase rules, and at the desktop breakpoint.
 */
const pages = ["/", "/register", "/login", "/forgot-password", "/privacy", "/about", "/companies", "/talent", "/opportunities"];
const widths = [375, 768, 1024, 1280];

for (const path of pages) {
  for (const width of widths) {
    test(`${path} has no horizontal overflow at ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 800 });
      await page.goto(path);
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();

      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      expect(overflow, `scroll overflow in px at ${width}px`).toBeLessThanOrEqual(0);
    });
  }
}

test("header shows the menu toggle below 1024px and the desktop nav at 1024px and above", async ({ page }) => {
  await page.goto("/register");

  await page.setViewportSize({ width: 768, height: 800 });
  await expect(page.getByRole("button", { name: "Open menu" })).toBeVisible();
  await expect(page.getByRole("navigation", { name: "Primary" })).toBeHidden();

  await page.setViewportSize({ width: 1024, height: 800 });
  await expect(page.getByRole("navigation", { name: "Primary" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Open menu" })).toBeHidden();
});

test("mobile menu opens with the toggle and closes with Escape, returning focus to the toggle", async ({ page }) => {
  await page.setViewportSize({ width: 768, height: 800 });
  await page.goto("/register");

  const toggle = page.getByRole("button", { name: "Open menu" });
  await toggle.click();
  await expect(page.getByRole("button", { name: "Close menu" })).toBeVisible();
  await expect(page.getByRole("navigation", { name: "Mobile primary" })).toBeVisible();

  await page.keyboard.press("Escape");
  await expect(page.getByRole("navigation", { name: "Mobile primary" })).toBeHidden();
  await expect(toggle).toBeFocused();
});
