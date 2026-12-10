import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { AccountDatabase } from "@/types/database";
import { defaultSettings, draftSchema, emptyProfile, genders, interests, intentions } from "@/lib/validation/profile";
import { photoBucket, profilePhotoPath } from "@/lib/validation/photo";

export type MemberClient = SupabaseClient<AccountDatabase>;

export async function signedProfilePhoto(supabase: MemberClient, userId: string) {
  const { data } = await supabase.storage.from(photoBucket).createSignedUrl(profilePhotoPath(userId), 900);
  return data?.signedUrl ?? null;
}

export async function readOnboarding(supabase: MemberClient, userId: string) {
  const [draft, photoUrl] = await Promise.all([
    supabase.from("onboarding_drafts").select("answers,step,revision").eq("user_id", userId).maybeSingle(),
    signedProfilePhoto(supabase, userId),
  ]);
  if (draft.error) throw new Error("Could not load onboarding progress.");
  const validated = draftSchema.safeParse(draft.data?.answers);
  return { values: validated.success ? validated.data : emptyProfile, step: draft.data?.step ?? 1,
    revision: draft.data?.revision ?? 0, photoUrl };
}

export async function readProfile(supabase: MemberClient, userId: string, includePhoto = true) {
  const [profile, prefs, activities, languages, photoUrl] = await Promise.all([
    supabase.from("profiles").select("*").eq("user_id", userId).single(),
    supabase.from("user_preferences").select("*").eq("user_id", userId).maybeSingle(),
    supabase.from("user_interests").select("interest").eq("user_id", userId).order("interest"),
    supabase.from("user_languages").select("language").eq("user_id", userId).order("language"),
    includePhoto ? signedProfilePhoto(supabase, userId) : null,
  ]);
  if (profile.error || prefs.error || activities.error || languages.error) throw new Error("Could not load your profile.");
  const row = profile.data;
  const gender = genders.find((value) => value === row.gender) ?? "";
  const intention = Object.keys(intentions).find((value) => value === prefs.data?.intention) as keyof typeof intentions | undefined;
  const connection = prefs.data?.connection_intents;
  const values = draftSchema.parse({
    ...emptyProfile, name: row.display_name ?? "", birthDate: row.birth_date ?? "", gender,
    pronouns: row.pronouns ?? "", bio: row.biography ?? "", city: row.current_city ?? "", hometown: row.hometown ?? "",
    college: row.college ?? "", graduationYear: row.graduation_year?.toString() ?? "",
    domain: row.professional_domain ?? "", languages: languages.data.map(({ language }) => language).join(", "),
    interests: interests.filter((interest) => activities.data.some((row) => row.interest.toLowerCase() === interest.toLowerCase())),
    intention: intention ?? "", connection: connection?.length === 2 ? "both" : connection?.[0] === "dating" ? "dating" : connection?.length ? "friends" : "",
    minimumAge: prefs.data?.minimum_age.toString() ?? "18", maximumAge: prefs.data?.maximum_age.toString() ?? "120",
    preferredGenders: genders.filter((gender) => prefs.data?.preferred_genders.includes(gender)),
  });
  return { values, photoUrl, version: row.updated_at, age: row.age, languages: languages.data.map(({ language }) => language) };
}

export async function readSettings(supabase: MemberClient, userId: string) {
  const { data, error } = await supabase.from("member_settings")
    .select("table_alerts,experience_alerts,share_pronouns,share_hometown,share_table_overlaps,share_host_context,share_profile_summary").eq("user_id", userId).maybeSingle();
  if (error) throw new Error("Could not load your settings.");
  return data ?? defaultSettings;
}
