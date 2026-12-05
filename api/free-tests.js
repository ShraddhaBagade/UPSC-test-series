import {
  HttpError,
  getSupabaseAdmin,
  requireMethod,
  sendJson,
} from "../serverless/examByteServer.js";

const FREE_IDS = [
  "chsl-full-free-1",
  "chsl-english-free-1",
  "chsl-quant-free-1",
  "chsl-reasoning-free-1",
  "chsl-ga-free-1",
];

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "private, no-store");

  try {
    requireMethod(req, "GET");
    const supabase = getSupabaseAdmin();

    const { data: tests, error: testError } = await supabase
      .from("exambyte_tests")
      .select(
        "id,title,exam,tier_id,test_type,subject,duration_minutes,expected_question_count,access_type,marks_per_correct,deduction_per_wrong",
      )
      .in("id", FREE_IDS)
      .eq("access_type", "free")
      .eq("is_published", true);

    if (testError || !tests) {
      throw new HttpError(500, "Could not load the free tests.");
    }

    if (tests.length === 0) {
      return sendJson(res, 200, { tests: [] });
    }

    const { data: rules, error: rulesError } = await supabase
      .from("exambyte_tier_sections")
      .select("section_name,display_order,question_count,time_limit_minutes")
      .eq("tier_id", "ssc-chsl-tier-1")
      .order("display_order");

    if (rulesError || !rules?.length) {
      throw new HttpError(500, "Could not check test sections.");
    }

    const rulesValid = rules.every(
      (rule, index) =>
        rule.display_order === index + 1 &&
        Number.isInteger(rule.question_count) &&
        rule.question_count > 0 &&
        Number.isInteger(rule.time_limit_minutes) &&
        rule.time_limit_minutes > 0,
    );

    if (!rulesValid) {
      throw new HttpError(500, "Test sections are not configured correctly.");
    }

    const { data: questions, error: questionError } = await supabase
      .from("exambyte_test_questions")
      .select("test_id,question_number,section")
      .in(
        "test_id",
        tests.map((test) => test.id),
      );

    if (questionError || !questions) {
      throw new HttpError(500, "Could not check the free tests.");
    }

    const available = FREE_IDS.flatMap((id) => {
      const test = tests.find((item) => item.id === id);

      if (
        !test ||
        test.exam !== "SSC CHSL" ||
        test.tier_id !== "ssc-chsl-tier-1" ||
        !["full", "subject"].includes(test.test_type)
      ) {
        return [];
      }

      const sections =
        test.test_type === "full"
          ? rules
          : rules.filter((rule) => rule.section_name === test.subject);

      const count = Number(test.expected_question_count);
      const configuredCount = sections.reduce(
        (total, section) => total + section.question_count,
        0,
      );
      const configuredMinutes = sections.reduce(
        (total, section) => total + section.time_limit_minutes,
        0,
      );

      if (
        sections.length === 0 ||
        (test.test_type === "subject" && sections.length !== 1) ||
        !Number.isInteger(count) ||
        count <= 0 ||
        configuredCount !== count ||
        configuredMinutes !== test.duration_minutes
      ) {
        return [];
      }

      const items = questions
        .filter((question) => question.test_id === id)
        .sort((a, b) => a.question_number - b.question_number);

      const expectedSections = sections.flatMap((section) =>
        Array(section.question_count).fill(section.section_name),
      );

      if (
        items.length !== count ||
        items.some(
          (question, index) =>
            question.question_number !== index + 1 ||
            question.section !== expectedSections[index],
        )
      ) {
        return [];
      }

      const marks = Number(test.marks_per_correct);
      const deduction = Number(test.deduction_per_wrong);

      if (
        !Number.isFinite(marks) ||
        marks <= 0 ||
        !Number.isFinite(deduction) ||
        deduction < 0
      ) {
        return [];
      }

      return [
        {
          id: test.id,
          title: test.title,
          exam: test.exam,
          type: test.test_type,
          subject: test.subject,
          durationMinutes: test.duration_minutes,
          questionCount: count,
          maximumScore: count * marks,
          deductionPerWrong: deduction,
        },
      ];
    });

    return sendJson(res, 200, { tests: available });
  } catch (error) {
    console.error("Free test listing failed:", error);

    return sendJson(res, error instanceof HttpError ? error.status : 500, {
      error:
        error instanceof HttpError
          ? error.message
          : "Could not load free tests.",
    });
  }
}
