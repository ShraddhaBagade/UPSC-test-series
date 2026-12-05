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

    const { attemptId, questionId, updateAnswer, selectedOption, markReview } =
      req.body || {};

    if (
      typeof attemptId !== "string" ||
      !UUID.test(attemptId) ||
      typeof questionId !== "string" ||
      !UUID.test(questionId) ||
      typeof updateAnswer !== "boolean" ||
      (updateAnswer &&
        selectedOption !== null &&
        (!Number.isInteger(selectedOption) ||
          selectedOption < 0 ||
          selectedOption > 3)) ||
      (markReview !== null && typeof markReview !== "boolean")
    ) {
      throw new HttpError(400, "Invalid response.");
    }

    const user = await requireUser(req);
    const supabase = getSupabaseAdmin();

    const { data: ownedAttempt, error: ownershipError } = await supabase
      .from("exambyte_test_attempts")
      .select("id")
      .eq("id", attemptId)
      .eq("user_id", user.id)
      .maybeSingle();

    if (ownershipError) {
      throw new HttpError(500, "Could not check this attempt.");
    }
    if (!ownedAttempt) {
      throw new HttpError(404, "Test attempt not found.");
    }

    const { data: saved, error } = await supabase.rpc(
      "exambyte_save_free_response",
      {
        p_attempt_id: attemptId,
        p_question_id: questionId,
        p_update_answer: updateAnswer,
        p_selected_option: updateAnswer ? selectedOption : null,
        p_mark_review: markReview,
      },
    );

    if (error) {
      console.error("Saving test response failed:", error);
      throw new HttpError(500, "Could not save your response.");
    }

    if (saved !== true) {
      throw new HttpError(
        409,
        "This section has ended or the attempt is no longer active.",
      );
    }

    return sendJson(res, 200, { saved: true });
  } catch (error) {
    return sendJson(res, error instanceof HttpError ? error.status : 500, {
      error:
        error instanceof HttpError
          ? error.message
          : "Could not save your response.",
    });
  }
}
