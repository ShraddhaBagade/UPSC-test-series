import { cashfreeRequest, HttpError } from "./examByteServer.js";

function paymentList(value) {
  return Array.isArray(value) ? value : Array.isArray(value?.data) ? value.data : [];
}

// The webhook and the signed-in return page use the same verified fulfilment.
// Neither browser state nor an unverified webhook payload can unlock a tier.
export async function verifyAndFulfillTierOrder(supabase, order) {
  // A paid database order was already fulfilled after Cashfree verification.
  if (order.status === "paid") return "paid";
  const response = await cashfreeRequest(
    `/orders/${encodeURIComponent(order.cashfree_order_id)}/payments`,
    { method: "GET" },
  );
  const payments = paymentList(response);
  const successful = payments.find((payment) =>
    payment?.payment_status === "SUCCESS" &&
    payment?.cf_payment_id &&
    payment?.payment_currency === "INR" &&
    Math.round(Number(payment?.payment_amount) * 100) === order.amount_paise
  );

  if (!successful) {
    // A failed attempt can be followed by a fresh attempt on the same order.
    // Never mark the database order failed here: a late success can still arrive.
    return payments.length > 0 && payments.every((payment) =>
      ["FAILED", "USER_DROPPED", "CANCELLED"].includes(
        String(payment?.payment_status || "").toUpperCase(),
      )
    ) ? "failed" : "pending";
  }
  const { data: updated, error } = await supabase
    .from("exambyte_tier_orders")
    .update({
      status: "paid",
      cashfree_payment_id: successful.cf_payment_id,
      paid_at: new Date().toISOString(),
    })
    .eq("id", order.id)
    .in("status", ["created", "failed"])
    .select("id")
    .maybeSingle();
  if (error) throw new HttpError(500, "Could not unlock your test series. Contact support with your order reference.");
  if (updated) return "paid";

  // Another verified callback may have completed the same order first.
  const { data: current, error: checkError } = await supabase
    .from("exambyte_tier_orders")
    .select("status")
    .eq("id", order.id)
    .single();
  if (checkError || current?.status !== "paid") {
    throw new HttpError(500, "Payment was verified but access needs support. Keep your order reference.");
  }
  return "paid";
}
