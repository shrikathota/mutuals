"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { getVerifiedUser } from "@/lib/auth/account";
import { feedCursorSchema, tableActivityInput, tableMessageSchema, tableVoteInput } from "@/lib/validation/table-interactions";
import { readFeed } from "./feed";

const uuid = z.uuid();
const reportInput = z.object({ id: uuid, seat: z.number().int().min(1).max(6), reason: z.string().trim().min(1).max(1000) });

export async function leaveTable(input: unknown) {
  const id = uuid.safeParse(input);
  const current = await getVerifiedUser();
  if (!id.success || !current) return { error: "Could not leave this Table." };
  const { data, error } = await current.supabase.rpc("leave_table", { target_table: id.data });
  if (error || !data) return { error: "This Table is already closed or your seat is unavailable." };
  revalidatePath("/dashboard", "layout");
  redirect("/dashboard/table");
}

export async function reportTableMember(input: unknown) {
  const report = reportInput.safeParse(input);
  const current = await getVerifiedUser();
  if (!report.success || !current) return { error: "Enter a reason of up to 1,000 characters." };
  const { id, seat, reason } = report.data;
  const { data, error } = await current.supabase.rpc("report_table_member", {
    target_table: id, target_seat: seat, message: reason,
  });
  if (error || !data) return { error: "This member could not be reported. They may already be hidden from your Table." };
  revalidatePath("/dashboard", "layout");
  return {};
}

export async function sendTableChat(input: unknown) {
  const chat = tableMessageSchema.safeParse(input);
  const current = await getVerifiedUser();
  if (!chat.success || !current) return { error: "Enter a message of up to 2,000 characters." };
  const { error } = await current.supabase.from("table_messages").insert({
    table_id: chat.data.id, sender_id: current.user.id, body: chat.data.body,
  });
  if (error?.code === "P0001") return { error: "Wait a few seconds before sending another message." };
  if (error) return { error: "This Table is no longer accepting messages from your account." };
  return {};
}

export async function loadTableState(input: unknown, includeFeed: boolean) {
  const id = uuid.safeParse(input);
  const current = await getVerifiedUser();
  if (!id.success || !current) return { error: "This Table is unavailable." };
  const activity = await current.supabase.rpc("my_table_activity", { target_table: id.data }).maybeSingle();
  if (activity.error || !activity.data) return { error: "Could not refresh this Table." };
  try {
    const feed = includeFeed ? await readFeed(current.supabase, id.data) : undefined;
    return { activity: activity.data, feed };
  } catch {
    return { error: "Could not refresh the group conversation." };
  }
}

export async function loadOlderTableMessages(input: unknown, cursor: unknown) {
  const id = uuid.safeParse(input);
  const before = feedCursorSchema.safeParse(cursor);
  const current = await getVerifiedUser();
  if (!id.success || !before.success || !current) return { error: "Could not load earlier messages." };
  try {
    return await readFeed(current.supabase, id.data, before.data);
  } catch {
    return { error: "Could not load earlier messages." };
  }
}

export async function markTableActivity(input: unknown) {
  const parsed = tableActivityInput.safeParse(input);
  const current = await getVerifiedUser();
  if (!parsed.success || !current) return { error: "This activity is unavailable." };
  const { data, error } = await current.supabase.rpc("mark_table_activity", {
    target_table: parsed.data.id, expected_day: parsed.data.day,
  });
  if (error || !data) return { error: "This activity is closed or your access is restricted." };
  return {};
}

export async function voteTablePoll(input: unknown) {
  const parsed = tableVoteInput.safeParse(input);
  const current = await getVerifiedUser();
  if (!parsed.success || !current) return { error: "Choose a valid poll option." };
  const { data, error } = await current.supabase.rpc("vote_table_poll", {
    target_table: parsed.data.id, target_poll: parsed.data.poll, option_number: parsed.data.option,
  });
  if (error || !data) return { error: "This poll is closed, or your vote has already been counted." };
  return {};
}

export async function advanceDemoTable(input: unknown) {
  const id = uuid.safeParse(input);
  const current = await getVerifiedUser();
  if (!id.success || !current || process.env.MUTUALS_DEMO_MODE !== "true") return { error: "Demo control is unavailable." };
  const { data, error } = await current.supabase.rpc("move_demo_table_to_picking", { target_table: id.data });
  if (error || !data) return { error: "This Table cannot be advanced by your account." };
  revalidatePath("/dashboard", "layout");
  return {};
}
