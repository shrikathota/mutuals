import "server-only";
import { readSettings, type MemberClient } from "@/lib/profile/data";
import type { NotificationRow } from "@/types/database";

export async function readWeeklyTable(supabase: MemberClient, userId: string) {
  const readAt = Date.now();
  const [cycle, current, history] = await Promise.all([
    supabase.rpc("next_table_cycle").single(),
    supabase.rpc("current_table_cycle").single(),
    supabase.rpc("my_table_history"),
  ]);
  if (cycle.error || current.error || history.error) throw new Error("Could not load your Table status.");
  const queue = await supabase.from("table_queue").select("cycle_start").eq("user_id", userId)
    .in("cycle_start", [...new Set([cycle.data.cycle_start, current.data.cycle_start])]);
  if (queue.error) throw new Error("Could not load your queue status.");
  const table = history.data.find((item) => !item.left_at && ["forming", "active", "picking"].includes(item.phase));
  const queued = queue.data.some((row) => row.cycle_start === cycle.data.cycle_start);
  const queuedCurrent = current.data.cycle_start !== cycle.data.cycle_start
    && queue.data.some((row) => row.cycle_start === current.data.cycle_start)
    && !history.data.some((row) => row.cycle_start === current.data.cycle_start);
  return {
    cycle: cycle.data, table, queued, history: history.data, readAt,
    waiting: queuedCurrent && readAt < Date.parse(current.data.allocation_ends_at),
    unmatched: queuedCurrent && readAt >= Date.parse(current.data.allocation_ends_at),
  };
}

export async function readExperiences(supabase: MemberClient) {
  // The catalog applies member eligibility and hides events whose host is no longer verified.
  const { data, error } = await supabase.rpc("experience_catalog", {});
  if (error) throw new Error("Could not load experiences.");
  return data.slice(0, 30);
}

export async function readConnections(supabase: MemberClient) {
  const { data, error } = await supabase.rpc("my_connections");
  if (error) throw new Error("Could not load connections.");
  return data;
}

export async function readNotifications(supabase: MemberClient, userId: string) {
  const settings = await readSettings(supabase, userId);
  const kinds: NotificationRow["kind"][] = ["mutual_match", "connection_request", "connection_accepted", "host_review", "meeting_suggestions"];
  if (settings.table_alerts) kinds.push("table_assigned", "day_prompt", "picks_open");
  if (settings.experience_alerts) kinds.push("booking_confirmed", "invite_accepted", "reservation_confirmed");
  const { data, error } = await supabase.from("notifications").select("*").eq("user_id", userId)
    .in("kind", kinds).is("dismissed_at", null).order("created_at", { ascending: false }).limit(8);
  if (error?.code === "42703") {
    const legacy = await supabase.from("notifications").select("*").eq("user_id", userId)
      .in("kind", kinds.filter((kind) => kind !== "meeting_suggestions")).order("created_at", { ascending: false }).limit(8);
    if (!legacy.error) return legacy.data;
  }
  if (error) throw new Error("Could not load notifications.");
  return data;
}
