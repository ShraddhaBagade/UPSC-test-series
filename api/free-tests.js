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

const SECTIONS = [
  "English",
  "Reasoning",
  "Quantitative Aptitude",
  "General Awareness",
];

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "private, no-store");

  try {
    requireMethod(req, "GET");
    const supabase = getSupabaseAdmin();

    const { data: tests, error: testError } = await supabase
      .from("exambyte_tests")
      .select(
        "id,title,exam,test_type,subject,duration_minutes,marks_per_correct,deduction_per_wrong",
      )
      .in("id", FREE_IDS)
      .eq("is_published", true);

    if (testError || !tests) {
      throw new HttpError(500, "Could not load the free tests.");
    }
    if (tests.length === 0) return sendJson(res, 200, { tests: [] });

    const { data: questions, error: questionError } = await supabase
      .from("exambyte_test_questions")
      .select("test_id,question_number,section")
      .in("test_id", tests.map((test) => test.id));

    if (questionError || !questions) {
      throw new HttpError(500, "Could not check the free tests.");
    }

    const available = FREE_IDS.flatMap((id) => {
      const test = tests.find((item) => item.id === id);
      if (!test || test.exam !== "SSC CHSL") return [];

      const items = questions
        .filter((question) => question.test_id === id)
        .sort((a, b) => a.question_number - b.question_number);
      const count = test.test_type === "full" ? 100 : 25;

      if (
        items.length !== count ||
        items.some(
          (question, index) =>
            question.question_number !== index + 1 ||
            question.section !==
              (test.test_type === "full"
                ? SECTIONS[Math.floor(index / 25)]
                : test.subject),
        )
      ) {
        return [];
      }

      return [{
        id: test.id,
        title: test.title,
        exam: test.exam,
        type: test.test_type,
        subject: test.subject,
        durationMinutes: test.duration_minutes,
        questionCount: count,
        maximumScore: count * Number(test.marks_per_correct),
        deductionPerWrong: Number(test.deduction_per_wrong),
      }];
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