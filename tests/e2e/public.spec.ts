import { expect, test } from "@playwright/test";
import { screenshot } from "./helpers";

test("public product and safety pages are accessible and protected routes redirect", async ({ page, request, baseURL }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Your person is already here.");
  for (const path of ["/dashboard/tasha", "/host", "/dashboard/experiences"]) {
    await expect(page.locator(`main a[href="${path}"]`).first()).toBeVisible();
  }
  await screenshot(page, "landing.png");
  await page.setViewportSize({ width: 360, height: 800 });
  const demo = await page.goto("/demo");
  if (demo?.ok()) {
    await expect(page.getByRole("heading", { name: "Try the AI Table Host" })).toBeVisible();
    await expect(page.getByRole("heading", { name: /Make more than one connection/ })).toBeVisible();
    await expect(page.getByRole("button", { name: /^Day [1-5]$/ })).toHaveCount(0);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  } else {
    expect(demo?.status()).toBe(404);
  }
  for (const path of ["/", "/terms", "/privacy", "/guidelines", "/contact", "/login", "/register", "/forgot-password"]) {
    await page.goto(path);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  }
  for (const path of ["/dashboard", "/dashboard/tasha", "/onboarding", "/admin", "/admin/moderation", "/admin/ai-lab"]) {
    const result = await request.get(path, { maxRedirects: 0 });
    expect(result.status()).toBe(307);
    expect(result.headers().location).toMatch(/\/login$/);
  }
  expect((await request.get("/api/account/export")).status()).toBe(401);
  expect((await request.post("/api/tasha", { data: {} })).status()).toBe(401);
  const consent = { scope: "tasha_gemini", decision: false };
  expect((await request.post("/api/account/ai-consent", { data: consent, headers: { origin: "https://unrelated.example" } })).status()).toBe(403);
  expect((await request.post("/api/account/ai-consent", { data: consent, headers: { origin: baseURL! } })).status()).toBe(401);
});
