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

    const attemptId = req.body?.attemptId;

    if (typeof attemptId !== "string" || !UUID.test(attemptId)) {
      throw new HttpError(400, "Invalid test attempt.");
    }

    const user = await requireUser(req);
    const supabase = getSupabaseAdmin();

    const { data: attempt, error: attemptError } = await supabase
      .from("exambyte_test_attempts")
      .select("id,test_id")
      .eq("id", attemptId)
      .eq("user_id", user.id)
      .maybeSingle();

    if (attemptError) {
      throw new HttpError(500, "Could not check your attempt.");
    }
    if (!attempt || !FREE_IDS.has(attempt.test_id)) {
      throw new HttpError(404, "Test attempt not found.");
    }

    const { data: test, error: testError } = await supabase
      .from("exambyte_tests")
      .select(
        "id,exam,tier_id,test_type,subject,duration_minutes,expected_question_count,access_type,marks_per_correct,deduction_per_wrong",
      )
      .eq("id", attempt.test_id)
      .eq("access_type", "free")
      .eq("is_published", true)
      .maybeSingle();

    if (testError) {
      throw new HttpError(500, "Could not check this test.");
    }
    if (!test) {
      throw new HttpError(404, "This test is unavailable.");
    }

    if (
      test.exam !== "SSC CHSL" ||
      test.tier_id !== "ssc-chsl-tier-1" ||
      !["full", "subject"].includes(test.test_type)
    ) {
      throw new HttpError(503, "This test is not ready for scoring.");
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

    const sectionRules =
      test.test_type === "full"
        ? rules
        : rules.filter((rule) => rule.section_name === test.subject);

    const expectedCount = Number(test.expected_question_count);
    const configuredCount = sectionRules.reduce(
      (total, rule) => total + rule.question_count,
      0,
    );
    const configuredMinutes = sectionRules.reduce(
      (total, rule) => total + rule.time_limit_minutes,
      0,
    );

    if (
      !rulesValid ||
      sectionRules.length === 0 ||
      (test.test_type === "subject" && sectionRules.length !== 1) ||
      !Number.isInteger(expectedCount) ||
      expectedCount <= 0 ||
      configuredCount !== expectedCount ||
      configuredMinutes !== test.duration_minutes
    ) {
      throw new HttpError(503, "This test is not configured correctly.");
    }

    const { data: questions, error: questionError } = await supabase
      .from("exambyte_test_questions")
      .select("id,question_number,section,correct_option,explanation")
      .eq("test_id", test.id)
      .order("question_number", { ascending: true });

    if (questionError || !questions) {
      throw new HttpError(500, "Could not score this test.");
    }

    const expectedSections = sectionRules.flatMap((rule) =>
      Array(rule.question_count).fill(rule.section_name),
    );

    if (
      questions.length !== expectedCount ||
      questions.some(
        (question, index) =>
          question.question_number !== index + 1 ||
          question.section !== expectedSections[index] ||
          !"ABCD".includes(question.correct_option),
      )
    ) {
      throw new HttpError(503, "This test is not ready for scoring.");
    }

    const marks = Number(test.marks_per_correct);
    const deduction = Number(test.deduction_per_wrong);

    if (
      !Number.isFinite(marks) ||
      marks <= 0 ||
      !Number.isFinite(deduction) ||
      deduction < 0
    ) {
      throw new HttpError(503, "Test scoring is not configured.");
    }

    // The database checks expiry using its own clock, marks the attempt
    // submitted, and returns the answers saved on that attempt.
    const { data: finished, error: finishError } = await supabase.rpc(
      "exambyte_finish_free_attempt",
      { p_attempt_id: attemptId },
    );

    if (finishError) {
      console.error("Finishing test attempt failed:", finishError);
      throw new HttpError(500, "Could not finish your attempt.");
    }

    const completed = Array.isArray(finished) ? finished[0] : null;

    if (!completed) {
      throw new HttpError(
        409,
        "The test is still running. Results are available when time is over.",
      );
    }

    if (
      completed.test_id !== test.id ||
      !completed.answers ||
      typeof completed.answers !== "object" ||
      Array.isArray(completed.answers)
    ) {
      throw new HttpError(500, "Could not read saved answers.");
    }

    const answers = completed.answers;
    const questionIds = new Set(questions.map((question) => question.id));

    if (
      Object.entries(answers).some(
        ([id, choice]) =>
          !questionIds.has(id) ||
          !Number.isInteger(choice) ||
          choice < 0 ||
          choice > 3,
      )
    ) {
      throw new HttpError(503, "Saved answers are invalid.");
    }

    const sections = sectionRules.map((rule) => ({
      section: rule.section_name,
      correct: 0,
      incorrect: 0,
      unanswered: 0,
      score: 0,
      maximumScore: rule.question_count * marks,
    }));

    const bySection = new Map(
      sections.map((section) => [section.section, section]),
    );

    const review = questions.map((question) => {
      const correctIndex = "ABCD".indexOf(question.correct_option);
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
      maximumScore: expectedCount * marks,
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
