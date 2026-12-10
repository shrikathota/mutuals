"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getVerifiedUser } from "@/lib/auth/account";

export async function joinWeeklyTable() {
  const current = await getVerifiedUser();
  if (!current) return { error: "Sign in to join a Table." };
  const { error } = await current.supabase.rpc("join_weekly_queue");
  if (error) return { error: "Could not join this week’s queue. Check your profile and try again." };
  revalidatePath("/dashboard", "layout");
  return {};
}

export async function markNotificationRead(input: unknown) {
  const id = z.uuid().safeParse(input);
  const current = await getVerifiedUser();
  if (!id.success || !current) return { error: "Could not update this notification." };
  const { error } = await current.supabase.from("notifications").update({ read_at: new Date().toISOString() })
    .eq("user_id", current.user.id).eq("id", id.data).is("read_at", null);
  if (error) return { error: "Could not update this notification." };
  revalidatePath("/dashboard", "layout");
  return {};
}
