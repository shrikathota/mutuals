import type { ConnectionProfile } from "@/types/database";

export function ProfileSummary({ profile }: { profile: Omit<ConnectionProfile, "is_self"> & { is_self?: boolean } }) {
  return <div className="flex min-w-0 items-start gap-3">
    <span className="grid size-11 shrink-0 place-items-center rounded-full bg-secondary text-lg font-serif text-primary" aria-hidden="true">
      {Array.from(profile.display_name.trim())[0]?.toUpperCase() ?? "M"}
    </span>
    <div className="min-w-0">
      <h3 className="wrap-break-word text-lg font-semibold text-primary">{profile.display_name}{profile.is_self && <span className="ml-2 text-sm text-muted">(you)</span>}</h3>
      {(profile.pronouns || profile.hometown) && <p className="wrap-break-word text-sm text-muted">
        {[profile.pronouns, profile.hometown].filter(Boolean).join(" · ")}
      </p>}
      {profile.biography && <p className="mt-2 whitespace-pre-line wrap-break-word text-sm leading-relaxed">{profile.biography}</p>}
    </div>
  </div>;
}

export function SharedOverlaps({ items }: { items: string[] }) {
  return items.length ? <ul aria-label="Shared overlaps" className="flex flex-wrap gap-2">
    {items.map((item) => <li key={item} className="max-w-full rounded-full bg-secondary px-3 py-1 text-xs font-semibold wrap-break-word text-primary">{item}</li>)}
  </ul> : <p className="text-sm text-muted">Shared activities and languages appear when both people choose to share them.</p>;
}
