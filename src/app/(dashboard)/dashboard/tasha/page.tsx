import { redirect } from "next/navigation";
import { z } from "zod";
import { MemberShell } from "@/components/layout/member-shell";
import { TashaChat } from "@/components/tasha/chat";
import { requireMember } from "@/lib/auth/account";

export const metadata = { title: "Tasha" };

export default async function TashaPage({ searchParams }: { searchParams: Promise<{ chat?: string }> }) {
  const { supabase } = await requireMember("dashboard");
  const { chat } = await searchParams;
  const [chats, setting] = await Promise.all([
    supabase.from("ai_conversations").select("id,title").order("updated_at", { ascending: false }),
    supabase.rpc("my_ai_consent", { scope: "tasha_gemini" }),
  ]);
  if (chats.error || setting.error) return <MemberShell area="dashboard" active="tasha">
    <h1 className="text-4xl">Tasha</h1><p className="mt-3">Private AI chat is temporarily unavailable.</p>
  </MemberShell>;
  const selected = chat && z.uuid().safeParse(chat).success ? chats.data.find(({ id }) => id === chat) : undefined;
  if (chat && !selected) redirect("/dashboard/tasha");
  const messages = selected ? await supabase.from("ai_messages").select("id,role,body,request_id")
    .eq("conversation_id", selected.id).order("created_at", { ascending: false }).limit(80) : null;
  return <MemberShell area="dashboard" active="tasha">
    <TashaChat key={selected?.id ?? "new"} selected={selected?.id} conversations={chats.data} consent={setting.data}
      initial={(messages?.data ?? []).reverse()} historyError={Boolean(messages?.error)} />
  </MemberShell>;
}
