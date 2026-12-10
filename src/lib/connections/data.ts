import "server-only";
import { z } from "zod";
import type { MemberClient } from "@/lib/profile/data";
import { feedSize, type FeedCursor } from "@/lib/table/feed";
import type { TableChatMessage } from "@/types/database";

const profile = z.object({
  display_name: z.string(), pronouns: z.string().nullable(), hometown: z.string().nullable(),
  biography: z.string().nullable(), is_self: z.boolean(),
});

export async function readConnection(supabase: MemberClient, id: string) {
  const { data, error } = await supabase.rpc("my_connection_detail", { target_match: id }).maybeSingle();
  if (error) throw new Error("Could not load the connection.");
  if (!data) return null;
  return { ...data, profiles: z.tuple([profile, profile]).parse(data.profiles) };
}

export async function readPrivateFeed(supabase: MemberClient, id: string, before?: FeedCursor) {
  const { data, error } = await supabase.rpc("read_private_feed", {
    target_match: id, page_size: feedSize + 1,
    ...(before ? { before_at: before.timestamp, before_id: before.id } : {}),
  });
  if (error) throw new Error("Could not load private messages.");
  const messages = data.slice(0, feedSize).reverse().map((message): TableChatMessage => ({ ...message, kind: "member" }));
  return { messages, hasOlder: data.length > feedSize };
}
