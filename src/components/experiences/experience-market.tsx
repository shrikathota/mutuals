import Link from "next/link";
import { BadgeCheck, BookOpen, CalendarDays, Code2, Coffee, Dumbbell, Footprints, Gamepad2, Languages, MapPin, Music, Palette, UsersRound, Utensils } from "lucide-react";
import { categories, eventDate, money } from "@/lib/commerce/offers";
import type { Experience } from "@/types/database";

const appearance = {
  coffee: [Coffee, "bg-[#f0dfca]"], board_games: [Gamepad2, "bg-[#dfe8d9]"],
  badminton: [Dumbbell, "bg-[#dce7ea]"], pottery: [Palette, "bg-[#f0dcd2]"],
  books: [BookOpen, "bg-[#ede1cc]"], walks: [Footprints, "bg-[#dce9dd]"],
  tech: [Code2, "bg-[#e7e2ee]"], language_roots: [Languages, "bg-[#f3e4ca]"],
  running: [Footprints, "bg-[#dce9dd]"], fitness: [Dumbbell, "bg-[#dce7ea]"], food: [Utensils, "bg-[#f0dfca]"],
  music: [Music, "bg-[#e7e2ee]"], arts: [Palette, "bg-[#f0dcd2]"], community: [UsersRound, "bg-[#ede1cc]"],
} as const;

export function experienceCategory(key: string) {
  return categories[key as keyof typeof categories] ?? "Group experience";
}

export function HostedBy({ name, kind }: { name: string; kind: Experience["host_kind"] }) {
  return <span className="inline-flex flex-wrap items-center gap-1">
    Hosted by <span className="font-semibold text-primary">{name}</span>
    {kind && <span className="inline-flex items-center gap-0.5 text-xs font-semibold text-primary">
      <BadgeCheck className="size-3.5" aria-hidden="true" />{kind === "organisation" ? "Verified organisation" : "Verified host"}</span>}
  </span>;
}

export function ExperienceTime({ startsAt }: { startsAt: string }) {
  return <time dateTime={startsAt}>{eventDate.format(new Date(startsAt))} IST</time>;
}

export function ExperienceGrid({ items }: { items: Experience[] }) {
  return <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
    {items.map((item) => {
      const [Icon, tint] = appearance[item.category as keyof typeof appearance] ?? [CalendarDays, "bg-secondary"];
      return <li key={item.id} className="flex flex-col overflow-hidden rounded-3xl border border-border bg-card">
        <div className={`flex items-center justify-between gap-3 px-5 py-4 text-primary ${tint}`}>
          <span className="flex items-center gap-2 text-sm font-semibold"><Icon className="size-4 shrink-0" aria-hidden="true" />{experienceCategory(item.category)}</span>
          {item.is_demo && <span className="text-xs font-medium">Demo event</span>}
        </div>
        <div className="flex flex-1 flex-col space-y-3 p-5">
          <h2 className="text-2xl"><Link className="underline-offset-4 hover:underline" href={`/dashboard/experiences/${item.id}`}>{item.title}</Link></h2>
          <p className="flex items-center gap-2 text-sm text-muted"><MapPin className="size-4 shrink-0" aria-hidden="true" />{item.venue}, {item.city}</p>
          <p className="text-sm font-semibold text-primary"><ExperienceTime startsAt={item.starts_at} /></p>
          <p className="text-sm text-muted"><HostedBy name={item.host_name} kind={item.host_kind} /></p>
          <p className="flex-1 text-sm leading-relaxed text-muted">{item.description}</p>
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3 text-sm">
            <span className="font-semibold text-primary">{money(item.price_paise)} <span className="font-normal text-muted">simulated</span></span>
            <span className="text-muted">{item.available_slots ? `${item.available_slots} of ${item.capacity} places open` : "Fully booked"}</span>
          </div>
        </div>
      </li>;
    })}
  </ul>;
}
