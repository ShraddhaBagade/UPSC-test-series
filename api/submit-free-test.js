import {
  HttpError,
  getSupabaseAdmin,
  requireMethod,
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

    const attemptId = req.body?.attemptId;

    if (typeof attemptId !== "string" || !UUID.test(attemptId)) {
      throw new HttpError(400, "Invalid test attempt.");
    }

    const supabase = getSupabaseAdmin();

    const { data: attempt, error: attemptError } = await supabase
      .from("exambyte_test_attempts")
      .select("id,test_id,answers,expires_at,submitted_at")
      .eq("id", attemptId)
      .maybeSingle();

    if (attemptError) {
      throw new HttpError(500, "Could not check your attempt.");
    }
    if (!attempt || !FREE_IDS.has(attempt.test_id)) {
      throw new HttpError(404, "Test attempt not found.");
    }

    if (Date.now() < Date.parse(attempt.expires_at)) {
      throw new HttpError(
        409,
        "The test is still running. Results are available when time is over.",
      );
    }

    const { data: test, error: testError } = await supabase
      .from("exambyte_tests")
      .select("id,exam,test_type,subject,marks_per_correct,deduction_per_wrong")
      .eq("id", attempt.test_id)
      .eq("is_published", true)
      .maybeSingle();

    if (testError) {
      throw new HttpError(500, "Could not check this test.");
    }
    if (!test) {
      throw new HttpError(404, "This test is unavailable.");
    }

    const { data: questions, error: questionError } = await supabase
      .from("exambyte_test_questions")
      .select("id,question_number,section,correct_option,explanation")
      .eq("test_id", test.id)
      .order("question_number", { ascending: true });

    if (questionError || !questions) {
      throw new HttpError(500, "Could not score this test.");
    }

    const expectedCount = test.test_type === "full" ? 100 : 25;
    const sectionNames = test.test_type === "full" ? SECTIONS : [test.subject];

    if (
      test.exam !== "SSC CHSL" ||
      questions.length !== expectedCount ||
      questions.some(
        (question, index) =>
          question.question_number !== index + 1 ||
          question.section !==
            (test.test_type === "full"
              ? SECTIONS[Math.floor(index / 25)]
              : test.subject),
      )
    ) {
      throw new HttpError(503, "This test is not ready for scoring.");
    }

    // Mark the attempt submitted only after its server-side expiry.
    // A repeated request after submission can safely retrieve the result.
    if (!attempt.submitted_at) {
      const endedAt = new Date().toISOString();

      const { data: updated, error: updateError } = await supabase
        .from("exambyte_test_attempts")
        .update({ submitted_at: endedAt })
        .eq("id", attempt.id)
        .is("submitted_at", null)
        .lte("expires_at", endedAt)
        .select("id")
        .maybeSingle();

      if (updateError) {
        throw new HttpError(500, "Could not finish your attempt.");
      }

      if (!updated) {
        // Another request may have completed it, or the server-side
        // expiry has not been reached.
        const { data: latest, error: latestError } = await supabase
          .from("exambyte_test_attempts")
          .select("submitted_at")
          .eq("id", attempt.id)
          .maybeSingle();

        if (latestError || !latest?.submitted_at) {
          throw new HttpError(409, "The attempt is not ready to submit yet.");
        }
      }
    }

    const answers = attempt.answers || {};
    const marks = Number(test.marks_per_correct);
    const deduction = Number(test.deduction_per_wrong);

    if (
      !Number.isFinite(marks) ||
      !Number.isFinite(deduction) ||
      marks <= 0 ||
      deduction < 0
    ) {
      throw new HttpError(503, "Test scoring is not configured.");
    }

    const sections = sectionNames.map((section) => ({
      section,
      correct: 0,
      incorrect: 0,
      unanswered: 0,
      score: 0,
      maximumScore: 25 * marks,
    }));

    const bySection = new Map(
      sections.map((section) => [section.section, section]),
    );

    const review = questions.map((question) => {
      const correctIndex = "ABCD".indexOf(question.correct_option);

      if (correctIndex < 0) {
        throw new HttpError(503, "Test answer key is invalid.");
      }

      const section = bySection.get(question.section);
      const choice = answers[question.id];

      if (choice === undefined) {
        section.unanswered += 1;
      } else if (choice === correctIndex) {
        section.correct += 1;
      } else {
        section.incorrect += 1;
      }

      return {
        id: question.id,
        correctIndex,
        explanation: question.explanation,
      };
    });

    for (const section of sections) {
      section.score = Number(
        (section.correct * marks - section.incorrect * deduction).toFixed(2),
      );
    }

    return sendJson(res, 200, {
      score: Number(
        sections
          .reduce((total, section) => total + section.score, 0)
          .toFixed(2),
      ),
      maximumScore: questions.length * marks,
      correct: sections.reduce((total, section) => total + section.correct, 0),
      incorrect: sections.reduce(
        (total, section) => total + section.incorrect,
        0,
      ),
      unanswered: sections.reduce(
        (total, section) => total + section.unanswered,
        0,
      ),
      sections,
      review,
    });
  } catch (error) {
    console.error("Free test submission failed:", error);

    return sendJson(res, error instanceof HttpError ? error.status : 500, {
      error:
        error instanceof HttpError
          ? error.message
          : "Could not score this test.",
    });
  }
}
