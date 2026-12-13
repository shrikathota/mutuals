"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getVerifiedUser } from "@/lib/auth/account";
import { billPayment, reservationRequest } from "./schema";

const paths = ["/dashboard/experiences/restaurants", "/dashboard/experiences/restaurants/reservations", "/dashboard"];

export async function reserveTable(input: unknown) {
  const parsed = reservationRequest.safeParse(input);
  const current = await getVerifiedUser();
  if (!parsed.success || !current) return { error: "Choose a time and party size to reserve." };
  const { restaurant, requestId, startsAt, party, note } = parsed.data;
  const { data, error } = await current.supabase.rpc("reserve_restaurant", {
    target_restaurant: restaurant, reserved_at: startsAt, party, request_note: note, request_key: requestId,
  });
  if (error || !data) return { error: "That time is no longer available. Pick another slot and try again." };
  for (const path of paths) revalidatePath(path);
  revalidatePath(`/dashboard/experiences/restaurants/${restaurant}`);
  return { id: data };
}

export async function payBill(input: unknown) {
  const parsed = billPayment.safeParse(input);
  const current = await getVerifiedUser();
  if (!parsed.success || !current) return { error: "Enter the total bill and confirm the simulated payment." };
  const { reservation, bill, payable } = parsed.data;
  const { data, error } = await current.supabase.rpc("pay_restaurant_bill", {
    target_reservation: reservation, bill, reviewed_payable: payable,
  });
  if (error || !data) return { error: "Could not settle this bill. Refresh to check the reservation and try again." };
  for (const path of paths) revalidatePath(path);
  return {};
}

export async function cancelReservation(input: unknown) {
  const id = z.uuid().safeParse(input);
  const current = await getVerifiedUser();
  if (!id.success || !current) return { error: "Could not cancel this reservation." };
  const { data, error } = await current.supabase.rpc("cancel_restaurant_reservation", { target_reservation: id.data });
  if (error || !data) return { error: "This reservation can no longer be cancelled." };
  for (const path of paths) revalidatePath(path);
  return {};
}
