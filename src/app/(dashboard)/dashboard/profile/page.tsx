import Link from "next/link";
import { MemberShell } from "@/components/layout/member-shell";
import { SectionHeading, Tags } from "@/components/layout/dashboard-panels";
import { ProfilePhoto } from "@/components/onboarding/profile-editor";
import { Button } from "@/components/ui/button";
import { requireMember } from "@/lib/auth/account";
import { readProfile } from "@/lib/profile/data";
import { ageAt, intentions } from "@/lib/validation/profile";

export const metadata = { title: "Profile" };

export default async function Profile({ searchParams }: { searchParams: Promise<{ saved?: string }> }) {
  const { supabase, user } = await requireMember("dashboard");
  const { values, photoUrl, age, languages } = await readProfile(supabase, user.id);
  const { saved } = await searchParams;
  const displayAge = values.birthDate ? ageAt(values.birthDate) : age;
  return <MemberShell area="dashboard" active="profile">
    <SectionHeading title="Your profile" description="Keep the details that help us find a good Table for you up to date." />
    {saved === "1" && <p role="status" className="mb-4 rounded-xl bg-secondary px-4 py-3 text-sm text-primary">Profile changes saved.</p>}
    <section className="rounded-3xl border border-border bg-card p-6 sm:p-8">
      <div className="flex flex-wrap items-center justify-between gap-5">
        <div className="flex min-w-0 items-center gap-4">
          <ProfilePhoto url={photoUrl} name={values.name} />
          <div className="min-w-0">
            <h2 className="wrap-break-word text-3xl">{values.name}{displayAge !== null && `, ${displayAge}`}</h2>
            <p className="mt-1 text-muted">{[values.gender, values.pronouns, values.city].filter(Boolean).join(" · ")}</p>
          </div>
        </div>
        <Button asChild variant="outline"><Link href="/dashboard/profile/edit">Edit profile</Link></Button>
      </div>
      <p className="mt-6 max-w-xl whitespace-pre-wrap wrap-break-word leading-relaxed">{values.bio}</p>
      <div className="mt-6 grid gap-6 border-t border-border pt-6 sm:grid-cols-2">
        <div><h3 className="mb-2 font-semibold text-primary">Your roots</h3>
          <p className="text-sm leading-relaxed text-muted">{[values.hometown, values.college, values.graduationYear, values.domain, ...languages].filter(Boolean).join(" · ")}</p></div>
        <div><h3 className="mb-2 font-semibold text-primary">Your intentions</h3>
          <p className="text-sm leading-relaxed text-muted">{values.intention ? intentions[values.intention] : "Choose an intention when you edit your profile."}
            {values.intention && ` · Ages ${values.minimumAge}–${values.maximumAge}`}</p></div>
        <div className="sm:col-span-2"><h3 className="mb-2 font-semibold text-primary">Your weekend</h3><Tags items={values.interests} /></div>
      </div>
    </section>
  </MemberShell>;
}
