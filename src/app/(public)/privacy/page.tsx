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
    <h2 className="text-2xl">What you control</h2>
    <p>Edit your profile and sharing preferences in Settings. Account deletion removes your account, profile, and stored profile photo. Mutuals uses Supabase to operate authentication, databases and photo storage. This MVP uses simulated checkout and collects no payment details or recruitment records.</p>
    <p>For questions about your data, visit <Link href="/contact" className="font-semibold underline">Contact</Link>.</p>
  </main>;
}
