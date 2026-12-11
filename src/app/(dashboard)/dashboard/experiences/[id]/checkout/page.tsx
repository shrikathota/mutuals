import Link from "next/link";
import { redirect } from "next/navigation";
import { CommerceCheckout } from "@/components/experiences/commerce-checkout";
import { ExperienceTime } from "@/components/experiences/experience-market";
import { MemberShell } from "@/components/layout/member-shell";
import { requireMember } from "@/lib/auth/account";
import { readExperience } from "@/lib/commerce/data";

export const metadata = { title: "Review experience ticket" };

export default async function Checkout({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { supabase, user } = await requireMember("dashboard");
  const experience = await readExperience(supabase, id);
  const booking = await supabase.from("bookings").select("status,price_paise").eq("experience_id", id).eq("user_id", user.id).maybeSingle();
  if (booking.error) throw new Error("Could not check your booking.");
  if (booking.data && booking.data.status !== "pending") redirect("/dashboard/experiences/bookings");
  return <MemberShell area="dashboard" active="experiences">
    <Link href={`/dashboard/experiences/${id}`} className="text-sm font-semibold text-primary underline">Back to experience</Link>
    <section className="mt-5 max-w-2xl space-y-4 rounded-3xl border border-border bg-card p-6 sm:p-8">
      <h1 className="text-4xl">Review your ticket</h1>
      <div><h2 className="text-xl">{experience.title}</h2>
        <p className="text-sm text-muted">{experience.venue}, {experience.city} · <ExperienceTime startsAt={experience.starts_at} />{experience.is_demo && " · Fictional demo event"}</p>
      </div>
      {(experience.available_slots || booking.data?.status === "pending") && experience.is_upcoming
        ? <CommerceCheckout offer={{ kind: "ticket", id, price: booking.data?.price_paise ?? experience.price_paise }} />
        : <p className="text-muted">This event has ended or no places are available.</p>}
    </section>
  </MemberShell>;
}
