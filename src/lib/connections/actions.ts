"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { connectionAnswer, connectionSafety, privateFeedCursor, privateMessage, privatePicks } from "@/lib/validation/connections";
import { readPrivateFeed } from "./data";

const unavailable = "This conversation is no longer available.";

export async function savePrivatePicks(input: unknown) {
  const parsed = privatePicks.safeParse(input);
  if (!parsed.success) return { error: "Check your choices and try again." };
  const client = await createSupabaseServerClient(true);
  const { id, seats } = parsed.data;
  const result = await client?.rpc("submit_private_picks", { target_table: id, chosen_seats: seats });
  if (result?.data !== true) return { error: "Your requests couldn’t be sent. Refresh the page to check who’s available and whether Day 5 is still open." };
  revalidatePath("/dashboard/connections");
  return { saved: true };
}

export async function answerConnectionRequest(input: unknown) {
  const parsed = connectionAnswer.safeParse(input);
  if (!parsed.success) return { error: "Check your answer and try again." };
  const client = await createSupabaseServerClient(true);
  const { id, accept } = parsed.data;
  const result = await client?.rpc("answer_connection_request", { target_request: id, accept });
  if (!result || result.error || !result.data) return { error: "This request is no longer available. Refresh Connections to see your latest requests." };
  revalidatePath("/dashboard");
  revalidatePath("/dashboard/connections");
  return accept ? { connectionId: result.data } : { declined: true };
}

export async function loadPrivateMessages(id: string, before?: unknown) {
  const cursor = before === undefined ? undefined : privateFeedCursor.safeParse(before);
  if (!z.uuid().safeParse(id).success || cursor?.success === false) return { error: "Could not load these messages." };
  const client = await createSupabaseServerClient(true);
  if (!client) return { error: "Could not connect. Try again in a moment." };
  try {
    const scope = await client.rpc("my_live_connection_topic", { target_match: id });
    if (scope.error && scope.error.code !== "42501") return { error: "Could not verify access. Try again in a moment." };
    if (!scope.data) return { unavailable: true };
    return { feed: await readPrivateFeed(client, id, cursor?.data) };
  } catch {
    return { error: "Could not load these messages." };
  }
}

export async function sendPrivateMessage(input: unknown) {
  const parsed = privateMessage.safeParse(input);
  if (!parsed.success) return { error: "Enter a message between 1 and 2,000 characters." };
  const client = await createSupabaseServerClient(true);
  const { id, body, requestId } = parsed.data;
  const result = await client?.rpc("send_private_message", { target_match: id, message: body, client_request: requestId });
  if (result?.error?.code === "P0001") return { error: "Give the conversation a moment, then try again." };
  if (!result || (result.error && result.error.code !== "42501")) return { error: "Your message couldn’t be sent. Try again." };
  return result.data === true ? { sent: true } : { error: unavailable };
}

export async function endConnection(input: unknown) {
  const parsed = connectionSafety.safeParse(input);
  if (!parsed.success) return { error: "Check your selection and include a short reason when reporting." };
  const client = await createSupabaseServerClient(true);
  const { id, operation } = parsed.data;
  const result = await client?.rpc("close_connection", {
    target_match: id, operation, ...(operation === "report" ? { reason: parsed.data.reason } : {}),
  });
  if (result?.data !== true) return { error: "This action couldn’t be completed. Refresh Connections and try again." };
  revalidatePath("/dashboard");
  revalidatePath("/dashboard/connections");
  return { closed: true };
}
