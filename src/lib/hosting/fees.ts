// Mutuals' platform fee on host ticket revenue. Change the rate here; every fee figure in the app
// (event form, host dashboard, business dashboard and simulator defaults) reads this constant.
export const HOST_FEE_RATE = 0.06;
export const hostFeePercent = Math.round(HOST_FEE_RATE * 10_000) / 100;

/** Fee on tickets actually sold: rate × gross ticket revenue, rounded to the nearest paisa. */
export function hostFee(grossPaise: number, rate = HOST_FEE_RATE) {
  return Math.round(grossPaise * rate);
}

export function eventFees(pricePaise: number, capacity: number, ticketsSold = 0, rate = HOST_FEE_RATE) {
  const maxGrossPaise = pricePaise * capacity;
  const grossPaise = pricePaise * ticketsSold;
  const feeIfSoldOutPaise = hostFee(maxGrossPaise, rate);
  const feePaise = hostFee(grossPaise, rate);
  return {
    maxGrossPaise, feeIfSoldOutPaise, payoutIfSoldOutPaise: maxGrossPaise - feeIfSoldOutPaise,
    grossPaise, feePaise, payoutPaise: grossPaise - feePaise,
  };
}
