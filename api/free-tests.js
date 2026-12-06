import { HttpError, getSupabaseAdmin, requireMethod, sendJson } from "../serverless/examByteServer.js";
import { loadTestDefinition } from "../serverless/testEngine.js";

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "private, no-store");
  try {
    requireMethod(req, "GET");
    // The default keeps older CHSL catalog clients working.
    const tierId = req.query?.tierId ?? "ssc-chsl-tier-1";
    if (typeof tierId !== "string" || !/^[a-z0-9-]{1,80}$/.test(tierId)) {
      throw new HttpError(400, "Invalid tier.");
    }
    const supabase = getSupabaseAdmin();
    const { data: rows, error } = await supabase.from("exambyte_tests")
      .select("id").eq("tier_id", tierId)
      .eq("access_type", "free").eq("is_published", true);
    if (error || !rows) throw new HttpError(500, "Could not list free tests.");

    const available = [];
    for (const row of rows) {
      try {
        const { test, questions, marks, deduction } = await loadTestDefinition(supabase, row.id);
        available.push({
          id: test.id, title: test.title, exam: test.exam,
          type: test.test_type, subject: test.subject,
          durationMinutes: test.duration_minutes,
          questionCount: questions.length,
          maximumScore: questions.length * marks,
          deductionPerWrong: deduction,
        });
      } catch (checkError) {
        if (!(checkError instanceof HttpError) || checkError.status !== 503) {
          throw checkError;
        }
        // A published but incomplete test remains unavailable to students.
        console.warn("Skipping incomplete free test:", row.id);
      }
    }
    return sendJson(res, 200, { tests: available });
  } catch (error) {
    console.error("Free test listing failed:", error);
    return sendJson(res, error instanceof HttpError ? error.status : 500, {
      error: error instanceof HttpError ? error.message : "Could not list free tests.",
    });
  }
}
