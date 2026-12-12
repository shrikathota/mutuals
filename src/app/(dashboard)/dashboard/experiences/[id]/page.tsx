import Link from "next/link";
import { CalendarDays, MapPin, UsersRound } from "lucide-react";
import { ExperienceTime, HostedBy, experienceCategory } from "@/components/experiences/experience-market";
import { InviteExperience } from "@/components/experiences/experience-invitations";
import { MemberShell } from "@/components/layout/member-shell";
import { Button } from "@/components/ui/button";
import { requireMember } from "@/lib/auth/account";
import { readExperience } from "@/lib/commerce/data";
import { money } from "@/lib/commerce/offers";

export const metadata = { title: "Experience details" };

export default async function ExperienceDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { supabase, user } = await requireMember("dashboard");
  const [experience, history, booking] = await Promise.all([
    readExperience(supabase, id),
    supabase.rpc("my_table_history"),
    supabase.from("bookings").select("status").eq("experience_id", id).eq("user_id", user.id).maybeSingle(),
  ]);
  if (history.error || booking.error) throw new Error("Could not load booking and Table status.");
  const tables = history.data.filter((table) => !table.left_at && ["active", "picking"].includes(table.phase));
  const upcoming = experience.is_upcoming;
  return <MemberShell area="dashboard" active="experiences">
    <Link href="/dashboard/experiences" className="text-sm font-semibold text-primary underline">Back to Experiences</Link>
    <header className="my-5 rounded-3xl bg-primary p-6 text-primary-foreground sm:p-9">
      <p className="text-sm font-semibold text-honey">{experienceCategory(experience.category)}{experience.is_demo && " · Demo event"}</p>
      <h1 className="mt-2 text-4xl text-primary-foreground sm:text-5xl">{experience.title}</h1>
      <p className="mt-3 max-w-xl leading-relaxed">{experience.description}</p>
    </header>
    <div className="grid gap-5 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
      <div className="space-y-5">
        <section className="space-y-3 rounded-2xl border border-border bg-card p-5">
          <h2 className="text-2xl">The plan</h2>
          <p className="flex items-start gap-2"><CalendarDays className="size-5 shrink-0 text-primary" aria-hidden="true" /><ExperienceTime startsAt={experience.starts_at} /></p>
          <p className="flex items-start gap-2"><MapPin className="size-5 shrink-0 text-primary" aria-hidden="true" />{experience.venue}, {experience.address ?? experience.city}</p>
          <p className="flex items-start gap-2"><UsersRound className="size-5 shrink-0 text-primary" aria-hidden="true" />{experience.available_slots} of {experience.capacity} places available</p>
          <p className="text-sm text-muted"><HostedBy name={experience.host_name} kind={experience.host_kind} /></p>
          {experience.is_demo && <p className="text-sm font-medium text-primary">The host, venue and event are fictional demo data.</p>}
        </section>
        <section className="space-y-3 rounded-2xl border border-border bg-card p-5">
          <h2 className="text-2xl">Cancellation and safety</h2>
          <p className="text-sm leading-relaxed">{experience.cancellation_policy}</p>
          <p className="text-sm leading-relaxed">{experience.safety_information}</p>
          <Link href="/guidelines#meeting-offline" className="text-sm font-semibold text-primary underline underline-offset-4">Read our offline safety guide</Link>
        </section>
      </div>
      <aside className="space-y-5">
        <section className="space-y-3 rounded-2xl border border-border bg-card p-5">
          <h2 className="text-2xl">{money(experience.price_paise)} per ticket</h2>
          <p className="text-sm text-muted">Simulated booking for one place.</p>
          {booking.data?.status === "simulated_confirmed" || booking.data?.status === "cancelled"
            ? <Button asChild variant="outline"><Link href="/dashboard/experiences/bookings">View booking history</Link></Button>
            : upcoming && (experience.available_slots > 0 || booking.data?.status === "pending")
              ? <Button asChild><Link href={`/dashboard/experiences/${id}/checkout`}>Review ticket</Link></Button>
              : <p className="text-sm font-medium text-primary">{upcoming ? "This experience is full." : "This experience has ended."}</p>}
        </section>
        {upcoming && <section className="space-y-3 rounded-2xl border border-border bg-card p-5">
          <h2 className="text-2xl">Go with your Table</h2>
          <p className="text-sm text-muted">Share it for discussion. Everyone decides for themselves and books their own place.</p>
          <InviteExperience experience={id} tables={tables} />
        </section>}
      </aside>
    </div>
  </MemberShell>;
}
