import "server-only";
import type { MemberClient } from "@/lib/profile/data";
import { createSupabaseServiceClient } from "@/lib/supabase/service";
import type { TableOverlap } from "@/types/database";
import { getGeminiHostGenerator } from "./gemini";
import { fallbackPlan, hostPlanSchema, nameStyles, planTableHost, pollLibrary, renderHost } from "./host-plan";

async function prepareTableHost(id: string) {
  const service = createSupabaseServiceClient();
  if (!service) return;
  const claim = await service.rpc("claim_table_host", { target_table: id });
  if (claim.error || !claim.data) return;

  const generate = getGeminiHostGenerator();
  const inputs = generate ? await service.rpc("table_host_inputs", { target_table: id }) : null;
  const { plan, source } = await planTableHost(id, inputs?.data ?? [], generate);
  const poll = plan.poll === "none" ? null : pollLibrary[plan.poll];
  const copy = renderHost(plan, []);
  const stored = await service.rpc("finish_table_host", {
    target_table: id, claim: claim.data, host_plan: plan, host_source: source, title_base: nameStyles[plan.name],
    welcome_line: copy.welcome, activity_prompts: copy.activities.map(({ prompt }) => prompt),
    ...(poll ? { poll_question: poll.question, poll_options: poll.options } : {}),
  });
  if (stored.error) console.error("Could not persist Table Host plan");
}

export async function readTableHost(supabase: MemberClient, id: string, overlaps: TableOverlap[], open: boolean) {
  let stored = await supabase.rpc("read_table_host", { target_table: id }).maybeSingle();
  if (!stored.data && !stored.error && open) {
    await prepareTableHost(id);
    stored = await supabase.rpc("read_table_host", { target_table: id }).maybeSingle();
  }
  const validated = hostPlanSchema.safeParse(stored.data?.plan);
  return {
    title: stored.data?.title,
    source: validated.success ? stored.data?.source ?? "fallback" : "fallback",
    copy: renderHost(validated.success ? validated.data : fallbackPlan(id), overlaps),
  };
}
