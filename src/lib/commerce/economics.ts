import { z } from "zod";
import { hostFee } from "@/lib/hosting/fees";
import { billRange, diningAmounts } from "@/lib/dining/rates";
import { extraPassPrice, ticketRange } from "./offers";

const percent = z.number().min(0).max(100);
const quantity = z.number().int().min(0).max(100_000_000);
export const scenario = z.object({
  audience: quantity, optIn: percent, active: percent, conversion: percent,
  ticketRupees: z.number().min(ticketRange.minimum / 100).max(ticketRange.maximum / 100), hostFeePercent: percent,
  paidReservations: quantity, averageBillRupees: z.number().min(billRange.minimum / 100).max(billRange.maximum / 100),
  passes: quantity,
});
export type Scenario = z.infer<typeof scenario>;

type Sales = { hostedBookingPaise: number; diningCommissionPaise: number; passes: number };

export function simulatedRevenue({ hostedBookingPaise, diningCommissionPaise, passes }: Sales, hostFeePercent: number) {
  const hostFeePaise = hostFee(hostedBookingPaise, hostFeePercent / 100);
  const passPaise = passes * extraPassPrice;
  return {
    hostedBookingPaise, hostFeePaise, hostPayoutPaise: hostedBookingPaise - hostFeePaise,
    diningCommissionPaise, passPaise, platformPaise: hostFeePaise + diningCommissionPaise + passPaise,
  };
}

export function projectEconomics(input: Scenario) {
  const activeUsers = Math.round(input.audience * input.optIn * input.active / 10_000);
  const bookings = Math.round(activeUsers * input.conversion / 100);
  const ticketPaise = Math.round(input.ticketRupees * 100);
  const bill = diningAmounts(Math.round(input.averageBillRupees * 100));
  const revenue = simulatedRevenue({
    hostedBookingPaise: bookings * ticketPaise,
    diningCommissionPaise: input.paidReservations * bill.commissionPaise,
    passes: input.passes,
  }, input.hostFeePercent);
  return { activeUsers, bookings, ...revenue };
}
