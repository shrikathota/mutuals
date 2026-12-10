import "server-only";
import { readSettings, type MemberClient } from "@/lib/profile/data";
import type { NotificationRow } from "@/types/database";

export async function readWeeklyTable(supabase: MemberClient, userId: string) {
  const readAt = Date.now();
  const [cycle, table] = await Promise.all([
    supabase.rpc("next_table_cycle").single(),
    supabase.from("tables").select("*").in("status", ["forming", "active", "picking"]).gte("closes_at", new Date(readAt).toISOString())
      .order("opens_at", { ascending: false }).limit(1).maybeSingle(),
  ]);
  if (cycle.error || table.error) throw new Error("Could not load your Table status.");
  const queue = await supabase.from("table_queue").select("id").eq("user_id", userId)
    .eq("cycle_start", cycle.data.cycle_start).maybeSingle();
  if (queue.error) throw new Error("Could not load your queue status.");
  return { cycle: cycle.data, table: table.data, queued: Boolean(queue.data), readAt };
}

export async function readExperiences(supabase: MemberClient) {
  const { data, error } = await supabase.from("experiences").select("*").eq("is_published", true)
    .gte("starts_at", new Date().toISOString()).order("starts_at").limit(30);
  if (error) throw new Error("Could not load experiences.");
  return data;
}

export async function readConnections(supabase: MemberClient) {
  const { data, error } = await supabase.rpc("my_connections");
  if (error) throw new Error("Could not load connections.");
  return data;
}

export async function readNotifications(supabase: MemberClient, userId: string) {
  const settings = await readSettings(supabase, userId);
  const kinds: NotificationRow["kind"][] = ["mutual_match"];
  if (settings.table_alerts) kinds.push("table_assigned", "day_prompt", "picks_open");
  if (settings.experience_alerts) kinds.push("booking_confirmed");
  const { data, error } = await supabase.from("notifications").select("*").eq("user_id", userId)
    .in("kind", kinds).order("created_at", { ascending: false }).limit(8);
  if (error) throw new Error("Could not load notifications.");
  return data;
}
