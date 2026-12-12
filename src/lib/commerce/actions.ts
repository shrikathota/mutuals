"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getVerifiedUser } from "@/lib/auth/account";
import { experienceCheckout, invitation, passCheckout } from "./offers";

export async function bookExperience(input: unknown) {
  const parsed = experienceCheckout.safeParse(input);
  const current = await getVerifiedUser();
  if (!parsed.success || !current) return { error: "Review the ticket and confirm the simulated booking." };
  const { id, requestId, price } = parsed.data;
  const { data, error } = await current.supabase.rpc("checkout_experience", {
    target_experience: id, request_key: requestId, reviewed_price: price,
  });
  if (error || !data) return { error: "This ticket is unavailable or its price changed. Refresh the experience to check the latest details." };
  revalidatePath("/dashboard/experiences");
  revalidatePath(`/dashboard/experiences/${id}`);
  revalidatePath("/dashboard/experiences/bookings");
  revalidatePath("/dashboard/table", "layout");
  return { id: data };
}

export async function cancelBooking(input: unknown) {
  const id = z.uuid().safeParse(input);
  const current = await getVerifiedUser();
  if (!id.success || !current) return { error: "Could not cancel this booking." };
  const { data, error } = await current.supabase.rpc("cancel_experience_booking", { target_booking: id.data });
  if (error || !data) return { error: "Cancellation is unavailable. Check the event’s cancellation window." };
  revalidatePath("/dashboard/experiences");
  revalidatePath("/dashboard/experiences/bookings");
  return {};
}

export async function inviteTable(input: unknown) {
  const parsed = invitation.safeParse(input);
  const current = await getVerifiedUser();
  if (!parsed.success || !current) return { error: "Choose a Table to invite." };
  const { table, experience } = parsed.data;
  const { data, error } = await current.supabase.rpc("invite_table_to_experience", { target_table: table, target_experience: experience });
  if (error || !data) return { error: "This invitation is unavailable. Check that the Table is open or try again in a moment." };
  revalidatePath(`/dashboard/table/${table}`);
  revalidatePath(`/dashboard/table/${table}/chat`);
  return {};
}

export async function respondToInvite(input: unknown) {
  const parsed = z.object({ invite: z.uuid(), accept: z.boolean() }).safeParse(input);
  const current = await getVerifiedUser();
  if (!parsed.success || !current) return { error: "Could not update this invitation." };
  const { data, error } = await current.supabase.rpc("respond_to_experience_invite", {
    target_invite: parsed.data.invite, accept: parsed.data.accept,
  });
  if (error || !data) return { error: "This invitation is no longer available. Refresh to see the latest." };
  revalidatePath("/dashboard/experiences");
  revalidatePath("/dashboard/table", "layout");
  return {};
}

export async function buyPass(input: unknown) {
  const parsed = passCheckout.safeParse(input);
  const current = await getVerifiedUser();
  if (!parsed.success || !current) return { error: "Review the pass and confirm the simulated purchase." };
  const { data, error } = await current.supabase.rpc("purchase_extra_table_pass", {
    reviewed_cycle: parsed.data.cycle, reviewed_price: parsed.data.price,
  });
  if (error || !data) return { error: "Could not complete the purchase. Refresh to check the current weekly cycle." };
  revalidatePath("/dashboard/table/passes");
  return { id: data };
}

export async function queuePass(input: unknown) {
  const id = z.uuid().safeParse(input);
  const current = await getVerifiedUser();
  if (!id.success || !current) return { error: "This pass is unavailable." };
  const { data, error } = await current.supabase.rpc("queue_extra_table", { target_pass: id.data });
  if (error || !data) return { error: "This pass has been used or its cycle is closed." };
  revalidatePath("/dashboard/table/passes");
  revalidatePath("/dashboard/table");
  return {};
}
