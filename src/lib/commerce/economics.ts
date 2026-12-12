import { z } from "zod";
import { hostFee } from "@/lib/hosting/fees";
import { ticketRange } from "./offers";

export const percent = z.number().min(0).max(100);
const quantity = z.number().int().min(0).max(100_000_000);
export const scenario = z.object({
  audience: quantity, optIn: percent, active: percent, conversion: percent,
  ticketRupees: z.number().min(ticketRange.minimum / 100).max(ticketRange.maximum / 100), hostFeePercent: percent,
  fixedRupees: quantity, sponsorshipRupees: quantity, variableCostPercent: percent,
});
export type Scenario = z.infer<typeof scenario>;

/** Host-fee revenue model: Mutuals keeps a share of tickets actually sold; hosts keep the rest. */
export function simulatedRevenue(hostedBookingPaise: number, hostFeePercent: number) {
  const hostFeePaise = hostFee(hostedBookingPaise, hostFeePercent / 100);
  return { hostedBookingPaise, hostFeePaise, hostPayoutPaise: hostedBookingPaise - hostFeePaise, platformPaise: hostFeePaise };
}

export function projectEconomics(input: Scenario) {
  const activeUsers = Math.round(input.audience * input.optIn * input.active / 10_000);
  const bookings = Math.round(activeUsers * input.conversion / 100);
  const ticketPaise = Math.round(input.ticketRupees * 100);
  const bookingPaise = bookings * ticketPaise;
  const { hostFeePaise, hostPayoutPaise } = simulatedRevenue(bookingPaise, input.hostFeePercent);
  const sponsorshipPaise = input.sponsorshipRupees * 100;
  const platformPaise = hostFeePaise + sponsorshipPaise;
  const costRate = input.variableCostPercent / 100;
  const variablePaise = Math.round(platformPaise * costRate);
  const fixedPaise = input.fixedRupees * 100;
  const contributionPaise = platformPaise - variablePaise;
  const perBooking = ticketPaise * input.hostFeePercent / 100 * (1 - costRate);
  const remaining = fixedPaise - sponsorshipPaise * (1 - costRate);
  return { activeUsers, bookings, bookingPaise, hostFeePaise, hostPayoutPaise, sponsorshipPaise, platformPaise,
    contributionPaise, operatingCostsPaise: fixedPaise + variablePaise, profitPaise: contributionPaise - fixedPaise,
    breakEvenBookings: remaining <= 0 ? 0 : perBooking <= 0 ? null : Math.ceil(remaining / perBooking) };
}
