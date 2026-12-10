"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { getVerifiedUser } from "@/lib/auth/account";

const uuid = z.uuid();
const reportInput = z.object({ id: uuid, seat: z.number().int().min(1).max(6), reason: z.string().trim().min(1).max(1000) });
const chatInput = z.object({ id: uuid, body: z.string().trim().min(1).max(2000) });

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
  const chat = chatInput.safeParse(input);
  const current = await getVerifiedUser();
  if (!chat.success || !current) return { error: "Enter a message of up to 2,000 characters." };
  const { error } = await current.supabase.from("table_messages").insert({
    table_id: chat.data.id, sender_id: current.user.id, body: chat.data.body,
  });
  if (error?.code === "P0001") return { error: "Wait a few seconds before sending another message." };
  if (error) return { error: "This Table is no longer accepting messages from your account." };
  revalidatePath(`/dashboard/table/${chat.data.id}/chat`);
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
