// New passes cover Tier I only. Earlier orders retain their original scope
// through the access_scope column on exambyte_tier_orders.
// Do not take a price from the browser. Amounts are in paise (₹500 = 50000).
export const CHSL_PASS_ORDER_TIER_ID = "ssc-chsl-tier-1";
const products = new Map([
  [CHSL_PASS_ORDER_TIER_ID, { title: "SSC CHSL Tier I Test Series", amountPaise: 50000 }],
]);

export function getPassOrderTierId(tierId) {
  return tierId === CHSL_PASS_ORDER_TIER_ID ? CHSL_PASS_ORDER_TIER_ID : null;
}

export function getTierProduct(tierId) {
  return products.get(getPassOrderTierId(tierId)) || null;
}

export function getAccessOrderTierId(tierId) {
  return tierId === "ssc-chsl-tier-2" ? CHSL_PASS_ORDER_TIER_ID : getPassOrderTierId(tierId);
}

// Checkout stays closed unless explicitly enabled. Public checkout requires
// a separate switch on the live production deployment.
export function isTierCheckoutEnabledForUser(userId, netlifyDeployment = null) {
  const validUser = typeof userId === "string" &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(userId);
  if (process.env.EXAMBYTE_TIER_CHECKOUT_ENABLED !== "true" || !validUser) return false;

  const environment = process.env.CASHFREE_ENVIRONMENT?.trim().toLowerCase();
  const publicProduction = netlifyDeployment
    ? netlifyDeployment.context === "production" && netlifyDeployment.published === true
    : process.env.VERCEL_ENV === "production";
  if (environment === "production" && publicProduction &&
      process.env.EXAMBYTE_TIER_PUBLIC_CHECKOUT_ENABLED === "true") return true;

  const allowedUserId = process.env.EXAMBYTE_TIER_TEST_USER_ID?.trim().toLowerCase();
  return ["sandbox", "test", "production"].includes(environment) &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(allowedUserId || "") &&
    userId.toLowerCase() === allowedUserId;
}
