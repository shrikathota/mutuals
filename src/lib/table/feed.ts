import "server-only";
import type { MemberClient } from "@/lib/profile/data";

export const feedSize = 25;
export type FeedCursor = { timestamp: string; id: string };

export async function readFeed(supabase: MemberClient, tableId: string, before?: FeedCursor) {
  const { data, error } = await supabase.rpc("read_table_feed", {
    target_table: tableId, page_size: feedSize + 1,
    ...(before ? { before_at: before.timestamp, before_id: before.id } : {}),
  });
  if (error) throw new Error("Could not read the Table feed");
  return { messages: data.slice(0, feedSize).reverse(), hasOlder: data.length > feedSize };
}
