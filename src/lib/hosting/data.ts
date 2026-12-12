import "server-only";
import { notFound } from "next/navigation";
import { z } from "zod";
import type { MemberClient } from "@/lib/profile/data";
import { proofBucket } from "@/lib/validation/hosting";
import { isMissingHostingSchema } from "./schema";

/** `ready` is false until the host-events migration is applied to this database. */
export async function readHostApplication(client: MemberClient, userId: string) {
  const { data, error } = await client.from("host_applications").select("*").eq("user_id", userId).maybeSingle();
  if (isMissingHostingSchema(error)) return { ready: false, application: null } as const;
  if (error) throw new Error("Could not load your host verification.");
  return { ready: true, application: data } as const;
}

export async function readHostedEvents(client: MemberClient) {
  const { data, error } = await client.rpc("my_hosted_events");
  if (isMissingHostingSchema(error)) return [];
  if (error) throw new Error("Could not load your events.");
  return data;
}

export async function readHostedEvent(client: MemberClient, id: string) {
  if (!z.uuid().safeParse(id).success) notFound();
  const [events, attendees] = await Promise.all([
    readHostedEvents(client),
    client.rpc("hosted_event_attendees", { target_experience: id }),
  ]);
  if (isMissingHostingSchema(attendees.error)) notFound();
  if (attendees.error) throw new Error("Could not load bookings for this event.");
  const event = events.find((item) => item.id === id);
  if (!event) notFound();
  return { event, attendees: attendees.data };
}

/** Short-lived signed links to private proof screenshots. RLS limits them to the owner and admins. */
export async function signedProofs(client: MemberClient, paths: string[]) {
  if (!paths.length) return [];
  const { data } = await client.storage.from(proofBucket).createSignedUrls(paths, 900);
  return paths.map((path) => ({ path, url: data?.find((item) => item.path === path)?.signedUrl ?? null }));
}
