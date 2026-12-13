import Link from "next/link";
import { documentVersion } from "@/lib/validation/profile";

export const metadata = { title: "Privacy policy" };

export default function Privacy() {
  return <main id="content" className="mx-auto max-w-3xl space-y-6 px-5 py-14 leading-relaxed sm:px-8">
    <h1 className="text-5xl">Privacy policy</h1>
    <p className="text-muted">Version {documentVersion}</p>
    <p>Mutuals uses your email to manage account access and your date of birth to check that you are 18 or older. Your photo, bio, background, interests, languages and preferences help create your profile and find relevant Tables.</p>
    <h2 className="text-2xl">What other members can see</h2>
    <p>Your email, date of birth, connection preferences and private choices stay private. People at your Table can see your display name and any optional pronouns or hometown you choose to share. An activity or language can appear in the Table’s summary when at least two members share it. A separate setting lets Google’s Gemini service use approved activity or language labels and aggregate counts when at least two members grant both permissions. A private connection is visible only to the two people involved.</p>
    <h2 className="text-2xl">A separate account and opt-in</h2>
    <p>Joining Mutuals is voluntary. Mutuals does not automatically create dating profiles from eLitmus recruitment data or access employer or recruitment portals. Joining requires a separate account and opt-in. Any proposal to reuse recruitment data would require fresh, explicit consent for that purpose.</p>
    <h2 className="text-2xl">What we store and how access works</h2>
    <p>We keep only the details needed for account access, matching, safety, and simulated bookings. Your profile photo sits in private storage. Authorized moderation staff can see a submitted report and the specific message you report. Member locations are represented by city or optionally shared hometown. Mutuals does not collect Aadhaar, contact lists, or payment credentials.</p>
    <h2 className="text-2xl">What you control</h2>
    <p>Tasha is optional. If you opt in, Google Gemini processes the content you deliberately submit to Tasha and limited context from the same assistant conversation. You can withdraw consent and delete that history. Account export includes your Tasha history. Meeting ranking has its own opt-in and sends only your selected meeting filters and anonymous inventory slots.</p>
    <p>Review your consent history and change optional sharing in Settings. You can download a copy of your own profile, settings, consent history and bookings. The export excludes other members’ messages, private picks and moderation evidence. You can request deletion or use the password-confirmed deletion workflow. It removes your account, profile and stored photo.</p>
    <p>Supabase provides authentication, the database and storage. With Table Host consent, Google Gemini may process approved shared labels and group counts. Withdrawal applies to future requests. Mutuals never supplies Table chat, private messages, reports or connection decisions to Gemini. All checkout is simulated.</p>
    <p>For questions about your data, visit <Link href="/contact" className="font-semibold underline">Contact</Link>.</p>
  </main>;
}
