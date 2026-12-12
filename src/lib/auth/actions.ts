"use server";

import { redirect } from "next/navigation";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getSupabaseConfig } from "@/lib/supabase/config";
import { emailLinkSchema, forgotSchema, loginSchema, registerSchema, resetSchema } from "@/lib/validation/auth";
import { isMissingHostingSchema } from "@/lib/hosting/schema";
import { beginRecovery, clearRecovery, hasRecoverySession } from "./recovery";

type FormResult = { error?: string; notice?: string };
const unavailable = { error: "Authentication is temporarily unavailable." };
const invalid = { error: "Check your details and try again." };

export async function login(input: unknown): Promise<FormResult> {
  const result = loginSchema.safeParse(input);
  if (!result.success) return invalid;
  const supabase = await createSupabaseServerClient(true);
  if (!supabase) return unavailable;
  const { data, error } = await supabase.auth.signInWithPassword(result.data);
  if (error) {
    return { error: error.code === "email_not_confirmed"
      ? "Verify your email before signing in." : "Could not sign in with those details." };
  }
  await clearRecovery();
  if (process.env.MUTUALS_DEMO_MODE === "true" && data.user?.email === "admin@mutuals-demo.example") redirect("/demo");
  redirect("/dashboard");
}

export async function register(input: unknown): Promise<FormResult> {
  const result = registerSchema.safeParse(input);
  if (!result.success) return invalid;
  const supabase = await createSupabaseServerClient(true);
  const config = getSupabaseConfig();
  if (!supabase || !config) return unavailable;

  const { email, password, accountType } = result.data;
  if (accountType === "organisation") {
    // Before the host-events migration the database would silently create an individual account.
    const probe = await supabase.rpc("submit_host_application", {
      host_name: "", host_city: "", host_about: null, host_social_link: null, host_proof_links: [], host_proof_paths: [],
      host_address_line: null, host_address_locality: null, host_postal_code: null,
    });
    if (isMissingHostingSchema(probe.error)) return { error: "Organisation accounts aren’t available yet. Please check back soon." };
  }
  // The database fixes the account type at sign-up and rejects free email providers for organisations.
  const { data, error } = await supabase.auth.signUp({
    email, password, options: { emailRedirectTo: config.appUrl, data: { account_type: accountType } },
  });
  if (error && error.code !== "user_already_exists") {
    return { error: "Could not start registration. Please try again shortly." };
  }
  if (data.session) redirect("/dashboard");
  return { notice: "Check your inbox to continue. If you already have an account, you can sign in." };
}

export async function forgotPassword(input: unknown): Promise<FormResult> {
  const result = forgotSchema.safeParse(input);
  if (!result.success) return invalid;
  const supabase = await createSupabaseServerClient(true);
  const config = getSupabaseConfig();
  if (!supabase || !config) return unavailable;
  await supabase.auth.resetPasswordForEmail(result.data.email, { redirectTo: config.appUrl });
  return { notice: "If there’s an account for that address, a password reset link will arrive shortly." };
}

export async function confirmEmailLink(form: FormData) {
  const result = emailLinkSchema.safeParse({ tokenHash: form.get("tokenHash"), type: form.get("type") });
  if (!result.success) redirect("/auth/invalid-link");
  const supabase = await createSupabaseServerClient(true);
  if (!supabase) redirect("/auth/invalid-link");
  const { type, tokenHash } = result.data;
  const { error } = await supabase.auth.verifyOtp({ type, token_hash: tokenHash });
  if (error) redirect("/auth/invalid-link");
  if (type === "recovery") {
    if (await beginRecovery(supabase)) redirect("/reset-password");
    redirect("/auth/invalid-link");
  }
  await clearRecovery();
  redirect("/dashboard");
}

export async function resetPassword(input: unknown): Promise<FormResult> {
  const result = resetSchema.safeParse(input);
  if (!result.success) return invalid;
  const supabase = await createSupabaseServerClient(true);
  if (!supabase || !await hasRecoverySession(supabase)) {
    return { error: "Open a new password reset link to continue." };
  }
  const { error } = await supabase.auth.updateUser({ password: result.data.password });
  if (error) return { error: "Could not change your password. Choose a different password or request a fresh link." };
  const { error: signOutError } = await supabase.auth.signOut({ scope: "global" });
  await clearRecovery();
  if (signOutError) return { notice: "Password updated. Open a fresh sign-in session before continuing." };
  redirect("/login?reset=success");
}

export async function logout() {
  const supabase = await createSupabaseServerClient(true);
  if (supabase) {
    const { error } = await supabase.auth.signOut({ scope: "local" });
    if (error) throw new Error("Could not sign out. Try again.");
  }
  await clearRecovery();
  redirect("/login");
}
