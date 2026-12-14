import {
  HttpError,
  getSupabaseAdmin,
  requireMethod,
  sendJson,
} from "../serverless/examByteServer.js";
import { CHSL_PASS_ORDER_TIER_ID, getTierProduct } from "../serverless/tierProduct.js";

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "private, no-store");

  try {
    requireMethod(req, "GET");
    const supabase = getSupabaseAdmin();

    const { data: exams, error: examError } = await supabase
      .from("exambyte_exams")
      .select("id,category,name,display_order")
      .eq("is_listed", true)
      .order("display_order")
      .order("name");

    if (examError) {
      throw new HttpError(500, "Could not load exams.");
    }

    if (!exams?.length) {
      return sendJson(res, 200, { exams: [], tiers: [] });
    }

    const { data: tiers, error: tierError } = await supabase
      .from("exambyte_exam_tiers")
      .select("id,exam_id,name,display_order")
      .eq("is_listed", true)
      .in(
        "exam_id",
        exams.map((exam) => exam.id),
      )
      .order("display_order");

    if (tierError) {
      throw new HttpError(500, "Could not load exam tiers.");
    }

    return sendJson(res, 200, {
      exams,
      tiers: (tiers || []).filter((tier) => tier.id !== "ssc-chsl-tier-2"),
      chslPass: {
        pricePaise: getTierProduct(CHSL_PASS_ORDER_TIER_ID)?.amountPaise ?? null,
      },
    });
  } catch (error) {
    console.error("Exam catalog failed:", error);
    return sendJson(res, error instanceof HttpError ? error.status : 500, {
      error:
        error instanceof HttpError
          ? error.message
          : "Could not load exam catalog.",
    });
  }
}
