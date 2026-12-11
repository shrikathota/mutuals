import Link from "next/link";
import { ShieldCheck } from "lucide-react";
import { documentVersion } from "@/lib/validation/profile";

export const metadata = { title: "Community guidelines" };

export default function Guidelines() {
  return <main id="content" className="mx-auto max-w-3xl space-y-6 px-5 py-10 sm:px-8 sm:py-14">
    <header className="rounded-3xl bg-primary p-6 text-primary-foreground sm:p-8">
      <ShieldCheck className="mb-3 size-6 text-honey" aria-hidden="true" />
      <h1 className="text-4xl text-primary-foreground sm:text-5xl">Community guidelines</h1>
      <p className="mt-3">Make space for other people’s boundaries, choices and privacy.</p>
    </header>
    <p className="text-sm text-muted">Version {documentVersion}</p>
    <div className="space-y-6 leading-relaxed">
      <section className="space-y-2">
        <h2 className="text-2xl">At the Table</h2>
        <p>Mutuals is for adults 18 and older. Be honest about who you are. Respect a member’s decision to leave, decline an invitation, or stop talking. Keep screenshots and private details out of other groups. Harassment, threats, hateful or unwanted sexual content, impersonation and spam are prohibited.</p>
      </section>
      <section className="space-y-2">
        <h2 className="text-2xl">When a boundary is crossed</h2>
        <p>Report a member from the Table or Connections, or use Report message on a specific message. Block someone to prevent future matching and private contact. You can leave a Table or unmatch at any time. A private report is handled by moderation staff. For help with the app, use <Link href="/contact" className="font-semibold underline">Contact</Link>.</p>
      </section>
      <section id="meeting-offline" className="space-y-2 scroll-mt-6">
        <h2 className="text-2xl">Meeting offline</h2>
        <ul className="list-disc space-y-2 pl-5">
          <li>Choose a busy public venue for a first meeting. Arrange your own transport and tell someone you trust where you will be.</li>
          <li>Keep your home address and financial details private. Leave whenever you feel uncomfortable.</li>
          <li>In immediate danger, contact local emergency services. In-app reports reach moderation staff.</li>
        </ul>
        <p>Venues and events marked as demo are fictional.</p>
      </section>
    </div>
  </main>;
}
