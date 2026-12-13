"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getVerifiedUser } from "@/lib/auth/account";
import { meetingDetail, meetingPreferences } from "./meeting-schema";
import { rankMeeting, readMeetingItems } from "./meeting";

const command = z.object({
  connection: z.uuid(), preferences: meetingPreferences, item: z.uuid().optional(),
  operation: z.enum(["rank", "save", "remove", "share", "city"]), key: z.uuid().optional(),
});

export async function updateMeeting(input: unknown) {
  const parsed = command.safeParse(input);
  const current = await getVerifiedUser();
  const error = "Could not update meeting suggestions. Check that the connection is still available.";
  if (!parsed.success || !current) return { error };
  const { connection, preferences, item, operation, key } = parsed.data;
  const client = current.supabase;
  if (operation === "city") {
    const result = await client.rpc("meeting_city", { connection, proposal: preferences.city });
    if (result.error || !result.data?.length) return { error };
  } else if (operation === "rank") {
    const items = await readMeetingItems(client, connection, preferences);
    if (!items) return { error };
    const ranked = await rankMeeting(client, current.user.id, connection, preferences, items, true);
    const access = await client.rpc("my_live_connection_topic", { target_match: connection });
    if (!access.data) return { error };
    revalidatePath("/dashboard/connections/" + connection + "/meeting");
    return ranked;
  } else if (item && (operation === "save" || operation === "remove")) {
    const result = await client.rpc("save_meeting_item", {
      target_match: connection, chosen_city: preferences.city, target_item: item, save: operation === "save",
    });
    if (!result.data) return { error };
  } else if (item && key && operation === "share") {
    const found = (await readMeetingItems(client, connection, preferences))?.find(({ id }) => id === item);
    if (!found) return { error: "This suggestion is no longer available." };
    const result = await client.rpc("send_private_message", {
      target_match: connection, message: "What do you think of " + found.title + "? " + meetingDetail(found), client_request: key,
    });
    if (!result.data) return { error };
  } else return { error };
  revalidatePath("/dashboard/connections/" + connection + "/meeting");
  return {};
}

export async function dismissMeetingNotice(id: string) {
  const current = await getVerifiedUser();
  if (!current || !z.uuid().safeParse(id).success) return { error: "Could not dismiss this suggestion." };
  const result = await current.supabase.rpc("dismiss_meeting_notice", { notice: id });
  if (!result.data) return { error: "Could not dismiss this suggestion." };
  revalidatePath("/dashboard");
  return {};
}
