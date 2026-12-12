import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { isMissingHostingSchema } from "@/lib/hosting/schema";
import type { MemberClient } from "@/lib/profile/data";
import { accessRedirect, type AccessArea } from "./access";

/** Reads onboarding and account type; treats every account as individual before the hosting migration. */
async function readAccountProfile(supabase: MemberClient, userId: string) {
  const current = await supabase.from("profiles").select("onboarding_completed_at,account_type,display_name")
    .eq("user_id", userId).maybeSingle();
  if (!current.error) return current.data;
  if (!isMissingHostingSchema(current.error)) throw new Error("Could not check onboarding status.");
  const legacy = await supabase.from("profiles").select("onboarding_completed_at,display_name").eq("user_id", userId).maybeSingle();
  if (legacy.error) throw new Error("Could not check onboarding status.");
  return legacy.data && { ...legacy.data, account_type: "individual" as const };
}

export const getVerifiedUser = cache(async () => {
  const supabase = await createSupabaseServerClient();
  if (!supabase) return null;
  const { data } = await supabase.auth.getUser();
  return data.user?.email_confirmed_at ? { supabase, user: data.user } : null;
});

export const checkAccess = cache(async (area: AccessArea) => {
  const current = await getVerifiedUser();
  if (!current) {
    const destination = accessRedirect(area, null);
    if (destination) redirect(destination);
    return;
  }

  if (area === "admin") {
    const { data, error } = await current.supabase.from("user_roles").select("id")
      .eq("user_id", current.user.id).eq("role", "admin").maybeSingle();
    if (error) throw new Error("Could not check account permissions.");
    const destination = accessRedirect(area, { verified: true, onboarded: false, admin: Boolean(data) });
    if (destination) redirect(destination);
    return;
  }

  const data = await readAccountProfile(current.supabase, current.user.id);
  const destination = accessRedirect(area, {
    verified: true,
    onboarded: Boolean(data?.onboarding_completed_at),
    admin: false,
    organisation: data?.account_type === "organisation",
  });
  if (destination) redirect(destination);
});

export async function requireMember(area: "onboarding" | "dashboard") {
  await checkAccess(area);
  const current = await getVerifiedUser();
  if (!current) redirect("/login");
  return current;
}

/** Where a signed-in visitor should continue, for public headers and the sign-in pages. */
export const readSignedInAccount = cache(async () => {
  const current = await getVerifiedUser();
  if (!current) return null;
  const [profile, role] = await Promise.all([
    readAccountProfile(current.supabase, current.user.id).catch(() => null),
    current.supabase.from("user_roles").select("id").eq("user_id", current.user.id).eq("role", "admin").maybeSingle(),
  ]);
  const destination = role.data ? "/admin" : accessRedirect("guest", {
    verified: true, onboarded: Boolean(profile?.onboarding_completed_at), admin: false,
    organisation: profile?.account_type === "organisation",
  }) ?? "/dashboard";
  const labels: Record<string, string> = { "/admin": "Open admin", "/host": "Go to hosting", "/onboarding": "Finish your profile" };
  const label = labels[destination] ?? "Continue to Mutuals";
  return { email: current.user.email ?? "your account", destination, label };
});

/** Host area: organisations, and individuals who have completed onboarding. */
export async function requireHostAccount() {
  await checkAccess("host");
  const current = await getVerifiedUser();
  if (!current) redirect("/login");
  const data = await readAccountProfile(current.supabase, current.user.id);
  return { ...current, organisation: data?.account_type === "organisation", displayName: data?.display_name ?? null };
}
