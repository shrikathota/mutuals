import "server-only";
import { createHash } from "node:crypto";
import type { MemberClient } from "@/lib/profile/data";
import { createSupabaseServiceClient } from "@/lib/supabase/service";
import { candidateOrder, shortlist, type MeetingPreferences } from "./meeting-schema";

import { meetingGemini } from "./meeting-provider";

export async function readMeetingItems(client: MemberClient, connection: string, prefs: MeetingPreferences) {
  const { data, error } = await client.rpc("meeting_inventory", {
    target_match: connection, chosen_city: prefs.city, weekend_only: prefs.timing === "weekend",
  });
  if (error) return null;
  return shortlist(data, prefs);
}

function fingerprint(items: NonNullable<Awaited<ReturnType<typeof readMeetingItems>>>, prefs: MeetingPreferences) {
  return createHash("sha256").update(JSON.stringify({ prefs, items: items.map(({ id, price_paise, starts_at }) => [id, price_paise, starts_at]) })).digest("hex");
}

export async function rankMeeting(client: MemberClient, user: string, connection: string, prefs: MeetingPreferences,
  items: NonNullable<Awaited<ReturnType<typeof readMeetingItems>>>, requestGemini = false) {
  const first = items.slice(0, 12);
  if (first.length < 2) return { items, source: "Local suggestions" };
  const lookup = fingerprint(first, prefs);
  const cached = await client.rpc("cached_meeting_rank", { connection, lookup });
  const cachedOrder = candidateOrder(cached.data, first.length);
  if (cachedOrder.success) return { items: [...cachedOrder.data.map((slot) => first[slot - 1]), ...items.slice(12)], source: "Cached Gemini ranking" };
  const generate = requestGemini ? meetingGemini() : null;
  const service = generate ? createSupabaseServiceClient() : null;
  if (!service || !generate) return { items, source: "Local suggestions" };
  const claim = await service.rpc("claim_meeting_rank", { actor: user, connection, fingerprint: lookup });
  if (!claim.data) return { items, source: "Local suggestions" };
  try {
    const order = await generate(first, prefs);
    if (!order) return { items, source: "Local suggestions" };
    const saved = await service.rpc("finish_meeting_rank", { actor: user, token: claim.data, result: order });
    if (saved.data) return { items: [...order.map((slot) => first[slot - 1]), ...items.slice(12)], source: "Gemini ranking" };
  } catch {
    // A provider error never changes listed inventory or reveals provider request details.
  }
  return { items, source: "Local suggestions" };
}
