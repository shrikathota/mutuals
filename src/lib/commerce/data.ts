import "server-only";
import { notFound } from "next/navigation";
import { z } from "zod";
import type { MemberClient } from "@/lib/profile/data";
import type { AccountDatabase } from "@/types/database";

export async function readCatalog(client: MemberClient, filters: AccountDatabase["public"]["Functions"]["experience_catalog"]["Args"]) {
  const { data, error } = await client.rpc("experience_catalog", filters);
  if (error) throw new Error("Could not load the experience marketplace.");
  return data;
}

export async function readExperience(client: MemberClient, id: string) {
  if (!z.uuid().safeParse(id).success) notFound();
  const { data, error } = await client.rpc("experience_catalog", { target_id: id }).maybeSingle();
  if (error) throw new Error("Could not load this experience.");
  if (!data) notFound();
  return data;
}

export async function readBookings(client: MemberClient) {
  const { data, error } = await client.rpc("my_experience_bookings");
  if (error) throw new Error("Could not load your booking history.");
  return data;
}
