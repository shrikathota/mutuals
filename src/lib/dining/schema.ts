import { z } from "zod";
import { billRange } from "./rates";

export const restaurantKinds = { restaurant: "Restaurants", cafe: "Cafés" } as const;
export const reservationWindowDays = 30;

export const reservationRequest = z.strictObject({
  restaurant: z.uuid(),
  requestId: z.uuid(),
  // A bookable slot as the server listed it: an ISO timestamp on a half hour.
  startsAt: z.iso.datetime({ offset: true }),
  party: z.number().int().min(1).max(20),
  note: z.string().trim().max(300),
});

export const billPayment = z.strictObject({
  reservation: z.uuid(),
  bill: z.number().int().min(billRange.minimum).max(billRange.maximum),
  payable: z.number().int().min(0),
  confirmed: z.literal(true),
});

/** Parse a rupee amount typed by a member (up to two decimals) into paise. */
export function rupeesToPaise(raw: string) {
  const value = raw.replace(/[,\s₹]/g, "");
  if (!/^\d{1,6}(\.\d{1,2})?$/.test(value)) return null;
  const paise = Math.round(Number(value) * 100);
  return paise >= billRange.minimum && paise <= billRange.maximum ? paise : null;
}
