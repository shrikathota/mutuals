"use server";

import { revalidatePath } from "next/cache";
import { getVerifiedUser } from "@/lib/auth/account";
import { photoError } from "@/lib/validation/photo";
import {
  hostEventSchema, hostReviewSchema, individualApplication, isOwnProofPath, istDate, organisationApplication,
  proofBucket, proofExtensions, proofLimit, proofPath,
} from "@/lib/validation/hosting";

type FieldErrors = Partial<Record<string, string>>;
type ApplicationResult = { error?: string; fieldErrors?: FieldErrors; saved?: boolean };

const text = (form: FormData, key: string) => {
  const value = form.get(key);
  return typeof value === "string" ? value : undefined;
};
const texts = (form: FormData, key: string) =>
  form.getAll(key).filter((value): value is string => typeof value === "string");

export async function submitHostApplication(form: FormData): Promise<ApplicationResult> {
  const current = await getVerifiedUser();
  if (!current) return { error: "Your session has ended. Sign in again to continue." };
  const { supabase, user } = current;
  const [profile, existing] = await Promise.all([
    supabase.from("profiles").select("account_type").eq("user_id", user.id).single(),
    supabase.from("host_applications").select("status,proof_paths").eq("user_id", user.id).maybeSingle(),
  ]);
  if (profile.error || existing.error) return { error: "Could not load your account. Try again." };
  if (existing.data?.status === "approved") return { error: "You’re already a verified host." };
  const organisation = profile.data.account_type === "organisation";

  const fields = {
    name: text(form, "name"), city: text(form, "city"), about: text(form, "about"), socialLink: text(form, "socialLink"),
    proofLinks: texts(form, "proofLink"), keepPaths: texts(form, "keepPath"),
    ...(!organisation && { addressLine: text(form, "addressLine"), locality: text(form, "locality"), postalCode: text(form, "postalCode") }),
  };
  const parsed = organisation ? organisationApplication.safeParse(fields) : individualApplication.safeParse(fields);
  if (!parsed.success) {
    const fieldErrors: FieldErrors = {};
    for (const issue of parsed.error.issues) fieldErrors[String(issue.path[0])] ??= issue.message;
    return { error: "Check the highlighted details.", fieldErrors };
  }
  const values = parsed.data;
  const previous = existing.data?.proof_paths ?? [];
  const kept = values.keepPaths.filter((path) => previous.includes(path) && isOwnProofPath(user.id, path));

  const files = form.getAll("screenshot").filter((value): value is File => value instanceof File && value.size > 0);
  for (const file of files) {
    if (file.size > proofLimit || !(file.type in proofExtensions)) {
      return { error: "Screenshots must be JPEG, PNG or WebP images up to 2 MB.", fieldErrors: { screenshot: "Choose images up to 2 MB." } };
    }
    if (photoError(file.type, file.size, new Uint8Array(await file.slice(0, 16).arrayBuffer()))) {
      return { error: "One screenshot isn’t a valid image.", fieldErrors: { screenshot: "Choose a valid JPEG, PNG or WebP image." } };
    }
  }
  const proofCount = values.proofLinks.length + kept.length + files.length;
  if (proofCount > 3) return { error: "Add up to three proofs in total.", fieldErrors: { proofLinks: "Use at most three links and screenshots combined." } };
  if (organisation && proofCount < 1) {
    return { error: "Add at least one past event proof.", fieldErrors: { proofLinks: "Add a link or screenshot from a past event." } };
  }

  const uploaded: string[] = [];
  for (const file of files) {
    const path = proofPath(user.id, crypto.randomUUID(), file.type as keyof typeof proofExtensions);
    const { error } = await supabase.storage.from(proofBucket).upload(path, file, { contentType: file.type, cacheControl: "0" });
    if (error) return { error: "Could not upload a screenshot. Try again." };
    uploaded.push(path);
  }

  const { data, error } = await supabase.rpc("submit_host_application", {
    host_name: values.name, host_city: values.city, host_about: values.about ?? null,
    host_social_link: values.socialLink ?? null, host_proof_links: values.proofLinks, host_proof_paths: [...kept, ...uploaded],
    host_address_line: "addressLine" in values ? values.addressLine : null,
    host_address_locality: "locality" in values ? values.locality : null,
    host_postal_code: "postalCode" in values ? values.postalCode : null,
  });
  if (error || !data) {
    return { error: organisation
      ? "Could not submit your application. Check that you signed up with a confirmed work email and try again."
      : "Could not submit your application. Complete your Mutuals profile first, then try again." };
  }
  revalidatePath("/host", "layout");
  revalidatePath("/admin/hosts");
  return { saved: true };
}

export async function createHostEvent(input: unknown): Promise<{ id?: string; error?: string }> {
  const parsed = hostEventSchema.safeParse(input);
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Check the event details." };
  const current = await getVerifiedUser();
  if (!current) return { error: "Your session has ended. Sign in again to continue." };
  const { supabase, user } = current;
  const event = parsed.data;
  const { data, error } = await supabase.from("experiences").insert({
    title: event.title, description: event.description, category: event.category, city: event.city, venue: event.venue,
    address: event.address, starts_at: istDate(event.startsAt).toISOString(), capacity: event.capacity,
    price_paise: event.priceRupees * 100, host_id: user.id, request_key: event.requestId, is_published: true,
  }).select("id").single();
  if (error?.code === "23505") {
    // A retry of a request that already succeeded.
    const existing = await supabase.from("experiences").select("id").eq("host_id", user.id).eq("request_key", event.requestId).single();
    if (!existing.error) return { id: existing.data.id };
  }
  if (error || !data) {
    return { error: error?.code === "42501" ? "Only verified hosts can create events." : "Could not create the event. You can safely try again." };
  }
  revalidatePath("/host", "layout");
  revalidatePath("/dashboard/experiences");
  return { id: data.id };
}

export async function reviewHostApplication(input: unknown): Promise<{ error?: string }> {
  const parsed = hostReviewSchema.safeParse(input);
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Check the review." };
  const current = await getVerifiedUser();
  if (!current) return { error: "Your session has ended. Sign in again." };
  const { id, version, approve, note } = parsed.data;
  const { data, error } = await current.supabase.rpc("review_host_application", {
    target_application: id, expected_updated_at: version, approve, note: note || null,
  });
  if (error || !data) return { error: "This application changed since you opened it. Refresh and review again." };
  revalidatePath("/admin/hosts");
  return {};
}
