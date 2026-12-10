import "server-only";
import { createHash } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { AccountDatabase, AllocationInput } from "@/types/database";
import { formTables, type Candidate } from "./group";

const names = ["The Corner Table", "The Open Window", "The Good Company Table", "The Roundabout",
  "The Sunday Corner", "The Shared Shelf", "The Green Room", "The First Hello"];
const pageSize = 250;

function fromQueue(row: AllocationInput): Candidate & { fingerprint: string } {
  return {
    id: row.user_id, city: row.market, joinedAt: row.joined_at, modes: row.modes, excludedIds: row.excluded_ids,
    hometown: row.hometown, interests: row.interests, languages: row.languages,
    graduationYear: row.graduation_year, domain: row.domain, fingerprint: row.fingerprint,
  };
}

function tableName(ids: string[]) {
  const hash = createHash("sha256").update([...ids].sort().join(":")).digest();
  return names[hash[0] % names.length];
}

export async function runTableAllocation(client: SupabaseClient<AccountDatabase>) {
  const { data: advanced, error: lifecycleError } = await client.rpc("advance_table_lifecycle");
  if (lifecycleError) throw new Error("Lifecycle update failed");
  const { data: cycle, error: cycleError } = await client.rpc("current_table_cycle").single();
  if (cycleError) throw new Error("Could not read current cycle");

  const queued: AllocationInput[] = [];
  for (let offset = 0; ; offset += pageSize) {
    const { data, error } = await client.rpc("table_allocation_candidates", { target_cycle: cycle.cycle_start })
      .order("joined_at").order("user_id")
      .range(offset, offset + pageSize - 1);
    if (error) throw new Error("Could not read eligible queue");
    queued.push(...data);
    if (data.length < pageSize) break;
  }

  // A concurrent run may remove candidates between pages; de-duplicate the snapshot.
  const unique = new Map(queued.map((row) => [row.user_id, row]));
  const { groups, unmatched } = formTables([...unique.values()].map(fromQueue));
  let committed = 0;
  let deferred = 0;
  for (const group of groups) {
    const members = group.map(({ id }) => id);
    const result = await client.rpc("allocate_weekly_table", {
      target_cycle: cycle.cycle_start, target_market: group[0].city, members,
      fingerprints: group.map(({ fingerprint }) => fingerprint), table_name: tableName(members),
    });
    if (result.error) throw new Error("Table transaction failed");
    if (result.data) committed++;
    else deferred += members.length;
  }
  return { advanced, committed, unmatched: unmatched.length + deferred };
}
