import assert from "node:assert/strict";
import { test } from "node:test";
import { DINING_COMMISSION_RATE, DINING_DISCOUNT_RATE, diningAmounts, diningCommissionPercent, diningDiscountPercent } from "../src/lib/dining/rates";
import { billPayment, reservationRequest, rupeesToPaise } from "../src/lib/dining/schema";

const id = "00000000-0000-4000-8000-000000000001";

test("members get 10% off the bill and Mutuals earns 6% of the full bill from the restaurant", () => {
  assert.equal(DINING_DISCOUNT_RATE, 0.1);
  assert.equal(DINING_COMMISSION_RATE, 0.06);
  assert.equal(diningDiscountPercent, 10);
  assert.equal(diningCommissionPercent, 6);
  // ₹1,840 bill: the member pays ₹1,656 and the restaurant owes Mutuals ₹110.40.
  assert.deepEqual(diningAmounts(184000), { billPaise: 184000, discountPaise: 18400, payablePaise: 165600, commissionPaise: 11040 });
  // Rounds to the nearest paisa, matching mutuals_private.dining_amounts().
  assert.deepEqual(diningAmounts(12345), { billPaise: 12345, discountPaise: 1235, payablePaise: 11110, commissionPaise: 741 });
});

test("bill amounts and reservation requests are validated", () => {
  assert.equal(rupeesToPaise("1,840"), 184000);
  assert.equal(rupeesToPaise("₹ 99.5"), 9950);
  assert.equal(rupeesToPaise("0.5"), null);
  assert.equal(rupeesToPaise("100000.01"), null);
  assert.equal(rupeesToPaise("12.345"), null);
  assert.equal(rupeesToPaise("-5"), null);
  const payment = { reservation: id, bill: 184000, payable: 165600, confirmed: true };
  assert(billPayment.safeParse(payment).success);
  assert(!billPayment.safeParse({ ...payment, confirmed: false }).success);
  assert(!billPayment.safeParse({ ...payment, card: "unexpected" }).success);
  const reservation = { restaurant: id, requestId: id, startsAt: "2026-12-20T07:30:00+00:00", party: 2, note: "" };
  assert(reservationRequest.safeParse(reservation).success);
  assert(!reservationRequest.safeParse({ ...reservation, party: 0 }).success);
  assert(!reservationRequest.safeParse({ ...reservation, startsAt: "tomorrow" }).success);
  assert(!reservationRequest.safeParse({ ...reservation, note: "x".repeat(301) }).success);
});
