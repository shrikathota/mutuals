import { notFound } from "next/navigation";
import { AiLab } from "@/components/admin/ai-lab";
import { MemberShell } from "@/components/layout/member-shell";
import { checkAccess, getVerifiedUser } from "@/lib/auth/account";

export const metadata = { title: "AI Lab" };

export default async function AiLabPage() {
  await checkAccess("admin");
  const current = await getVerifiedUser();
  if (process.env.MUTUALS_DEMO_MODE !== "true" || !current) notFound();
  const gate = await current.supabase.rpc("ai_lab_status").maybeSingle();
  if (!gate.data) notFound();
  const [scenarios, hosts] = await Promise.all([
    current.supabase.rpc("evaluator_scenarios"), current.supabase.rpc("ai_lab_hosts"),
  ]);
  const model = process.env.GEMINI_MODEL?.trim() || "";
  return <MemberShell area="admin" active="ai-lab">
    <h1 className="text-4xl">Evaluator AI Lab</h1>
    <p className="mb-5 mt-2 text-muted">Isolated synthetic workspace. Open a separate member session to see actual chat, activities, votes and connections.</p>
    <AiLab configured={Boolean(process.env.GEMINI_API_KEY?.trim() && model)} model={model}
      tashaModel={process.env.GEMINI_TASHA_MODEL?.trim() || model} last={gate.data}
      scenarios={scenarios.data ?? []} hosts={hosts.data ?? []} />
  </MemberShell>;
}
