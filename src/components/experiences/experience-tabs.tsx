import Link from "next/link";
import { CalendarDays, Utensils } from "lucide-react";
import { cn } from "@/lib/utils/cn";

const tabs = [
  { key: "events", href: "/dashboard/experiences", label: "Events", icon: CalendarDays },
  { key: "restaurants", href: "/dashboard/experiences/restaurants", label: "Restaurants & cafés", icon: Utensils },
] as const;

export function ExperienceTabs({ active }: { active: (typeof tabs)[number]["key"] }) {
  return <nav aria-label="Experiences sections" className="mb-5 flex w-fit max-w-full flex-wrap gap-1 rounded-full border border-border bg-card p-1">
    {tabs.map(({ key, href, label, icon: Icon }) => <Link key={key} href={href} aria-current={active === key ? "page" : undefined}
      className={cn("inline-flex min-h-11 items-center gap-2 rounded-full px-5 text-sm font-semibold transition-colors",
        active === key ? "bg-primary text-primary-foreground" : "text-primary hover:bg-secondary")}>
      <Icon className="size-4" aria-hidden="true" />{label}
    </Link>)}
  </nav>;
}
