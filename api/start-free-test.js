import {
  HttpError,
  getSupabaseAdmin,
  requireMethod,
  sendJson,
} from "../serverless/examByteServer.js";

const FREE_IDS = new Set([
  "chsl-full-free-1",
  "chsl-english-free-1",
  "chsl-quant-free-1",
  "chsl-reasoning-free-1",
  "chsl-ga-free-1",
]);

const SECTIONS = [
  "English",
  "Reasoning",
  "Quantitative Aptitude",
  "General Awareness",
];

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "private, no-store");

  try {
    requireMethod(req, "POST");

    const testId = req.body?.testId;

    if (typeof testId !== "string" || !FREE_IDS.has(testId)) {
      throw new HttpError(400, "Choose an available free test.");
    }

    const supabase = getSupabaseAdmin();

    const { data: test, error: testError } = await supabase
      .from("exambyte_tests")
      .select("id,exam,test_type,subject,duration_minutes,is_published")
      .eq("id", testId)
      .maybeSingle();

    if (testError) {
      throw new HttpError(500, "Could not check this test.");
    }

    if (!test?.is_published) {
      throw new HttpError(404, "This test is not available yet.");
    }

    const expectedCount = test.test_type === "full" ? 100 : 25;
    const expectedDuration = test.test_type === "full" ? 60 : 15;

    if (
      test.exam !== "SSC CHSL" ||
      !["full", "subject"].includes(test.test_type) ||
      test.duration_minutes !== expectedDuration
    ) {
      throw new HttpError(503, "This test is not configured yet.");
    }

    const { data: questions, error: questionsError } = await supabase
      .from("exambyte_test_questions")
      .select("question_number,section")
      .eq("test_id", testId)
      .order("question_number", { ascending: true });

    if (questionsError || !questions) {
      throw new HttpError(500, "Could not check test questions.");
    }

    const questionsValid =
      questions.length === expectedCount &&
      questions.every(
        (question, index) =>
          question.question_number === index + 1 &&
          question.section ===
            (test.test_type === "full"
              ? SECTIONS[Math.floor(index / 25)]
              : test.subject),
      );

    if (!questionsValid) {
      throw new HttpError(503, "This test is not ready for students yet.");
    }

    const startedAt = new Date();
    const expiresAt = new Date(startedAt.getTime() + expectedDuration * 60_000);

    const { data: attempt, error: attemptError } = await supabase
      .from("exambyte_test_attempts")
      .insert({
        test_id: testId,
        started_at: startedAt.toISOString(),
        expires_at: expiresAt.toISOString(),
      })
      .select("id,started_at,expires_at")
      .single();

    if (attemptError || !attempt) {
      throw new HttpError(500, "Could not start this test.");
    }

    return sendJson(res, 201, {
      attemptId: attempt.id,
      startedAt: attempt.started_at,
      expiresAt: attempt.expires_at,
    });
  } catch (error) {
    console.error("Starting free test failed:", error);

    return sendJson(res, error instanceof HttpError ? error.status : 500, {
      error:
        error instanceof HttpError
          ? error.message
          : "Could not start this test.",
    });
  }
}
