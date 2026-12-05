import {
  HttpError,
  getSupabaseAdmin,
  requireMethod,
  sendJson,
} from "../serverless/examByteServer.js";

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "private, no-store");

  try {
    requireMethod(req, "GET");

    const tierId = req.query?.tierId;
    if (typeof tierId !== "string" || !/^[a-z0-9-]{1,80}$/.test(tierId)) {
      throw new HttpError(400, "Invalid tier.");
    }

    const supabase = getSupabaseAdmin();

    const { data: tier, error: tierError } = await supabase
      .from("exambyte_exam_tiers")
      .select("id,exam_id")
      .eq("id", tierId)
      .eq("is_listed", true)
      .maybeSingle();

    if (tierError) throw new HttpError(500, "Could not check the tier.");
    if (!tier) throw new HttpError(404, "This tier is not listed yet.");

    const { data: exam, error: examError } = await supabase
      .from("exambyte_exams")
      .select("id")
      .eq("id", tier.exam_id)
      .eq("is_listed", true)
      .maybeSingle();

    if (examError) throw new HttpError(500, "Could not check the exam.");
    if (!exam) throw new HttpError(404, "This exam is not listed yet.");

    const { data: tests, error: testError } = await supabase
      .from("exambyte_tests")
      .select(
        "id,title,test_type,subject,duration_minutes,display_order,access_type,is_published,marks_per_correct,deduction_per_wrong",
      )
      .eq("tier_id", tierId)
      .order("display_order")
      .order("id");

    if (testError) throw new HttpError(500, "Could not load tests.");

    return sendJson(res, 200, {
      tierId,
      tests: tests || [],
    });
  } catch (error) {
    console.error("Tier test listing failed:", error);
    return sendJson(res, error instanceof HttpError ? error.status : 500, {
      error:
        error instanceof HttpError ? error.message : "Could not load tests.",
    });
  }
}
