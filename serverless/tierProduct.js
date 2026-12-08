// Change this server-side amount when the SSC CHSL Tier I pass price changes.
// Do not take a price from the browser. Amounts are in paise (₹500 = 50000).
const products = new Map([
  ["ssc-chsl-tier-1", { title: "SSC CHSL Tier I Test Series", amountPaise: 50000 }],
]);

export function getTierProduct(tierId) {
  return products.get(tierId) || null;
}

// A deliberate launch switch. Absent/false means no new test purchases.
export function isTierCheckoutEnabled() {
  return process.env.EXAMBYTE_TIER_CHECKOUT_ENABLED === "true";
}
