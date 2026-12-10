import { documentVersion } from "@/lib/validation/profile";

export const metadata = { title: "Terms and community guidelines" };

export default function Terms() {
  return <main id="content" className="mx-auto max-w-3xl space-y-6 px-5 py-14 leading-relaxed sm:px-8">
    <h1 className="text-5xl">Terms and community guidelines</h1>
    <p className="text-muted">Version {documentVersion}</p>
    <p>Mutuals is for people aged 18 and older. Use your own account and share information and photos you have permission to use. Email verification confirms access to an inbox.</p>
    <h2 className="text-2xl">Make room for other people</h2>
    <ul className="list-disc space-y-2 pl-5">
      <li>Respect boundaries and let people choose whether they want to continue a conversation.</li>
      <li>Keep other members’ personal information and conversations private.</li>
      <li>Harassment, threats, impersonation, hate, spam and pressure to meet are prohibited.</li>
    </ul>
    <h2 className="text-2xl">Tables and experiences</h2>
    <p>One Table per weekly cycle is free, subject to an eligible seat. Experiences may have limited capacity. Any checkout offered in the MVP is simulated.</p>
  </main>;
}
