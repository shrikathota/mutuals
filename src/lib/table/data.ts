import "server-only";
import { notFound } from "next/navigation";
import { z } from "zod";
import type { MemberClient } from "@/lib/profile/data";
import { readTableHost } from "@/lib/ai/table-host";
import { nextTableBoundary, tableTiming } from "./lifecycle";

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
  const [seats, overlaps, role] = await Promise.all([
    supabase.rpc("my_table_seats", { target_table: table.id }),
    supabase.rpc("my_table_overlaps", { target_table: table.id }),
    table.is_demo && process.env.MUTUALS_DEMO_MODE === "true"
      ? supabase.from("user_roles").select("id").eq("user_id", userId).eq("role", "admin").maybeSingle()
      : null,
  ]);
  if (seats.error || overlaps.error || role?.error) throw new Error("Could not load Table activity.");
  const host = await readTableHost(supabase, table.id, overlaps.data, timing.day !== null);
  const [activity, events, prompt] = await Promise.all([
    supabase.rpc("my_table_activity", { target_table: table.id }).maybeSingle(),
    timing.day ? supabase.rpc("ensure_table_day_messages", { target_table: table.id }) : null,
    timing.day ? supabase.from("table_prompts").select("body").eq("table_id", table.id).eq("day", timing.day).maybeSingle() : null,
  ]);
  if (activity.error || events?.error || prompt?.error) throw new Error("Could not load Table activity.");
  const daily = activity.data;
  if (!daily) notFound();
  const copy = {
    ...host.copy,
    activities: host.copy.activities.map((item, index) => index + 1 === daily.day && prompt?.data?.body
      ? { ...item, prompt: prompt.data.body } : item),
  };
  return { ...state, table: { ...table, name: host.title ?? table.name }, seats: seats.data,
    host: copy, activity: daily, canAdvanceDemo: Boolean(role?.data),
    nextBoundary: nextTableBoundary({ ...table, phase: table.status }, timing),
  };
}
