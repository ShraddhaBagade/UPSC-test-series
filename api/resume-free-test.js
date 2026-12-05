import {
  HttpError,
  getSupabaseAdmin,
  requireMethod,
  requireUser,
  sendJson,
} from "../serverless/examByteServer.js";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const FREE_IDS = new Set([
  "chsl-full-free-1",
  "chsl-english-free-1",
  "chsl-quant-free-1",
  "chsl-reasoning-free-1",
  "chsl-ga-free-1",
]);

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "private, no-store");

  try {
    requireMethod(req, "POST");

    const { attemptId, testId } = req.body || {};
    const hasAttemptId = attemptId !== undefined;
    const hasTestId = testId !== undefined;

    if (
      hasAttemptId === hasTestId ||
      (hasAttemptId &&
        (typeof attemptId !== "string" || !UUID.test(attemptId))) ||
      (hasTestId && (typeof testId !== "string" || !FREE_IDS.has(testId)))
    ) {
      throw new HttpError(400, "Invalid test attempt request.");
    }

    const user = await requireUser(req);
    const supabase = getSupabaseAdmin();

    let query = supabase
      .from("exambyte_test_attempts")
      .select(
        "id,test_id,started_at,expires_at,submitted_at,answers,visited,reviewed",
      )
      .eq("user_id", user.id);

    query = hasAttemptId
      ? query.eq("id", attemptId)
      : query.eq("test_id", testId);

    const { data: attempt, error } = await query.maybeSingle();

    if (error) {
      throw new HttpError(500, "Could not restore your attempt.");
    }
    if (!attempt || !FREE_IDS.has(attempt.test_id)) {
      throw new HttpError(404, "Test attempt not found.");
    }

    return sendJson(res, 200, {
      attemptId: attempt.id,
      testId: attempt.test_id,
      startedAt: attempt.started_at,
      expiresAt: attempt.expires_at,
      submittedAt: attempt.submitted_at,
      answers: attempt.answers || {},
      visited: attempt.visited || {},
      reviewed: attempt.reviewed || {},
    });
  } catch (error) {
    return sendJson(res, error instanceof HttpError ? error.status : 500, {
      error:
        error instanceof HttpError
          ? error.message
          : "Could not restore your attempt.",
    });
  }
}
