import "server-only";
import { z } from "zod";
import type { MemberClient } from "@/lib/profile/data";
import { percent, scenario } from "./economics";

const count = z.number().int().nonnegative();
const points = z.array(z.object({ name: z.string(), value: count }));
const metricsSchema = z.object({
  demo: z.boolean(), registered: count, completed: count, weeklyActive: count, queueCycle: z.iso.date(), queueSize: count,
  cities: points, acquisition: points, tables: count, seats: count, participated: count, messages: count,
  matches: count, bookings: count, bookingPaise: count, passPaise: count, funnel: points,
});
export type Metrics = z.infer<typeof metricsSchema>;

export async function readBusinessMetrics(client: MemberClient) {
  const { data, error } = await client.rpc("admin_business_metrics");
  if (error) throw new Error("Could not load the business dashboard.");
  return metricsSchema.parse(data);
}

function assumption(raw: string | undefined, validator: z.ZodNumber, fallback: number) {
  const parsed = validator.safeParse(raw?.trim() ? Number(raw) : undefined);
  return parsed.success ? parsed.data : fallback;
}

export function businessAssumptions() {
  return {
    audience: 1000, optIn: 20, active: 50, conversion: 10, passes: 10, ticketRupees: 249,
    commission: assumption(process.env.MUTUALS_COMMISSION_PERCENT, percent, 20),
    fixedRupees: assumption(process.env.MUTUALS_MONTHLY_OPERATING_RUPEES, scenario.shape.fixedRupees, 15000),
    sponsorshipRupees: assumption(process.env.MUTUALS_MONTHLY_SPONSORSHIP_RUPEES, scenario.shape.sponsorshipRupees, 0),
    variableCostPercent: assumption(process.env.MUTUALS_VARIABLE_COST_PERCENT, percent, 5),
  };
}
