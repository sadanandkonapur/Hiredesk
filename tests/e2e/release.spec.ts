import { expect, test } from "@playwright/test";

test("health endpoint returns JSON with a valid timestamp", async ({ request }) => {
  const response = await request.get("/api/health");
  expect(response.status()).toBe(200);
  const body = await response.json();
  expect(body.status).toBe("ok");
  expect(Number.isFinite(Date.parse(body.timestamp))).toBe(true);
});

test("public pages carry the configured browser protections", async ({ request }) => {
  const response = await request.get("/");
  expect(response.status()).toBe(200);
  const headers = response.headers();
  expect(headers["x-content-type-options"]).toBe("nosniff");
  expect(headers["x-frame-options"]).toBe("DENY");
  expect(headers["content-security-policy"]).toContain("frame-ancestors 'none'");
});

for (const path of ["/admin", "/recruiter", "/dashboard", "/onboarding", "/profile", "/settings/notifications", "/career-twin", "/community", "/notifications"]) {
  test(`signed-out visitors return to login from ${path}`, async ({ request }) => {
    const response = await request.get(path, { maxRedirects: 0 });
    expect(response.status()).toBe(307);
    const destination = new URL(response.headers().location ?? "", response.url());
    expect(destination.pathname).toBe("/login");
    expect(destination.searchParams.get("next")).toBe(path);
  });
}

test("account exports require authentication", async ({ request }) => {
  const response = await request.get("/api/account/export");
  expect(response.status()).toBe(401);
  expect(await response.json()).toMatchObject({ error: { code: "unauthenticated" } });
});
