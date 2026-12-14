import {
  HttpError,
  getSupabaseAdmin,
  requireMethod,
  requireUser,
  sendJson,
} from "../serverless/examByteServer.js";
import { getAccessOrderTierId, getPassOrderTierId, getTierProduct, isTierCheckoutEnabledForUser } from "../serverless/tierProduct.js";

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "private, no-store");

  try {
    requireMethod(req, "GET");

    const tierId = req.query?.tierId;
    if (typeof tierId !== "string" || !/^[a-z0-9-]{1,80}$/.test(tierId)) {
      throw new HttpError(400, "Invalid exam tier.");
    }

    const user = await requireUser(req);
    const supabase = getSupabaseAdmin();

    const { data: tier, error: tierError } = await supabase
      .from("exambyte_exam_tiers")
      .select("id")
      .eq("id", tierId)
      .maybeSingle();

    if (tierError) throw new HttpError(500, "Could not check the exam tier.");
    if (!tier) throw new HttpError(404, "Exam tier not found.");
    const orderTierId = getAccessOrderTierId(tierId);

    let orderQuery = supabase
      .from("exambyte_tier_orders")
      .select("id")
      .eq("user_id", user.id)
      .eq("tier_id", orderTierId || tierId)
      .eq("status", "paid");
    if (tierId === "ssc-chsl-tier-2") {
      orderQuery = orderQuery.eq("access_scope", "tier_1_and_2");
    }
    const { data: order, error: orderError } = await orderQuery
      .limit(1)
      .maybeSingle();

    if (orderError) {
      throw new HttpError(500, "Could not check your test access.");
    }

    return sendJson(res, 200, {
      tierId,
      hasAccess: Boolean(orderTierId && order),
      pricePaise: getTierProduct(tierId)?.amountPaise ?? null,
      checkoutEnabled: Boolean(getPassOrderTierId(tierId)) && isTierCheckoutEnabledForUser(user.id, req.netlifyDeployment),
    });
  } catch (error) {
    console.error("Checking tier access failed:", error);
    return sendJson(res, error instanceof HttpError ? error.status : 500, {
      error:
        error instanceof HttpError
          ? error.message
          : "Could not check your test access.",
    });
  }
}
