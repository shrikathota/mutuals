import Link from "next/link";
import { redirect } from "next/navigation";
import { MemberShell } from "@/components/layout/member-shell";
import { SectionHeading } from "@/components/layout/dashboard-panels";
import { ModerationForm } from "@/components/safety/moderation-form";
import { EmptyState } from "@/components/ui/states";
import { checkAccess, getVerifiedUser } from "@/lib/auth/account";
import { moderationStatuses, reportCategories } from "@/lib/validation/safety";
import { eventDate } from "@/lib/commerce/offers";

export const metadata = { title: "Moderation queue" };
const filters = { all: "All reports", ...moderationStatuses };
const size = 25;

export default async function Moderation({ searchParams }: { searchParams: Promise<{ status?: string; page?: string }> }) {
  await checkAccess("admin");
  const current = await getVerifiedUser();
  if (!current) redirect("/login");
  const query = await searchParams;
  const status = typeof query.status === "string" && Object.hasOwn(filters, query.status) ? query.status : "open";
  const number = Number(query.page);
  const page = Number.isSafeInteger(number) && number >= 1 && number <= 4000 ? number : 1;
  const { data, error } = await current.supabase.rpc("moderation_queue", { status_filter: status, page_offset: (page - 1) * size });
  if (error) throw new Error("Could not load the moderation queue.");
  return <MemberShell area="admin" active="moderation">
    <SectionHeading title="Moderation queue" description="Review reports and save private resolution notes. Only the reported message is shown when a report includes evidence." />
    <nav aria-label="Report status filters" className="mb-5 flex flex-wrap gap-2">
      {Object.entries(filters).map(([key, label]) => <Link key={key} href={`/admin/moderation?status=${key}`} aria-current={key === status ? "page" : undefined}
        className={`rounded-full border border-border px-4 py-2 text-sm font-semibold ${key === status ? "bg-primary text-primary-foreground" : "bg-card text-primary"}`}>{label}</Link>)}
    </nav>
    {data.length ? <ul className="space-y-3">
      {data.slice(0, size).map((report) => <li key={report.id} className="min-w-0 space-y-3 rounded-2xl border border-border bg-card p-5">
        <div className="flex flex-wrap justify-between gap-2">
          <h2 className="text-2xl">{reportCategories[report.category as keyof typeof reportCategories]} · {report.reported_name}</h2>
          <p className="text-sm text-muted">{report.source} · <time dateTime={report.created_at}>{eventDate.format(new Date(report.created_at))} IST</time></p>
        </div>
        <p className="whitespace-pre-wrap wrap-break-word">{report.reason}</p>
        {report.evidence && <details className="rounded-xl bg-secondary p-3 text-sm"><summary className="cursor-pointer font-semibold">View reported message</summary>
          <blockquote className="mt-2 whitespace-pre-wrap wrap-break-word">{report.evidence}</blockquote></details>}
        <ModerationForm key={report.updated_at} report={report} />
      </li>)}
    </ul> : <EmptyState title="No reports in this view">Choose another status to review the rest of the queue.</EmptyState>}
    <nav aria-label="Moderation pages" className="mt-4 flex gap-4 text-sm font-semibold text-primary">
      {page > 1 && <Link className="underline" href={`?status=${status}&page=${page - 1}`}>Previous page</Link>}
      {data.length > size && page < 4000 && <Link className="underline" href={`?status=${status}&page=${page + 1}`}>Next page</Link>}
    </nav>
  </MemberShell>;
}
