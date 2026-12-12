import Link from "next/link";
import { redirect } from "next/navigation";
import { ExternalLink } from "lucide-react";
import { SectionHeading } from "@/components/layout/dashboard-panels";
import { MemberShell } from "@/components/layout/member-shell";
import { HostReviewForm } from "@/components/hosting/host-review-form";
import { HostingUnavailable } from "@/components/hosting/host-status";
import { EmptyState } from "@/components/ui/states";
import { isMissingHostingSchema } from "@/lib/hosting/schema";
import { checkAccess, getVerifiedUser } from "@/lib/auth/account";
import { eventDate } from "@/lib/commerce/offers";
import { signedProofs } from "@/lib/hosting/data";

export const metadata = { title: "Host verification queue" };
const filters = { pending: "Pending", approved: "Approved", rejected: "Rejected", all: "All" };
const size = 25;

function External({ href, children }: { href: string; children: React.ReactNode }) {
  return <a href={href} target="_blank" rel="noopener noreferrer nofollow" className="inline-flex items-center gap-1 break-all font-semibold text-primary underline underline-offset-4">
    {children}<ExternalLink className="size-3.5 shrink-0" aria-hidden="true" /><span className="sr-only">(opens in a new tab)</span>
  </a>;
}

export default async function HostQueue({ searchParams }: { searchParams: Promise<{ status?: string; page?: string }> }) {
  await checkAccess("admin");
  const current = await getVerifiedUser();
  if (!current) redirect("/login");
  const query = await searchParams;
  const status = typeof query.status === "string" && Object.hasOwn(filters, query.status) ? query.status : "pending";
  const number = Number(query.page);
  const page = Number.isSafeInteger(number) && number >= 1 && number <= 4000 ? number : 1;
  const { data, error } = await current.supabase.rpc("admin_host_applications", { status_filter: status, page_offset: (page - 1) * size });
  if (isMissingHostingSchema(error)) return <MemberShell area="admin" active="hosts">
    <SectionHeading title="Host verification" description="Review organisation and individual host requests." />
    <HostingUnavailable />
  </MemberShell>;
  if (error) throw new Error("Could not load host verification requests.");
  const items = await Promise.all(data.slice(0, size).map(async (item) => ({ item, proofs: await signedProofs(current.supabase, item.proof_paths) })));
  return <MemberShell area="admin" active="hosts">
    <SectionHeading title="Host verification" description="Review organisation and individual host requests. Check the work email domain, social link and past-event proof for organisations, and the event address for individuals." />
    <nav aria-label="Host request filters" className="mb-5 flex flex-wrap gap-2">
      {Object.entries(filters).map(([key, label]) => <Link key={key} href={`/admin/hosts?status=${key}`} aria-current={key === status ? "page" : undefined}
        className={`rounded-full border border-border px-4 py-2 text-sm font-semibold ${key === status ? "bg-primary text-primary-foreground" : "bg-card text-primary"}`}>{label}</Link>)}
    </nav>
    {items.length ? <ul className="space-y-3">
      {items.map(({ item, proofs }) => <li key={item.id} className="min-w-0 space-y-3 rounded-2xl border border-border bg-card p-5">
        <div className="flex flex-wrap justify-between gap-2">
          <h2 className="text-2xl">{item.display_name} <span className="text-base font-sans font-semibold text-muted">· {item.host_kind === "organisation" ? "Organisation" : "Individual"}</span></h2>
          <p className="text-sm text-muted">{filters[item.status as keyof typeof filters]} · submitted <time dateTime={item.submitted_at}>{eventDate.format(new Date(item.submitted_at))} IST</time></p>
        </div>
        <dl className="grid gap-x-6 gap-y-2 text-sm sm:grid-cols-[10rem_1fr]">
          <dt className="text-muted">Account email</dt><dd className="break-all">{item.email} <span className="text-muted">(confirmed)</span></dd>
          <dt className="text-muted">City</dt><dd>{item.city}</dd>
          {item.about && <><dt className="text-muted">About</dt><dd className="whitespace-pre-wrap">{item.about}</dd></>}
          {item.social_link && <><dt className="text-muted">Social link</dt><dd><External href={item.social_link}>{item.social_link}</External></dd></>}
          {item.address_line && <><dt className="text-muted">Event address</dt>
            <dd>{item.address_line}, {item.address_locality} {item.postal_code}{" "}
              <External href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${item.address_line}, ${item.address_locality} ${item.postal_code}`)}`}>Check on Maps</External></dd></>}
          {item.proof_links.length > 0 && <><dt className="text-muted">Proof links</dt>
            <dd><ul className="space-y-1">{item.proof_links.map((link) => <li key={link}><External href={link}>{link}</External></li>)}</ul></dd></>}
          {proofs.length > 0 && <><dt className="text-muted">Screenshots</dt>
            <dd><ul className="flex flex-wrap gap-3">{proofs.map((proof, index) => <li key={proof.path}>
              {proof.url ? <a href={proof.url} target="_blank" rel="noopener noreferrer" className="block">
                {/* eslint-disable-next-line @next/next/no-img-element -- short-lived signed URL */}
                <img src={proof.url} alt={`Proof screenshot ${index + 1} from ${item.display_name}`} className="h-28 w-40 rounded-lg border border-border object-cover" />
              </a> : <span className="text-muted">Screenshot unavailable</span>}
            </li>)}</ul></dd></>}
          {item.review_note && <><dt className="text-muted">Review note</dt><dd className="whitespace-pre-wrap">{item.review_note}</dd></>}
        </dl>
        <HostReviewForm key={item.updated_at} id={item.id} version={item.updated_at} status={item.status} />
      </li>)}
    </ul> : <EmptyState title="No requests in this view">Choose another status to see the rest of the queue.</EmptyState>}
    <nav aria-label="Host request pages" className="mt-4 flex gap-4 text-sm font-semibold text-primary">
      {page > 1 && <Link className="underline" href={`?status=${status}&page=${page - 1}`}>Previous page</Link>}
      {data.length > size && page < 4000 && <Link className="underline" href={`?status=${status}&page=${page + 1}`}>Next page</Link>}
    </nav>
  </MemberShell>;
}
