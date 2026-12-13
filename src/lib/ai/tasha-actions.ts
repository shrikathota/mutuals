"use server";

import { z } from "zod";
import { getVerifiedUser } from "@/lib/auth/account";

const command = z.discriminatedUnion("operation", [
  z.object({ operation: z.enum(["create", "clear"]) }),
  z.object({ operation: z.literal("rename"), target: z.uuid(), heading: z.string().trim().min(1).max(80) }),
  z.object({ operation: z.literal("delete"), target: z.uuid() }),
]);

export async function manageTasha(input: unknown) {
  const value = command.safeParse(input);
  const current = await getVerifiedUser();
  if (!current || !value.success) return { error: "Could not change your chat history." };
  const result = await current.supabase.rpc("manage_tasha", value.data);
  return result.data ? { id: result.data } : { error: "Could not change your chat history. Check consent and try again." };
}

export async function setAiConsent(scope: "tasha_gemini" | "meeting_gemini", decision: boolean) {
  const current = await getVerifiedUser();
  if (!current || !z.enum(["tasha_gemini", "meeting_gemini"]).safeParse(scope).success || typeof decision !== "boolean") {
    return { error: "Could not update your AI consent." };
  }
  const { data, error } = await current.supabase.rpc("my_ai_consent", { scope, decision });
  return error ? { error: "Could not update your AI consent." } : { granted: data };
}
