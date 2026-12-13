import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { MemberShell } from "@/components/layout/member-shell";
import { MeetingPlanner } from "@/components/connections/meeting-planner";
import { requireMember } from "@/lib/auth/account";
import { readConnection } from "@/lib/connections/data";
import { rankMeeting, readMeetingItems } from "@/lib/ai/meeting";
import { meetingPreferences } from "@/lib/ai/meeting-schema";

export const metadata = { title: "Meeting planner" };

export default async function MeetingPage({ params, searchParams }: {
  params: Promise<{ id: string }>; searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  const { user, supabase } = await requireMember("dashboard");
  if (!(await readConnection(supabase, id))) notFound();
  const [ownProfile, proposal, meetingConsent, saved, query] = await Promise.all([
    supabase.from("profiles").select("current_city").eq("user_id", user.id).maybeSingle(),
    supabase.rpc("meeting_city", { connection: id }).maybeSingle(),
    supabase.rpc("my_ai_consent", { scope: "meeting_gemini" }),
    supabase.from("meeting_saved").select("item_id").eq("match_id", id),
    searchParams,
  ]);
  const city = proposal.data?.agreed || proposal.data?.mine || ownProfile.data?.current_city || "";
  const fields = ["city", "area", "activity", "intent", "budget", "timing"] as const;
  const input = Object.fromEntries(fields.map((field) => [field, typeof query[field] === "string" ? query[field] : undefined]));
  const proposed = meetingPreferences.safeParse({ ...input, city: input.city || city });
  const local = meetingPreferences.safeParse({ city });
  const prefs = proposed.success ? proposed.data : local.success ? local.data : meetingPreferences.parse({ city: "Bengaluru" });
  const items = await readMeetingItems(supabase, id, prefs);
  const rankings = items && await rankMeeting(supabase, user.id, id, prefs, items);
  return <MemberShell area="dashboard" active="connections">
    <Link className="text-sm font-semibold text-primary underline underline-offset-4" href={"/dashboard/connections/" + id + "/chat"}>Back to private chat</Link>
    <h1 className="mt-3 text-4xl">Make a plan</h1>
    <p className="my-3 text-muted">Find something you could do together. Reserve, book or share only when you’re ready.</p>
    {proposal.data?.agreed && <p className="mb-4 text-sm text-primary">You’ve both chosen {proposal.data.agreed}.</p>}
    <MeetingPlanner key={JSON.stringify(prefs)} connection={id} prefs={prefs} rankings={rankings} consent={Boolean(meetingConsent.data)}
      saved={saved.data?.map(({ item_id }) => item_id) ?? []} />
  </MemberShell>;
}
