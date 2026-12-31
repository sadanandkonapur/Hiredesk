import { expect, test } from "@playwright/test";

test("search preserves the query and includes all roles", async ({ page }) => {
  await page.goto("/");
  const input = page.getByRole("searchbox", { name: "Search open roles" });
  await input.fill("Design & Research");
  await input.press("Enter");
  await expect(page).toHaveURL((url) =>
    url.pathname === "/opportunities" &&
    url.searchParams.get("q") === "Design & Research" &&
    url.searchParams.get("roles") === "all"
  );
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
});

for (const [name, key, value] of [
  ["Internships", "kind", "internship"],
  ["Remote roles", "workMode", "remote"],
  ["Posted this week", "days", "7"],
] as const) {
  test(`homepage shortcut applies ${name}`, async ({ page }) => {
    await page.goto("/");
    await page.getByRole("link", { name, exact: true }).click();
    await expect(page).toHaveURL((url) =>
      url.pathname === "/opportunities" && url.searchParams.get(key) === value
    );
  });
}
