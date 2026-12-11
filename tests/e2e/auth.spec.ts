import { randomUUID } from "node:crypto";
import { expect, test, type APIRequestContext } from "@playwright/test";
import { localOrigin, projectClient, signIn } from "./helpers";

const png = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+a9n8AAAAASUVORK5CYII=", "base64");

async function receiveLink(request: APIRequestContext, email: string, type: "email" | "recovery") {
  const inbox = localOrigin(process.env.E2E_MAILPIT_URL, "E2E_MAILPIT_URL");
  let link: string | undefined;
  await expect.poll(async () => {
    const messages = await request.get(`${inbox}/api/v1/messages`);
    if (!messages.ok()) return false;
    const listing: { messages: { ID: string; To: { Address: string }[] }[] } = await messages.json();
    for (const message of listing.messages.filter((item) => item.To.some((target) => target.Address === email))) {
      const response = await request.get(`${inbox}/api/v1/message/${message.ID}`);
      if (!response.ok()) continue;
      const body: { HTML: string } = await response.json();
      link = body.HTML.replaceAll("&amp;", "&").match(new RegExp(`https?://[a-zA-Z0-9.:-]+/auth/confirm\\?token_hash=[a-zA-Z0-9_%-]+&type=${type}`))?.[0];
      if (link) return true;
    }
    return false;
  }).toBe(true);
  const target = new URL(link!);
  expect(target.origin).toBe(process.env.E2E_BASE_URL);
  return target.pathname + target.search;
}

test("registration, email verification, onboarding, queue, profile edit and password recovery", async ({ page, request }) => {
  const service = projectClient(process.env.SUPABASE_SERVICE_ROLE_KEY);
  expect(await service.rpc("demo_workspace_ready")).toMatchObject({ data: false, error: null });
  const email = `release-${randomUUID()}@mutuals-local.example`;
  const password = randomUUID();
  const changed = randomUUID();
  await page.goto("/register");
  await page.getByLabel("Email address").fill(email);
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Check your inbox" }).first()).toBeVisible();
  await page.goto(await receiveLink(request, email, "email"));
  await page.getByRole("button", { name: "Verify email" }).click();
  await expect(page).toHaveURL(/\/onboarding$/);
  await page.getByLabel("Name", { exact: true }).fill("Fictional Release Member");
  await page.getByLabel("Date of birth").fill("1998-01-01");
  await page.getByLabel("Gender", { exact: true }).selectOption("Prefer not to say");
  await page.getByLabel("Short bio").fill("Synthetic release profile for browser verification.");
  await page.getByLabel("Profile photo", { exact: true }).setInputFiles({ name: "fixture.png", mimeType: "image/png", buffer: png });
  await expect(page.getByAltText("Fictional Release Member's profile photo")).toBeVisible();
  await page.getByRole("button", { name: "Next", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Your roots" })).toBeVisible();
  await page.reload();
  await expect(page.getByRole("heading", { name: "Your roots" })).toBeVisible();
  await page.getByLabel("Current city").fill("Chennai");
  await page.getByLabel("Hometown").fill("Madurai");
  await page.getByLabel("College").fill("Fictional College");
  await page.getByLabel("Graduation year").fill("2020");
  await page.getByLabel("Professional domain").fill("Design");
  await page.getByLabel("Languages").fill("English, Tamil");
  await page.getByRole("button", { name: "Next", exact: true }).click();
  for (const label of ["Filter coffee", "Badminton", "Books"]) await page.getByRole("checkbox", { name: label, exact: true }).check();
  await page.getByRole("button", { name: "Next", exact: true }).click();
  await page.getByLabel("What brings you to Mutuals?").selectOption("friendship_only");
  await page.getByLabel("Preferred minimum age").fill("23");
  await page.getByLabel("Preferred maximum age").fill("40");
  await page.getByRole("checkbox", { name: /I accept the terms/ }).check();
  await page.getByRole("checkbox", { name: /I accept the privacy/ }).check();
  await page.getByRole("button", { name: "Finish profile" }).click();
  await expect(page).toHaveURL(/\/dashboard$/);
  await page.reload();
  await expect(page).toHaveURL(/\/dashboard$/);
  await page.getByRole("button", { name: /Join this week/ }).click();
  await expect(page.getByText("Signed up for the upcoming cycle")).toBeVisible();
  await page.goto("/dashboard/profile/edit");
  await page.getByRole("button", { name: "Your weekend" }).click();
  await page.getByRole("checkbox", { name: "Board games", exact: true }).check();
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page).toHaveURL(/\/dashboard\/profile\?saved=1$/);
  await expect(page.getByText("Board games", { exact: true })).toBeVisible();
  await page.goto("/admin/moderation");
  await expect(page).toHaveURL(/\/forbidden$/);
  await page.goto("/dashboard/settings");
  await page.getByRole("button", { name: "Sign out", exact: true }).click();
  await expect(page).toHaveURL(/\/login$/);
  await page.goto("/dashboard");
  await expect(page).toHaveURL(/\/login$/);
  await page.goto("/forgot-password");
  await page.getByLabel("Email address").fill(email);
  await page.getByRole("button", { name: "Send reset link" }).click();
  await expect(page.getByRole("status").filter({ hasText: "a password reset link will arrive" }).first()).toBeVisible();
  await page.goto(await receiveLink(request, email, "recovery"));
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  await page.getByLabel("New password", { exact: true }).fill(changed);
  await page.getByLabel("Confirm new password").fill(changed);
  await page.getByRole("button", { name: "Update password" }).click();
  await expect(page).toHaveURL(/\/login\?reset=success$/);
  await signIn(page, email, changed);
});
