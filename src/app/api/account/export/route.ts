import { getVerifiedUser } from "@/lib/auth/account";

export const dynamic = "force-dynamic";
const headers = { "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" };

export async function GET() {
  const current = await getVerifiedUser();
  if (!current) return Response.json({ error: "Sign in to export your account data." }, { status: 401, headers });
  const { data, error } = await current.supabase.rpc("my_account_export");
  if (error || !data) return Response.json({ error: "Could not export your account data. Try again later." }, { status: 503, headers });
  const chats = await current.supabase.from("ai_conversations").select("id,title,created_at,updated_at");
  if (chats.error && chats.error.code !== "PGRST205") return Response.json({ error: "Could not export Tasha history. Try again later." }, { status: 503, headers });
  const history = [];
  for (const chat of chats.data ?? []) {
    const messages = await current.supabase.from("ai_messages").select("role,body,created_at")
      .eq("conversation_id", chat.id).order("created_at").limit(500);
    if (messages.error) return Response.json({ error: "Could not export Tasha history. Try again later." }, { status: 503, headers });
    history.push({ ...chat, messages: messages.data });
  }
  return Response.json({ ...Object(data), tasha_history: history }, { headers: { ...headers, "Content-Disposition": 'attachment; filename="mutuals-account.json"' } });
}
