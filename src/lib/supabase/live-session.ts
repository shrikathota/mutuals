import "server-only";
import { z } from "zod";
import { createSupabaseServerClient } from "./server";

const headers = { "Cache-Control": "private, no-store" };

export async function liveSession(id: string, scope: "table" | "connection") {
  if (!z.uuid().safeParse(id).success) return Response.json({ error: "Unavailable" }, { status: 404, headers });
  const supabase = await createSupabaseServerClient(true);
  if (!supabase) return Response.json({ error: "Unavailable" }, { status: 503, headers });
  const { data: { user } } = await supabase.auth.getUser();
  if (!user?.email_confirmed_at) return Response.json({ error: "Sign in required" }, { status: 401, headers });
  const topic = scope === "table" ? await supabase.rpc("my_live_table_topic", { target_table: id })
    : await supabase.rpc("my_live_connection_topic", { target_match: id });
  if (topic.error || !topic.data) return Response.json({ error: "Unavailable" }, { status: 403, headers });
  // getUser verifies the identity before the access token is read from the session.
  const { data: { session } } = await supabase.auth.getSession();
  if (!session?.access_token || session.user.id !== user.id) return Response.json({ error: "Session expired" }, { status: 401, headers });
  return Response.json({ topic: topic.data, token: session.access_token, expiresAt: session.expires_at }, { headers });
}
