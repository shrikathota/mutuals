import Link from "next/link";
import { Clock, Coffee, MapPin, Utensils } from "lucide-react";
import { money } from "@/lib/commerce/offers";
import { diningDiscountPercent } from "@/lib/dining/rates";
import type { Restaurant } from "@/types/database";

export function kindLabel(kind: Restaurant["kind"]) {
  return kind === "cafe" ? "Café" : "Restaurant";
}

const clock = (value: string) => {
  const [hour, minute] = value.split(":").map(Number);
  return `${hour % 12 || 12}${minute ? `:${String(minute).padStart(2, "0")}` : ""} ${hour < 12 ? "am" : "pm"}`;
};

export function OpeningHours({ opensAt, closesAt }: { opensAt: string; closesAt: string }) {
  return <>{clock(opensAt)} – {clock(closesAt)}</>;
}

export function RestaurantGrid({ items }: { items: Restaurant[] }) {
  return <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
    {items.map((item) => {
      const Icon = item.kind === "cafe" ? Coffee : Utensils;
      return <li key={item.id} className="flex flex-col overflow-hidden rounded-3xl border border-border bg-card">
        <div className={`flex items-center justify-between gap-3 px-5 py-4 text-primary ${item.kind === "cafe" ? "bg-[#f0dfca]" : "bg-[#f0dcd2]"}`}>
          <span className="flex items-center gap-2 text-sm font-semibold"><Icon className="size-4 shrink-0" aria-hidden="true" />{kindLabel(item.kind)}</span>
          {item.is_demo && <span className="text-xs font-medium">Demo venue</span>}
        </div>
        <div className="flex flex-1 flex-col space-y-3 p-5">
          <h2 className="text-2xl"><Link className="underline-offset-4 hover:underline" href={`/dashboard/experiences/restaurants/${item.id}`}>{item.name}</Link></h2>
          <p className="text-sm font-semibold text-primary">{item.cuisine}</p>
          <p className="flex items-center gap-2 text-sm text-muted"><MapPin className="size-4 shrink-0" aria-hidden="true" />{item.area}, {item.city}</p>
          <p className="flex items-center gap-2 text-sm text-muted"><Clock className="size-4 shrink-0" aria-hidden="true" /><OpeningHours opensAt={item.opens_at} closesAt={item.closes_at} /></p>
          <p className="flex-1 text-sm leading-relaxed text-muted">{item.description}</p>
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3 text-sm">
            <span className="text-muted">{money(item.cost_for_two_paise)} for two</span>
            <span className="rounded-full bg-secondary px-3 py-1 font-semibold text-primary">{diningDiscountPercent}% off with Mutuals</span>
          </div>
        </div>
      </li>;
    })}
  </ul>;
}
