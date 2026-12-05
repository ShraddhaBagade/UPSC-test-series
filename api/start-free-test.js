import {
  HttpError,
  getSupabaseAdmin,
  requireMethod,
  requireUser,
  sendJson,
} from "../serverless/examByteServer.js";

const FREE_IDS = new Set([
  "chsl-full-free-1",
  "chsl-english-free-1",
  "chsl-quant-free-1",
  "chsl-reasoning-free-1",
  "chsl-ga-free-1",
]);

const ALREADY_STARTED =
  "This test allows one attempt. Reload the page to resume your attempt or view your result.";

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "private, no-store");

  try {
    requireMethod(req, "POST");

    const user = await requireUser(req);
    const testId = req.body?.testId;

    if (typeof testId !== "string" || !FREE_IDS.has(testId)) {
      throw new HttpError(400, "Choose an available free test.");
    }

    const supabase = getSupabaseAdmin();

    const { data: test, error: testError } = await supabase
      .from("exambyte_tests")
      .select(
        "id,exam,tier_id,test_type,subject,duration_minutes,expected_question_count,access_type,is_published",
      )
      .eq("id", testId)
      .maybeSingle();

    if (testError) {
      throw new HttpError(500, "Could not check this test.");
    }

    if (!test?.is_published || test.access_type !== "free") {
      throw new HttpError(404, "This test is not available yet.");
    }

    if (
      test.exam !== "SSC CHSL" ||
      test.tier_id !== "ssc-chsl-tier-1" ||
      !["full", "subject"].includes(test.test_type)
    ) {
      throw new HttpError(503, "This test is not configured yet.");
    }

    const { data: rules, error: rulesError } = await supabase
      .from("exambyte_tier_sections")
      .select("section_name,display_order,question_count,time_limit_minutes")
      .eq("tier_id", test.tier_id)
      .order("display_order");

    if (rulesError || !rules?.length) {
      throw new HttpError(503, "Test sections are not configured.");
    }

    const rulesValid = rules.every(
      (rule, index) =>
        rule.display_order === index + 1 &&
        Number.isInteger(rule.question_count) &&
        rule.question_count > 0 &&
        Number.isInteger(rule.time_limit_minutes) &&
        rule.time_limit_minutes > 0,
    );

    const sections =
      test.test_type === "full"
        ? rules
        : rules.filter((rule) => rule.section_name === test.subject);

    const expectedCount = Number(test.expected_question_count);
    const configuredCount = sections.reduce(
      (total, section) => total + section.question_count,
      0,
    );
    const configuredMinutes = sections.reduce(
      (total, section) => total + section.time_limit_minutes,
      0,
    );

    if (
      !rulesValid ||
      sections.length === 0 ||
      (test.test_type === "subject" && sections.length !== 1) ||
      !Number.isInteger(expectedCount) ||
      expectedCount <= 0 ||
      configuredCount !== expectedCount ||
      !Number.isInteger(test.duration_minutes) ||
      configuredMinutes !== test.duration_minutes
    ) {
      throw new HttpError(503, "This test is not configured correctly.");
    }

    const { data: questions, error: questionsError } = await supabase
      .from("exambyte_test_questions")
      .select("question_number,section")
      .eq("test_id", testId)
      .order("question_number", { ascending: true });

    if (questionsError || !questions) {
      throw new HttpError(500, "Could not check test questions.");
    }

    const expectedSections = sections.flatMap((section) =>
      Array(section.question_count).fill(section.section_name),
    );

    const questionsValid =
      questions.length === expectedCount &&
      questions.every(
        (question, index) =>
          question.question_number === index + 1 &&
          question.section === expectedSections[index],
      );

    if (!questionsValid) {
      throw new HttpError(503, "This test is not ready for students yet.");
    }

    // Checking first gives a clear message. The database's unique index
    // remains the final protection against simultaneous start requests.
    const { data: existingAttempt, error: existingError } = await supabase
      .from("exambyte_test_attempts")
      .select("id")
      .eq("user_id", user.id)
      .eq("test_id", testId)
      .maybeSingle();

    if (existingError) {
      throw new HttpError(500, "Could not check your previous attempt.");
    }
    if (existingAttempt) {
      throw new HttpError(409, ALREADY_STARTED);
    }

    const startedAt = new Date();
    const expiresAt = new Date(
      startedAt.getTime() + test.duration_minutes * 60_000,
    );

    const { data: attempt, error: attemptError } = await supabase
      .from("exambyte_test_attempts")
      .insert({
        test_id: testId,
        user_id: user.id,
        started_at: startedAt.toISOString(),
        expires_at: expiresAt.toISOString(),
      })
      .select("id,started_at,expires_at")
      .single();

    if (attemptError?.code === "23505") {
      throw new HttpError(409, ALREADY_STARTED);
    }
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
