"use server";

import { revalidatePath } from "next/cache";
import { getVerifiedUser } from "@/lib/auth/account";
import { moderationUpdate, safetyReport, tableBlock } from "@/lib/validation/safety";

export async function submitSafetyReport(input: unknown) {
  const parsed = safetyReport.safeParse(input);
  const current = await getVerifiedUser();
  if (!parsed.success || !current) return { error: "Choose a category and describe what happened." };
  const { target, category, reason } = parsed.data;
  const { data, error } = await current.supabase.rpc("submit_safety_report", {
    scope: target.scope, context_id: target.id, target_seat: "seat" in target ? target.seat : null,
    message_id: "message" in target ? target.message : null, report_category: category, description: reason,
  });
  if (error || data !== true) return { error: "Could not submit this report. The member or message may no longer be available." };
  revalidatePath("/dashboard", "layout");
  return {};
}

export async function blockTableMember(input: unknown) {
  const parsed = tableBlock.safeParse(input);
  const current = await getVerifiedUser();
  if (!parsed.success || !current) return { error: "Could not block this member." };
  const { data, error } = await current.supabase.rpc("block_table_member", {
    target_table: parsed.data.id, target_seat: parsed.data.seat,
  });
  if (error || data !== true) return { error: "This member is no longer available to block from this Table." };
  revalidatePath("/dashboard", "layout");
  return {};
}

export async function reviewSafetyReport(input: unknown) {
  const parsed = moderationUpdate.safeParse(input);
  const current = await getVerifiedUser();
  if (!parsed.success || !current) return { error: "Provide a resolution note before resolving or dismissing the report." };
  const { id, version, status, note } = parsed.data;
  const result = await current.supabase.rpc("resolve_safety_report", {
    target_report: id, expected_updated_at: version, next_status: status, note,
  });
  if (result.error?.code === "42501") return { error: "Administrator access is required." };
  if (result.error || result.data !== true) return { error: "This report could not be updated. Refresh the queue before trying again." };
  revalidatePath("/admin/moderation");
  return {};
}
