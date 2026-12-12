import assert from "node:assert/strict";
import { test } from "node:test";
import { projectEconomics, simulatedRevenue } from "../src/lib/commerce/economics";
import { experienceCheckout, passCheckout } from "../src/lib/commerce/offers";
import { HOST_FEE_RATE, eventFees, hostFee, hostFeePercent } from "../src/lib/hosting/fees";

const id = "00000000-0000-4000-8000-000000000001";

test("checkout requires confirmation and offer pricing with no payment fields", () => {
  const ticket = { id, requestId: id, price: 24900, confirmed: true };
  assert(experienceCheckout.safeParse(ticket).success);
  assert(experienceCheckout.safeParse({ ...ticket, price: 120000 }).success);
  assert(!experienceCheckout.safeParse({ ...ticket, price: 249 }).success);
  assert(!experienceCheckout.safeParse({ ...ticket, price: 600000 }).success);
  assert(!experienceCheckout.safeParse({ ...ticket, payment: "unexpected" }).success);
  assert(!experienceCheckout.safeParse({ ...ticket, confirmed: false }).success);
  assert(passCheckout.safeParse({ cycle: "2026-12-14", price: 9900, confirmed: true }).success);
  assert(!passCheckout.safeParse({ cycle: "2026-02-30", price: 9900, confirmed: true }).success);
});

test("the host fee is 6% of tickets actually sold, never of unsold capacity", () => {
  assert.equal(HOST_FEE_RATE, 0.06);
  assert.equal(hostFeePercent, 6);
  // 10 tickets at ₹200: ₹2,000 maximum gross and a ₹120 fee if every ticket sells.
  const soldOut = eventFees(20000, 10);
  assert.equal(soldOut.maxGrossPaise, 200000);
  assert.equal(soldOut.feeIfSoldOutPaise, 12000);
  assert.equal(soldOut.payoutIfSoldOutPaise, 188000);
  const partial = eventFees(20000, 10, 4);
  assert.deepEqual([partial.grossPaise, partial.feePaise, partial.payoutPaise], [80000, 4800, 75200]);
  assert.equal(eventFees(20000, 10, 0).feePaise, 0);
  assert.equal(hostFee(4900), 294);
});

test("platform revenue is the host fee and projections account for costs and break-even", () => {
  assert.deepEqual(simulatedRevenue(20000, 6),
    { hostedBookingPaise: 20000, hostFeePaise: 1200, hostPayoutPaise: 18800, platformPaise: 1200 });
  const assumptions = { audience: 1000, optIn: 20, active: 50, conversion: 10, ticketRupees: 250, hostFeePercent: 6,
    fixedRupees: 1000, sponsorshipRupees: 200, variableCostPercent: 10 };
  const projection = projectEconomics(assumptions);
  assert.equal(projection.activeUsers, 100);
  assert.equal(projection.bookings, 10);
  assert.equal(projection.bookingPaise, 250000);
  assert.equal(projection.hostFeePaise, 15000);
  assert.equal(projection.hostPayoutPaise, 235000);
  assert.equal(projection.platformPaise, 35000);
  assert.equal(projection.contributionPaise, 31500);
  assert.equal(projection.profitPaise, -68500);
  assert.equal(projection.breakEvenBookings, 61);
  assert.equal(projectEconomics({ ...assumptions, hostFeePercent: 0 }).breakEvenBookings, null);
  assert.equal(projectEconomics({ ...assumptions, sponsorshipRupees: 2000 }).breakEvenBookings, 0);
});
