import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { ConnectionControls } from "@/components/connections/connection-controls";
import { PrivateChat } from "@/components/connections/private-chat";
import { MemberShell } from "@/components/layout/member-shell";
import { requireMember } from "@/lib/auth/account";
import { readConnection, readPrivateFeed } from "@/lib/connections/data";

export const metadata = { title: "Private conversation" };

export default async function ConversationPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  const { supabase } = await requireMember("dashboard");
  const connection = await readConnection(supabase, id);
  const other = connection?.profiles.find((profile) => !profile.is_self);
  if (!other) notFound();
  const feed = await readPrivateFeed(supabase, id);
  return <MemberShell area="dashboard" active="connections">
    <div className="space-y-5">
      <Link href="/dashboard/connections" className="text-sm font-semibold text-primary underline underline-offset-4">Back to Connections</Link>
      <header className="space-y-2">
        <p className="text-sm font-semibold text-muted">Private conversation</p>
        <h1 className="wrap-break-word text-4xl">{other.display_name}</h1>
        <Link href={`/dashboard/connections/${id}`} className="text-sm font-semibold text-primary underline underline-offset-4">View your shared overlaps</Link>
      </header>
      <aside className="rounded-2xl border border-border bg-secondary p-4">
        <p className="font-semibold text-primary">Want to meet in person?</p>
        <p className="mt-1 text-sm text-muted">Explore places and experiences you can choose to share together.</p>
        <Link className="mt-2 inline-block text-sm font-semibold underline underline-offset-4" href={`/dashboard/connections/${id}/meeting`}>View meeting suggestions</Link>
      </aside>
      <PrivateChat key={id} id={id} initialFeed={feed} />
      <ConnectionControls id={id} name={other.display_name} />
    </div>
  </MemberShell>;
}
