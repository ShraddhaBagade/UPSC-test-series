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
    requireMethod(req, "GET");

    const id = req.query?.id;

    if (typeof id !== "string" || !FREE_IDS.has(id)) {
      throw new HttpError(400, "Unknown free test.");
    }

    const supabase = getSupabaseAdmin();

    const { data: test, error: testError } = await supabase
      .from("exambyte_tests")
      .select(
        "id,title,exam,test_type,subject,duration_minutes,marks_per_correct,deduction_per_wrong",
      )
      .eq("id", id)
      .eq("is_published", true)
      .maybeSingle();

    if (testError) {
      throw new HttpError(500, "Could not load this test.");
    }

    if (!test) {
      throw new HttpError(404, "This test is not available yet.");
    }

    const { data: questions, error: questionError } = await supabase
      .from("exambyte_test_questions")
      .select(
        "id,question_number,section,question_text,option_a,option_b,option_c,option_d",
      )
      .eq("test_id", id)
      .order("question_number", { ascending: true });

    if (questionError || !questions) {
      throw new HttpError(500, "Could not load test questions.");
    }

    const expectedCount = test.test_type === "full" ? 100 : 25;

    const valid =
      test.exam === "SSC CHSL" &&
      (test.test_type === "full" || test.test_type === "subject") &&
      questions.length === expectedCount &&
      questions.every(
        (question, index) =>
          question.question_number === index + 1 &&
          question.section ===
            (test.test_type === "full"
              ? SECTIONS[Math.floor(index / 25)]
              : test.subject),
      );

    if (!valid) {
      throw new HttpError(503, "This test is not ready for students yet.");
    }

    return sendJson(res, 200, {
      test: {
        id: test.id,
        title: test.title,
        exam: test.exam,
        type: test.test_type,
        subject: test.subject,
        durationMinutes: test.duration_minutes,
        marksPerCorrect: Number(test.marks_per_correct),
        deductionPerWrong: Number(test.deduction_per_wrong),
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
