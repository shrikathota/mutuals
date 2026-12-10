import assert from "node:assert/strict";
import { test } from "node:test";
import { accessRedirect } from "../src/lib/auth/access";
import { emailLinkSchema, forgotSchema, loginSchema, registerSchema, resetSchema } from "../src/lib/validation/auth";

test("signed-out and unverified users are redirected away from protected pages", () => {
  for (const area of ["dashboard", "admin", "onboarding"] as const) {
    assert.equal(accessRedirect(area, null), "/login");
    assert.equal(accessRedirect(area, { verified: false, onboarded: true, admin: true }), "/login");
  }
});

test("verified users are routed by onboarding completion and admin role", () => {
  const account = { verified: true, onboarded: false, admin: false };
  assert.equal(accessRedirect("guest", account), "/onboarding");
  assert.equal(accessRedirect("dashboard", account), "/onboarding");
  assert.equal(accessRedirect("onboarding", account), null);
  assert.equal(accessRedirect("admin", account), "/forbidden");

  const onboarded = { ...account, onboarded: true };
  assert.equal(accessRedirect("guest", onboarded), "/dashboard");
  assert.equal(accessRedirect("onboarding", onboarded), "/dashboard");
  assert.equal(accessRedirect("dashboard", onboarded), null);
  assert.equal(accessRedirect("admin", { ...account, admin: true }), null);
});

test("validates credentials, normalizes email, and preserves exact passwords", () => {
  const password = " example password ";
  assert.deepEqual(loginSchema.parse({ email: " TEST@EXAMPLE.COM ", password }), {
    email: "test@example.com", password,
  });
  assert.equal(loginSchema.safeParse({ email: "test@example.com", password: "" }).success, false);
  assert.equal(forgotSchema.safeParse({ email: "bad address" }).success, false);
  assert.equal(registerSchema.safeParse({ email: "test@example.com", password: "short" }).success, false);
  assert.equal(registerSchema.safeParse({ email: "test@example.com", password: "🫐".repeat(19) }).success, false);
  assert.equal(resetSchema.safeParse({ password, confirmPassword: "different password" }).success, false);
  assert.equal(resetSchema.safeParse({ password, confirmPassword: password }).success, true);
});

test("allows only expected email-link types and token shapes", () => {
  const tokenHash = "fixture-token-hash-for-validation";
  assert.equal(emailLinkSchema.safeParse({ type: "email", tokenHash }).success, true);
  assert.equal(emailLinkSchema.safeParse({ type: "recovery", tokenHash }).success, true);
  assert.equal(emailLinkSchema.safeParse({ type: "invite", tokenHash }).success, false);
  assert.equal(emailLinkSchema.safeParse({ type: "email", tokenHash: "invalid token" }).success, false);
});
