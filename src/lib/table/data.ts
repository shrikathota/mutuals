import "server-only";
import { notFound } from "next/navigation";
import { z } from "zod";
import type { MemberClient } from "@/lib/profile/data";
import { tableTiming } from "./lifecycle";

export async function readTable(supabase: MemberClient, input: string) {
  if (!z.uuid().safeParse(input).success) notFound();
  const { data, error } = await supabase.from("tables").select("id,name,cycle_start,status,opens_at,picks_open_at,closes_at,is_demo")
    .eq("id", input).maybeSingle();
  if (error) throw new Error("Could not load this Table.");
  if (!data) notFound();
  const now = Date.now();
  return { table: data, timing: tableTiming({ ...data, phase: data.status }, now), now };
}

export async function readTableOverview(supabase: MemberClient, input: string, userId: string) {
  const state = await readTable(supabase, input);
  const { timing, table } = state;
  const [seats, overlaps, prompt, role] = await Promise.all([
    supabase.rpc("my_table_seats", { target_table: table.id }),
    supabase.rpc("my_table_overlaps", { target_table: table.id }),
    timing.day ? supabase.from("table_prompts").select("body").eq("table_id", table.id).eq("day", timing.day).maybeSingle() : null,
    table.is_demo && process.env.MUTUALS_DEMO_MODE === "true"
      ? supabase.from("user_roles").select("id").eq("user_id", userId).eq("role", "admin").maybeSingle()
      : null,
  ]);
  if (seats.error || overlaps.error || prompt?.error || role?.error) throw new Error("Could not load Table activity.");
  return { ...state, seats: seats.data, overlaps: overlaps.data, prompt: prompt?.data?.body, canAdvanceDemo: Boolean(role?.data) };
}
