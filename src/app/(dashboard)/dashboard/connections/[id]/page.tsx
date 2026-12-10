import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { MessageCircle } from "lucide-react";
import { ConnectionControls } from "@/components/connections/connection-controls";
import { ConnectionDate } from "@/components/connections/connections-list";
import { ProfileSummary, SharedOverlaps } from "@/components/connections/profile-summary";
import { MemberShell } from "@/components/layout/member-shell";
import { Button } from "@/components/ui/button";
import { requireMember } from "@/lib/auth/account";
import { readConnection } from "@/lib/connections/data";

export const metadata = { title: "Mutual connection" };

export default async function ConnectionPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  const { supabase } = await requireMember("dashboard");
  const connection = await readConnection(supabase, id);
  if (!connection) notFound();
  const other = connection.profiles.find((profile) => !profile.is_self);
  if (!other) notFound();
  return <MemberShell area="dashboard" active="connections">
    <div className="space-y-5">
      <Link className="text-sm font-semibold text-primary underline underline-offset-4" href="/dashboard/connections">Back to Connections</Link>
      <header className="rounded-3xl bg-primary p-6 text-primary-foreground sm:p-8">
        <p className="font-semibold text-honey">Connected <ConnectionDate date={connection.connected_at} /></p>
        <h1 className="mt-2 text-4xl text-primary-foreground sm:text-5xl">You found common ground.</h1>
        <p className="mt-3 leading-relaxed text-primary-foreground/90">You and {other.display_name} chose to keep talking. Take it at your own pace.</p>
      </header>
      <div className="grid gap-4 sm:grid-cols-2">
        {connection.profiles.map((profile) => <article key={String(profile.is_self)} className="rounded-2xl border border-border bg-card p-5">
          <ProfileSummary profile={profile} />
        </article>)}
      </div>
      <section className="space-y-3 rounded-2xl border border-border bg-card p-5">
        <h2 className="text-2xl">What you share</h2>
        <SharedOverlaps items={connection.shared_overlaps} />
        <Button asChild><Link href={`/dashboard/connections/${id}/chat`}><MessageCircle aria-hidden="true" /> Open private conversation</Link></Button>
      </section>
      <ConnectionControls id={id} name={other.display_name} />
    </div>
  </MemberShell>;
}
