import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { accessRedirect, type AccessArea } from "./access";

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

  const { data, error } = await current.supabase.from("profiles").select("onboarding_completed_at,account_type")
    .eq("user_id", current.user.id).maybeSingle();
  if (error) throw new Error("Could not check onboarding status.");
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

/** Host area: organisations, and individuals who have completed onboarding. */
export async function requireHostAccount() {
  await checkAccess("host");
  const current = await getVerifiedUser();
  if (!current) redirect("/login");
  const { data, error } = await current.supabase.from("profiles").select("account_type,display_name")
    .eq("user_id", current.user.id).single();
  if (error) throw new Error("Could not load your account.");
  return { ...current, organisation: data.account_type === "organisation", displayName: data.display_name };
}
