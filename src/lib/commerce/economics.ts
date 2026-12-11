import { z } from "zod";
import { extraPassPrice } from "./offers";

export const percent = z.number().min(0).max(100);
const quantity = z.number().int().min(0).max(100_000_000);
export const scenario = z.object({
  audience: quantity, optIn: percent, active: percent, conversion: percent,
  ticketRupees: z.number().min(199).max(299), commission: percent, passes: quantity,
  fixedRupees: quantity, sponsorshipRupees: quantity, variableCostPercent: percent,
});
export type Scenario = z.infer<typeof scenario>;

export function simulatedRevenue(bookingPaise: number, passPaise: number, commission: number) {
  const commissionPaise = Math.round(bookingPaise * commission / 100);
  return { bookingPaise, passPaise, commissionPaise, platformPaise: commissionPaise + passPaise };
}

export function projectEconomics(input: Scenario) {
  const activeUsers = Math.round(input.audience * input.optIn * input.active / 10_000);
  const bookings = Math.round(activeUsers * input.conversion / 100);
  const ticketPaise = Math.round(input.ticketRupees * 100);
  const ticket = simulatedRevenue(bookings * ticketPaise, input.passes * extraPassPrice, input.commission);
  const sponsorshipPaise = input.sponsorshipRupees * 100;
  const platformPaise = ticket.platformPaise + sponsorshipPaise;
  const costRate = input.variableCostPercent / 100;
  const variablePaise = Math.round(platformPaise * costRate);
  const fixedPaise = input.fixedRupees * 100;
  const contributionPaise = platformPaise - variablePaise;
  const perBooking = ticketPaise * input.commission / 100 * (1 - costRate);
  const remaining = fixedPaise - (ticket.passPaise + sponsorshipPaise) * (1 - costRate);
  return { activeUsers, bookings, ...ticket, transactionPaise: ticket.bookingPaise + ticket.passPaise,
    sponsorshipPaise, platformPaise, contributionPaise,
    operatingCostsPaise: fixedPaise + variablePaise, profitPaise: contributionPaise - fixedPaise,
    breakEvenBookings: remaining <= 0 ? 0 : perBooking <= 0 ? null : Math.ceil(remaining / perBooking) };
}
