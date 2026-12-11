"use server";

import { createClient } from "@supabase/supabase-js";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { getVerifiedUser } from "@/lib/auth/account";
import { clearRecovery } from "@/lib/auth/recovery";
import { getSupabaseConfig } from "@/lib/supabase/config";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { completeProfileSchema, consentSchema, draftSchema, languageList, memberSettingsSchema } from "@/lib/validation/profile";
import { photoBucket, photoError, photoLimit, profilePhotoPath } from "@/lib/validation/photo";
import { signedProfilePhoto } from "./data";

const sessionError = "Sign in with a verified email to continue.";
const conflict = "This profile changed in another tab. Reload to continue with the latest version.";

export async function saveDraft(input: unknown, step: number, revision: number) {
  const values = draftSchema.safeParse(input);
  if (!values.success || !Number.isInteger(step) || step < 1 || step > 4
      || !Number.isInteger(revision) || revision < 0) return { error: "Check the profile fields before saving." };
  const current = await getVerifiedUser();
  if (!current) return { error: sessionError };
  const result = await current.supabase.rpc("save_onboarding_draft", {
    payload: values.data, next_step: step, expected_revision: revision,
  });
  if (result.error) return { error: "Could not save your progress. Try again." };
  return result.data === null ? { error: conflict } : { revision: result.data };
}

export async function saveProfile(input: unknown, operation: { mode: "onboarding"; revision: number } | { mode: "edit"; version: string }) {
  const parsedOperation = z.discriminatedUnion("mode", [
    z.object({ mode: z.literal("onboarding"), revision: z.number().int().min(0) }),
    z.object({ mode: z.literal("edit"), version: z.iso.datetime({ offset: true }) }),
  ]).safeParse(operation);
  const values = completeProfileSchema.safeParse(input);
  if (!values.success || !parsedOperation.success) return { error: "Review the profile fields and try again." };
  const completing = parsedOperation.data.mode === "onboarding";
  if (completing && !consentSchema.safeParse(input).success) return { error: "Accept the terms and privacy policy to continue." };
  const current = await getVerifiedUser();
  if (!current) return { error: sessionError };
  if (!await signedProfilePhoto(current.supabase, current.user.id)) return { error: "Upload a profile photo to continue." };

  const result = await current.supabase.rpc("save_member_profile", {
    payload: {
      ...values.data,
      languages: languageList(values.data.languages), guidelines: completing, privacy: completing,
    },
    completing,
    expected_revision: parsedOperation.data.mode === "onboarding" ? parsedOperation.data.revision : 0,
    expected_profile_version: parsedOperation.data.mode === "edit" ? parsedOperation.data.version : null,
  });
  if (result.error) return { error: "Could not save your profile. Check your details and try again." };
  if (!result.data) return { error: conflict };
  revalidatePath("/dashboard", "layout");
  redirect(completing ? "/dashboard" : "/dashboard/profile?saved=1");
}

export async function uploadProfilePhoto(form: FormData) {
  const current = await getVerifiedUser();
  if (!current) return { error: sessionError };
  const photo = form.get("photo");
  if (!(photo instanceof File) || photo.size > photoLimit) return { error: "Choose a JPEG, PNG or WebP image up to 2 MB." };
  const message = photoError(photo.type, photo.size, new Uint8Array(await photo.slice(0, 16).arrayBuffer()));
  if (message) return { error: message };
  const { error } = await current.supabase.storage.from(photoBucket).upload(profilePhotoPath(current.user.id), photo, {
    upsert: true, contentType: photo.type, cacheControl: "0",
  });
  if (error) return { error: "Could not upload the photo. Try again." };
  return { photoUrl: await signedProfilePhoto(current.supabase, current.user.id), uploaded: true };
}

export async function saveSettings(input: unknown) {
  const values = memberSettingsSchema.safeParse(input);
  if (!values.success) return { error: "Check your preferences." };
  const current = await getVerifiedUser();
  if (!current) return { error: sessionError };
  const { error } = await current.supabase.from("member_settings").upsert({ user_id: current.user.id, ...values.data });
  if (error) return { error: "Could not save your preferences." };
  revalidatePath("/dashboard", "layout");
  return {};
}

export async function unblockMember(input: unknown) {
  const id = z.uuid().safeParse(input);
  if (!id.success) return { error: "This block could not be found." };
  const current = await getVerifiedUser();
  if (!current) return { error: sessionError };
  const { error } = await current.supabase.from("blocked_users").delete()
    .eq("id", id.data).eq("blocker_id", current.user.id);
  if (error) return { error: "Could not unblock this member." };
  revalidatePath("/dashboard", "layout");
  return {};
}

export async function deleteAccount(input: unknown) {
  const values = z.object({ confirmation: z.literal("DELETE"), password: z.string().min(1).max(200) }).safeParse(input);
  if (!values.success) return { error: "Enter your password and type DELETE to confirm." };
  const current = await getVerifiedUser();
  const config = getSupabaseConfig();
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!current?.user.email || !config) return { error: sessionError };
  if (!key) return { error: "Account deletion is unavailable on this deployment. Use the contact page for help." };

  const supabase = await createSupabaseServerClient(true);
  if (!supabase) return { error: sessionError };
  if (current.user.email.endsWith("@mutuals-demo.example")) {
    return { error: "This shared synthetic account is reserved for evaluator scenarios." };
  }
  // Re-authenticate without replacing the request's session or its recovery cookies.
  const verifier = createClient(config.url, config.key, { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } });
  const verified = await verifier.auth.signInWithPassword({ email: current.user.email, password: values.data.password });
  if (verified.error || verified.data.user?.id !== current.user.id) return { error: "Check your password and try again." };
  await verifier.auth.signOut({ scope: "local" });

  const admin = createClient(config.url, key, { auth: { persistSession: false, autoRefreshToken: false } });
  const removed = await admin.storage.from(photoBucket).remove([profilePhotoPath(current.user.id)]);
  if (removed.error) return { error: "Could not remove your profile photo. Try again before continuing." };
  const deleted = await admin.auth.admin.deleteUser(current.user.id);
  if (deleted.error) return { error: "Your account is still active. Retry deletion or upload a new profile photo." };
  await supabase.auth.signOut({ scope: "local" });
  await clearRecovery();
  redirect("/account-deleted");
}
