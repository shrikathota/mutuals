import Link from "next/link";
import { LogOut } from "lucide-react";
import { MemberShell } from "@/components/layout/member-shell";
import { SectionHeading } from "@/components/layout/dashboard-panels";
import { MemberAction } from "@/components/layout/member-action";
import { DeleteAccountPanel, SettingsPanel } from "@/components/onboarding/settings-panel";
import { Button } from "@/components/ui/button";
import { AiConsentSettings } from "@/components/onboarding/ai-consent-settings";
import { requireMember } from "@/lib/auth/account";
import { logout } from "@/lib/auth/actions";
import { unblockMember } from "@/lib/profile/actions";
import { readSettings } from "@/lib/profile/data";

export const metadata = { title: "Settings" };

export default async function Settings() {
  const { supabase, user } = await requireMember("dashboard");
  const [settings, blocks, consents] = await Promise.all([readSettings(supabase, user.id), supabase.rpc("my_blocked_members"),
    supabase.from("consent_records").select("purpose,policy_version,granted,created_at").order("created_at", { ascending: false }).limit(12)]);
  if (blocks.error || consents.error) throw new Error("Could not load your privacy and safety settings.");
  const consentLabels: Record<string, string> = {
    terms: "Terms of use", privacy: "Privacy policy", table_overlap_sharing: "Table overlap sharing",
    gemini_overlap_processing: "Gemini overlap processing", recruitment_data_reuse: "Recruitment data reuse",
    tasha_gemini: "Tasha processing", meeting_gemini: "Meeting ranking",
  };
  const [tasha, meeting] = await Promise.all([
    supabase.rpc("my_ai_consent", { scope: "tasha_gemini" }), supabase.rpc("my_ai_consent", { scope: "meeting_gemini" }),
  ]);
  return <MemberShell area="dashboard" active="settings">
    <SectionHeading title="Settings" description="Manage what you share, the alerts you receive and access to your account." />
    <div className="max-w-3xl space-y-5">
      <section className="rounded-3xl border border-border bg-card p-6">
        <h2 className="text-2xl">Account access</h2>
        <p className="mt-3 break-all font-semibold">{user.email}</p>
        <p className="mt-1 text-sm text-muted">Email access confirmed. Mutuals has not verified your identity.</p>
        <form action={logout} className="mt-4"><Button type="submit" variant="outline"><LogOut aria-hidden="true" /> Sign out</Button></form>
      </section>
      <SettingsPanel initial={settings} />
      {!tasha.error && !meeting.error && <AiConsentSettings tasha={tasha.data} meeting={meeting.data} />}
      <section className="space-y-3 rounded-3xl border border-border bg-card p-6">
        <h2 className="text-2xl">Consent and account data</h2>
        <p className="text-sm text-muted">Optional sharing can be changed above. Your export includes the full recorded consent history.</p>
        {consents.data.length ? <details className="text-sm">
          <summary className="cursor-pointer font-semibold">Recent consent changes</summary>
          <ul className="mt-2 divide-y divide-border">{consents.data.map((entry) => <li key={`${entry.purpose}:${entry.created_at}`} className="py-2">
            {consentLabels[entry.purpose] ?? entry.purpose} · {entry.granted ? "Accepted" : "Withdrawn"} · v{entry.policy_version}
          </li>)}</ul>
        </details> : <p className="text-sm text-muted">No consent changes have been recorded for this account.</p>}
        <div className="flex flex-wrap gap-3">
          <Button variant="outline" asChild><a href="/api/account/export" download>Download account data</a></Button>
          <Button variant="ghost" asChild><Link href="/privacy">Privacy policy</Link></Button>
        </div>
      </section>
      <section className="rounded-3xl border border-border bg-card p-6">
        <h2 className="text-2xl">Blocked members</h2>
        {blocks.data.length ? <ul className="mt-2 divide-y divide-border">
          {blocks.data.map((block) => <li key={block.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
            <span className="font-semibold">{block.display_name}</span>
            <MemberAction action={unblockMember.bind(null, block.id)} label={`Unblock ${block.display_name}`} variant="ghost" />
          </li>)}
        </ul> : <p className="mt-2 text-sm text-muted">You haven’t blocked anyone.</p>}
      </section>
      <DeleteAccountPanel available={Boolean(process.env.SUPABASE_SERVICE_ROLE_KEY)}
        synthetic={Boolean(user.email?.endsWith("@mutuals-demo.example"))} />
    </div>
  </MemberShell>;
}
