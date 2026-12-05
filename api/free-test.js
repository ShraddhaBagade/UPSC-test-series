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

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "private, no-store");

  try {
    requireMethod(req, "GET");

    const id = req.query?.id;
    if (typeof id !== "string" || !FREE_IDS.has(id)) {
      throw new HttpError(400, "Unknown free test.");
    }

    await requireUser(req);
    const supabase = getSupabaseAdmin();

    const { data: test, error: testError } = await supabase
      .from("exambyte_tests")
      .select(
        "id,title,exam,tier_id,test_type,subject,duration_minutes,expected_question_count,access_type,marks_per_correct,deduction_per_wrong",
      )
      .eq("id", id)
      .eq("access_type", "free")
      .eq("is_published", true)
      .maybeSingle();

    if (testError) {
      throw new HttpError(500, "Could not load this test.");
    }
    if (!test) {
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
        typeof rule.section_name === "string" &&
        Boolean(rule.section_name.trim()) &&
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
      .select(
        "id,question_number,section,question_text,option_a,option_b,option_c,option_d,correct_option",
      )
      .eq("test_id", id)
      .order("question_number", { ascending: true });

    if (questionsError || !questions) {
      throw new HttpError(500, "Could not load test questions.");
    }

    const expectedSections = sections.flatMap((section) =>
      Array(section.question_count).fill(section.section_name),
    );

    const questionsValid =
      questions.length === expectedCount &&
      questions.every((question, index) => {
        const textFields = [
          question.question_text,
          question.option_a,
          question.option_b,
          question.option_c,
          question.option_d,
        ];

        return (
          question.question_number === index + 1 &&
          question.section === expectedSections[index] &&
          textFields.every(
            (value) => typeof value === "string" && value.trim().length > 0,
          ) &&
          typeof question.correct_option === "string" &&
          "ABCD".includes(question.correct_option)
        );
      });

    if (!questionsValid) {
      throw new HttpError(503, "This test is not ready for students yet.");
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

    return sendJson(res, 200, {
      test: {
        id: test.id,
        title: test.title,
        exam: test.exam,
        type: test.test_type,
        subject: test.subject,
        durationMinutes: test.duration_minutes,
        marksPerCorrect: marks,
        deductionPerWrong: deduction,
        sections: sections.map((section) => ({
          name: section.section_name,
          questionCount: section.question_count,
          timeLimitMinutes: section.time_limit_minutes,
        })),
      },
      questions: questions.map((question) => ({
        id: question.id,
        section: question.section,
        prompt: question.question_text,
        options: [
          question.option_a,
          question.option_b,
          question.option_c,
          question.option_d,
        ],
      })),
    });
  } catch (error) {
    console.error("Free test loading failed:", error);

    return sendJson(res, error instanceof HttpError ? error.status : 500, {
      error:
        error instanceof HttpError
          ? error.message
          : "Could not load this test.",
    });
  }
}
