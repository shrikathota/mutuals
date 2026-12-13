import Link from "next/link";
import type { ReactNode } from "react";
import { BadgeCheck, CalendarDays, CalendarPlus, FlaskConical, HeartHandshake, House, LogOut, Megaphone, Settings2, ShieldCheck, Sparkles, UserRound, UsersRound } from "lucide-react";
import { logout } from "@/lib/auth/actions";
import { cn } from "@/lib/utils/cn";
import { Brand } from "./navbar";
import { Button } from "@/components/ui/button";

const dashboard = [
  { key: "home", href: "/dashboard", label: "Home", icon: House },
  { key: "table", href: "/dashboard/table", label: "My Table", icon: UsersRound },
  { key: "connections", href: "/dashboard/connections", label: "Connections", icon: HeartHandshake },
  { key: "tasha", href: "/dashboard/tasha", label: "Tasha", icon: Sparkles },
  { key: "experiences", href: "/dashboard/experiences", label: "Experiences", icon: CalendarDays },
  { key: "hosting", href: "/host", label: "Hosting", icon: Megaphone },
  { key: "profile", href: "/dashboard/profile", label: "Profile", icon: UserRound },
  { key: "settings", href: "/dashboard/settings", label: "Settings", icon: Settings2 },
] as const;
const hostOnly = [
  { key: "hosting", href: "/host", label: "Hosting", icon: Megaphone },
  { key: "new-event", href: "/host/events/new", label: "New event", icon: CalendarPlus },
  { key: "verification", href: "/host/apply", label: "Verification", icon: BadgeCheck },
] as const;
export type DashboardSection = (typeof dashboard)[number]["key"] | (typeof hostOnly)[number]["key"] | "moderation" | "hosts" | "ai-lab";
type Area = "onboarding" | "dashboard" | "admin" | "host";

function MemberNav({ area, active, mobile }: { area: Area; active?: DashboardSection; mobile?: boolean }) {
  const links = area === "dashboard" ? dashboard : area === "host" ? hostOnly : area === "admin" ? [
    { key: "admin", href: "/admin", label: "Business", icon: ShieldCheck },
    { key: "hosts", href: "/admin/hosts", label: "Host reviews", icon: BadgeCheck },
    { key: "moderation", href: "/admin/moderation", label: "Moderation", icon: ShieldCheck },
    ...(process.env.MUTUALS_DEMO_MODE === "true" ? [{ key: "ai-lab", href: "/admin/ai-lab", label: "AI lab", icon: FlaskConical }] : []),
  ] : [{ key: "onboarding", href: "/onboarding", label: "Your profile", icon: UserRound }];
  return <nav aria-label={mobile ? "Mobile member navigation" : "Member navigation"}
    className={mobile ? "flex items-center gap-1 overflow-x-auto px-4 py-2 md:hidden" : "hidden space-y-2 md:block"}>
    {links.map(({ key, href, label, icon: Icon }) => {
      const selected = key === (active ?? area);
      return <Link key={key} href={href} aria-current={selected ? "page" : undefined}
        className={cn("flex min-h-11 shrink-0 items-center gap-2 whitespace-nowrap rounded-xl px-3 text-sm font-semibold text-primary hover:bg-secondary",
          selected && "bg-secondary")}>
        <Icon className="size-4" aria-hidden="true" />{label}
      </Link>;
    })}
    {area !== "dashboard" && !mobile && <form action={logout}>
      <Button variant="ghost" type="submit"><LogOut aria-hidden="true" /> Sign out</Button>
    </form>}
  </nav>;
}

export function MemberShell({ area, active, children }: { area: Area; active?: DashboardSection; children: ReactNode }) {
  return <>
    <header className="border-b border-border bg-card">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2 px-5 py-3 sm:px-8">
        <Brand />
        <div className="flex flex-wrap items-center gap-3 text-sm font-semibold text-primary">
          <Link href="/guidelines" className="underline underline-offset-4">Safety</Link>
        </div>
        {area !== "dashboard" && <form action={logout} className="md:hidden">
          <Button variant="ghost" type="submit"><LogOut aria-hidden="true" /> Sign out</Button>
        </form>}
      </div>
      <MemberNav area={area} active={active} mobile />
    </header>
    <div className="mx-auto max-w-6xl px-5 sm:px-8 md:grid md:min-h-[75vh] md:grid-cols-[10.5rem_1fr] md:gap-8">
      <aside className="hidden border-r border-border py-8 pr-4 md:block"><MemberNav area={area} active={active} /></aside>
      <main id="content" className="min-w-0 py-8 sm:py-12">{children}</main>
    </div>
  </>;
}
