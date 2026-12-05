import {
  HttpError,
  getSupabaseAdmin,
  requireMethod,
  requireUser,
  sendJson,
} from "../serverless/examByteServer.js";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "private, no-store");

  try {
    requireMethod(req, "POST");

    const attemptId = req.body?.attemptId;

    if (typeof attemptId !== "string" || !UUID.test(attemptId)) {
      throw new HttpError(400, "Invalid test attempt.");
    }

    const user = await requireUser(req);
    const supabase = getSupabaseAdmin();

    const { data: attempt, error } = await supabase
      .from("exambyte_test_attempts")
      .select(
        "id,test_id,started_at,expires_at,submitted_at,answers,visited,reviewed",
      )
      .eq("id", attemptId)
      .eq("user_id", user.id)
      .maybeSingle();

    if (error) {
      throw new HttpError(500, "Could not restore your attempt.");
    }
    if (!attempt) {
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
