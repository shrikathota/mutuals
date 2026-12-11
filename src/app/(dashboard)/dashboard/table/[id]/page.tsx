import { MemberShell } from "@/components/layout/member-shell";
import { TableExperiencePlans } from "@/components/experiences/table-experience-plans";
import { TableOverview } from "@/components/tables/table-overview";
import { requireMember } from "@/lib/auth/account";
import { readTableOverview } from "@/lib/table/data";

export const metadata = { title: "Table of six" };

export default async function TableDetail({ params }: { params: Promise<{ id: string }> }) {
  const { supabase, user } = await requireMember("dashboard");
  const { id } = await params;
  const overview = await readTableOverview(supabase, id, user.id);
  return <MemberShell area="dashboard" active="table">
    <TableOverview overview={overview} />
    <div className="mt-5"><TableExperiencePlans client={supabase} id={id} /></div>
  </MemberShell>;
}
