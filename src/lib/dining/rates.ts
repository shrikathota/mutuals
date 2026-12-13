// Restaurant reservation pricing. Keep these rates in sync with mutuals_private.dining_amounts() in
// supabase/migrations/20261213100000_restaurant_reservations.sql: the database computes the stored
// amounts and refuses a payment whose reviewed total differs, so the UI preview must match it.
export const DINING_DISCOUNT_RATE = 0.1;
export const DINING_COMMISSION_RATE = 0.06;
export const diningDiscountPercent = Math.round(DINING_DISCOUNT_RATE * 10_000) / 100;
export const diningCommissionPercent = Math.round(DINING_COMMISSION_RATE * 10_000) / 100;
// Bills from ₹1 to ₹1,00,000.
export const billRange = { minimum: 100, maximum: 10_000_000 };

/**
 * A member who books through Mutuals pays the bill less a 10% discount funded by the restaurant.
 * The restaurant pays Mutuals a 6% commission on the full bill, before the discount.
 */
export function diningAmounts(billPaise: number) {
  const discountPaise = Math.round(billPaise * DINING_DISCOUNT_RATE);
  const commissionPaise = Math.round(billPaise * DINING_COMMISSION_RATE);
  return { billPaise, discountPaise, payablePaise: billPaise - discountPaise, commissionPaise };
}
