"use server";

import { GoogleGenAI } from "@google/genai";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getVerifiedUser } from "@/lib/auth/account";
import { createSupabaseServiceClient } from "@/lib/supabase/service";
import { prepareTableHost } from "./table-host";

const labCommand = z.discriminatedUnion("operation", [
  z.object({ operation: z.literal("day"), id: z.uuid(), day: z.number().int().min(1).max(5) }),
  z.object({ operation: z.literal("regenerate"), id: z.uuid(), fallback: z.boolean() }),
  z.object({ operation: z.literal("reset"), id: z.uuid() }),
  z.object({ operation: z.literal("create"), city: z.enum(["bengaluru", "chennai"]) }),
]);

async function demoOperator() {
  const current = await getVerifiedUser();
  if (process.env.MUTUALS_DEMO_MODE !== "true" || !current) return null;
  const gate = await current.supabase.rpc("ai_lab_status").maybeSingle();
  return gate.data ? current : null;
}

export async function changeAiScenario(input: unknown) {
  const parsed = labCommand.safeParse(input);
  const operator = await demoOperator();
  if (!operator || !parsed.success) return { error: "AI Lab controls are unavailable." };
  const { supabase } = operator;
  const command = parsed.data;
  let id: string | null;
  switch (command.operation) {
    case "create":
      id = (await supabase.rpc("ai_lab_create", { market_name: command.city })).data;
      break;
    case "day":
      id = (await supabase.rpc("ai_lab_day", { target_table: command.id, demo_day: command.day })).data ? command.id : null;
      break;
    case "regenerate":
      id = (await supabase.rpc("ai_lab_regenerate", {
        target_table: command.id, use_fallback: command.fallback,
      })).data ? command.id : null;
      break;
    case "reset":
      id = (await supabase.rpc("reset_evaluator_table", { target_table: command.id })).data;
      break;
  }
  if (!id) return { error: "This synthetic scenario is unavailable. Check that the demo is seeded and all six seats are active." };
  if (command.operation === "regenerate" && !createSupabaseServiceClient()) return { error: "The server-only Supabase service role key is required to generate content." };
  const source = await prepareTableHost(id);
  revalidatePath("/admin/ai-lab");
  revalidatePath("/demo");
  revalidatePath("/dashboard/table", "layout");
  const outcome = command.operation === "reset" ? "Synthetic Table reset." : "Synthetic Table updated.";
  return { message: outcome + (source ? ` ${source === "gemini" ? "Live Gemini-selected" : "Deterministic fallback"} plan saved.`
    : " Refresh the member view to see the change.") };
}

export async function testGeminiConnection() {
  const operator = await demoOperator();
  if (!operator) return { status: "Access unavailable" };
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  const model = process.env.GEMINI_MODEL?.trim();
  if (!apiKey || !model) return { status: "Missing provider configuration" };
  const claimed = await operator.supabase.rpc("ai_lab_claim_diagnostic");
  if (!claimed.data) return { status: "Wait 15 seconds between diagnostics" };
  const start = performance.now();
  try {
    const sdk = new GoogleGenAI({ apiKey, httpOptions: { timeout: 15000 } });
    const result = await sdk.models.generateContent({ model, contents: "Reply with the single word hello.",
      config: { maxOutputTokens: 256 } });
    if (!result.text?.trim()) return { status: "Empty or safety-filtered provider response" };
    const latency = Math.round(performance.now() - start);
    const service = createSupabaseServiceClient();
    const persisted = await service?.rpc("ai_lab_record_success", { actor: operator.user.id, latency });
    revalidatePath("/admin/ai-lab");
    return { status: persisted?.data ? "Live Gemini responded" : "Live Gemini responded; diagnostic history could not be saved", latency };
  } catch (error) {
    const code = typeof error === "object" && error && "status" in error ? error.status : 0;
    const status = code === 429 ? "Provider quota exhausted" : code === 401 || code === 403 ? "Provider authentication or permission error"
      : code === 404 ? "Configured model unavailable" : "Provider or network unavailable";
    return { status, latency: Math.round(performance.now() - start) };
  }
}
