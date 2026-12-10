import Link from "next/link";
import type { ReactNode } from "react";
import { LayoutDashboard, LogOut, ShieldCheck, UserRound } from "lucide-react";
import { logout } from "@/lib/auth/actions";
import { Brand } from "./navbar";
import { Button } from "@/components/ui/button";

const sections = {
  onboarding: { href: "/onboarding", label: "Your profile", icon: UserRound },
  dashboard: { href: "/dashboard", label: "Your Table", icon: LayoutDashboard },
  admin: { href: "/admin", label: "Administration", icon: ShieldCheck },
};

function MemberNav({ area, mobile }: { area: keyof typeof sections; mobile?: boolean }) {
  const { href, label, icon: Icon } = sections[area];
  return <nav aria-label={mobile ? "Mobile member navigation" : "Member navigation"} className={mobile ? "flex items-center gap-2 md:hidden" : "hidden space-y-4 md:block"}>
    <Button variant="ghost" asChild><Link href={href} aria-current="page"><Icon aria-hidden="true" />{label}</Link></Button>
    <form action={logout}>
      <Button variant="ghost" type="submit"><LogOut aria-hidden="true" /> Sign out</Button>
    </form>
  </nav>;
}

export function MemberShell({ area, children }: { area: keyof typeof sections; children: ReactNode }) {
  return <>
    <header className="border-b border-border bg-card">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2 px-5 py-3 sm:px-8">
        <Brand />
        <MemberNav area={area} mobile />
      </div>
    </header>
    <div className="mx-auto max-w-6xl px-5 sm:px-8 md:grid md:min-h-[75vh] md:grid-cols-[12rem_1fr] md:gap-10">
      <aside className="hidden border-r border-border py-8 pr-6 md:block"><MemberNav area={area} /></aside>
      <main id="content" className="min-w-0 py-10 sm:py-14">{children}</main>
    </div>
  </>;
}
