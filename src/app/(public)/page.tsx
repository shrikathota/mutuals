import Link from "next/link";
import { ArrowUpRight, CalendarDays, MessageCircleHeart, UsersRound } from "lucide-react";
import { Button } from "@/components/ui/button";

const steps = [
  { icon: UsersRound, title: "A Table for six", text: "Meet people who share something with you, from weekend interests to a hometown." },
  { icon: CalendarDays, title: "Five days together", text: "Get to know the group through conversation, polls, and daily prompts." },
  { icon: MessageCircleHeart, title: "Keep in touch", text: "Choose privately on Day 5. An individual chat opens when the interest and preferences are mutual." },
];

export default function Home() {
  return <main id="content">
    <section className="mx-auto grid max-w-6xl gap-10 px-5 py-14 sm:px-8 sm:py-20 lg:grid-cols-[1.25fr_0.75fr] lg:items-center lg:gap-16">
      <div>
        <h1 className="max-w-3xl text-5xl leading-[1.03] tracking-tight sm:text-7xl">Strangers with something in common.</h1>
        <p className="mt-6 max-w-lg text-lg leading-relaxed text-muted">Take a seat at a weekly Table and see where five days of conversation lead.</p>
        <Button asChild className="mt-8"><Link href="/register">Find your Table <ArrowUpRight aria-hidden="true" /></Link></Button>
        <p className="mt-4 text-sm text-muted">One free Table each week · Ages 18 and up</p>
      </div>
      <section aria-labelledby="how-it-works" className="rounded-3xl border border-border bg-card p-6 shadow-sm sm:p-8">
        <h2 id="how-it-works" className="mb-5 text-3xl">How Tables work</h2>
        <ul className="divide-y divide-border">
          {steps.map(({ icon: Icon, title, text }) => <li key={title} className="flex gap-4 py-4 last:pb-1">
            <div className="grid size-10 shrink-0 place-items-center rounded-full bg-honey/35 text-primary"><Icon className="size-5" aria-hidden="true" /></div>
            <div><h3 className="font-semibold text-primary">{title}</h3><p className="mt-1 text-sm leading-relaxed text-muted">{text}</p></div>
          </li>)}
        </ul>
      </section>
    </section>
  </main>;
}
