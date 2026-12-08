// Change this server-side amount when the SSC CHSL Tier I pass price changes.
// Do not take a price from the browser. Amounts are in paise (₹500 = 50000).
const products = new Map([
  ["ssc-chsl-tier-1", { title: "SSC CHSL Tier I Test Series", amountPaise: 50000 }],
]);

export function getTierProduct(tierId) {
  return products.get(tierId) || null;
}

// Temporary sandbox guard. Both settings are required; missing values fail closed.
// Remove this account allowlist only after the paid flow is tested for launch.
export function isTierCheckoutEnabledForUser(userId) {
  const allowedUserId = process.env.EXAMBYTE_TIER_TEST_USER_ID?.trim().toLowerCase();
  return process.env.EXAMBYTE_TIER_CHECKOUT_ENABLED === "true" &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(allowedUserId || "") &&
    typeof userId === "string" &&
    userId.toLowerCase() === allowedUserId;
}
