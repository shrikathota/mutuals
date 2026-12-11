import assert from "node:assert/strict";
import { test } from "node:test";
import { projectEconomics, simulatedRevenue } from "../src/lib/commerce/economics";
import { experienceCheckout, passCheckout } from "../src/lib/commerce/offers";

const id = "00000000-0000-4000-8000-000000000001";

test("checkout requires confirmation and offer pricing with no payment fields", () => {
  const ticket = { id, requestId: id, price: 24900, confirmed: true };
  assert(experienceCheckout.safeParse(ticket).success);
  assert(!experienceCheckout.safeParse({ ...ticket, price: 249 }).success);
  assert(!experienceCheckout.safeParse({ ...ticket, payment: "unexpected" }).success);
  assert(!experienceCheckout.safeParse({ ...ticket, confirmed: false }).success);
  assert(passCheckout.safeParse({ cycle: "2026-12-14", price: 9900, confirmed: true }).success);
  assert(!passCheckout.safeParse({ cycle: "2026-02-30", price: 9900, confirmed: true }).success);
});

test("commission excludes ticket principal and projections account for costs and break-even", () => {
  assert.deepEqual(simulatedRevenue(24900, 9900, 20),
    { bookingPaise: 24900, passPaise: 9900, commissionPaise: 4980, platformPaise: 14880 });
  const assumptions = { audience: 1000, optIn: 20, active: 50, conversion: 10, ticketRupees: 250, commission: 20,
    passes: 2, fixedRupees: 1000, sponsorshipRupees: 200, variableCostPercent: 10 };
  const projection = projectEconomics(assumptions);
  assert.equal(projection.activeUsers, 100);
  assert.equal(projection.bookings, 10);
  assert.equal(projection.bookingPaise, 250000);
  assert.equal(projection.transactionPaise, 269800);
  assert.equal(projection.platformPaise, 89800);
  assert.equal(projection.contributionPaise, 80820);
  assert.equal(projection.profitPaise, -19180);
  assert.equal(projection.breakEvenBookings, 15);
  assert.equal(projectEconomics({ ...assumptions, commission: 0 }).breakEvenBookings, null);
  assert.equal(projectEconomics({ ...assumptions, sponsorshipRupees: 2000 }).breakEvenBookings, 0);
});
