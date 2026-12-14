import { HttpError, getSupabaseAdmin, requireMethod, requireUser, sendJson } from "./examByteServer.js";
import {
  calculateResult, loadTestDefinition, publicQuestion, requireAttemptId,
  requireTestId, requireTierAccess, UUID,
} from "./testEngine.js";

function handler(method, task) {
  return async (req, res) => {
    res.setHeader("Cache-Control", "private, no-store");
    try {
      requireMethod(req, method);
      const user = await requireUser(req);
      return await task(req, res, user, getSupabaseAdmin());
    } catch (error) {
      console.error("Test request failed:", error);
      return sendJson(res, error instanceof HttpError ? error.status : 500, {
        error: error instanceof HttpError ? error.message : "Could not process the test request.",
      });
    }
  };
}

async function ownedAttempt(supabase, userId, attemptId) {
  const { data, error } = await supabase.from("exambyte_test_attempts")
    .select("id,test_id,started_at,expires_at,submitted_at,answers,visited,reviewed")
    .eq("id", requireAttemptId(attemptId)).eq("user_id", userId).maybeSingle();
  if (error) throw new HttpError(500, "Could not check your attempt.");
  if (!data) throw new HttpError(404, "Test attempt not found.");
  return data;
}

export async function listFreeTests(req, res) {
  res.setHeader("Cache-Control", "private, no-store");
  try {
    requireMethod(req, "GET");
    // The default keeps older CHSL catalog clients working.
    const tierId = req.query?.tierId ?? "ssc-chsl-tier-1";
    if (typeof tierId !== "string" || !/^[a-z0-9-]{1,80}$/.test(tierId)) {
      throw new HttpError(400, "Invalid tier.");
    }
    const supabase = getSupabaseAdmin();
    const { data: rows, error } = await supabase.from("exambyte_tests")
      .select("id").eq("tier_id", tierId)
      .eq("access_type", "free").eq("is_published", true);
    if (error || !rows) throw new HttpError(500, "Could not list free tests.");

    const available = [];
    for (const row of rows) {
      try {
        const { test, questions, marks, deduction } = await loadTestDefinition(supabase, row.id);
        available.push({
          id: test.id, title: test.title, exam: test.exam,
          type: test.test_type, subject: test.subject,
          durationMinutes: test.duration_minutes,
          questionCount: questions.length,
          maximumScore: questions.length * marks,
          deductionPerWrong: deduction,
        });
      } catch (checkError) {
        if (!(checkError instanceof HttpError) || checkError.status !== 503) {
          throw checkError;
        }
        // A published but incomplete test remains unavailable to students.
        console.warn("Skipping incomplete free test:", row.id);
      }
    }
    return sendJson(res, 200, { tests: available });
  } catch (error) {
    console.error("Free test listing failed:", error);
    return sendJson(res, error instanceof HttpError ? error.status : 500, {
      error: error instanceof HttpError ? error.message : "Could not list free tests.",
    });
  }
}

export const getTest = handler("GET", async (req, res, user, supabase) => {
  const definition = await loadTestDefinition(supabase, requireTestId(req.query?.id));
  await requireTierAccess(supabase, definition.test, user.id);
  const { test, sections, questions, marks, deduction } = definition;
  return sendJson(res, 200, {
    test: {
      id: test.id, title: test.title, exam: test.exam, type: test.test_type,
      subject: test.subject, durationMinutes: test.duration_minutes,
      marksPerCorrect: marks, deductionPerWrong: deduction,
      sections: sections.map((rule) => ({
        name: rule.section_name, questionCount: rule.question_count,
        timeLimitMinutes: rule.time_limit_minutes,
      })),
    },
    // Before the timer starts, return only the paper's structure. Question
    // bodies are supplied by getActiveSection after an owned attempt exists.
    questions: questions.map((question) => ({
      id: question.id, section: question.section, prompt: "", options: [],
    })),
  });
});

export const startTest = handler("POST", async (req, res, user, supabase) => {
  const testId = requireTestId(req.body?.testId);
  const { test } = await loadTestDefinition(supabase, testId);
  await requireTierAccess(supabase, test, user.id);

  const { data: existing, error: existingError } = await supabase
    .from("exambyte_test_attempts").select("id")
    .eq("user_id", user.id).eq("test_id", testId).maybeSingle();
  if (existingError) throw new HttpError(500, "Could not check your earlier attempt.");
  if (existing) throw new HttpError(409, "One attempt is allowed. Reload to resume or view your result.");

  const startedAt = new Date();
  const expiresAt = new Date(startedAt.getTime() + test.duration_minutes * 60_000);
  const { data: attempt, error } = await supabase.from("exambyte_test_attempts")
    .insert({ test_id: testId, user_id: user.id,
      started_at: startedAt.toISOString(), expires_at: expiresAt.toISOString() })
    .select("id,started_at,expires_at").single();
  if (error?.code === "23505") {
    throw new HttpError(409, "One attempt is allowed. Reload to resume or view your result.");
  }
  if (error || !attempt) throw new HttpError(500, "Could not start this test.");
  return sendJson(res, 201, {
    attemptId: attempt.id, startedAt: attempt.started_at, expiresAt: attempt.expires_at,
  });
});

export const resumeTest = handler("POST", async (req, res, user, supabase) => {
  const { attemptId, testId } = req.body || {};
  if ((attemptId === undefined) === (testId === undefined)) {
    throw new HttpError(400, "Provide either a test ID or an attempt ID.");
  }
  const query = supabase.from("exambyte_test_attempts")
    .select("id,test_id,started_at,expires_at,submitted_at,answers,visited,reviewed")
    .eq("user_id", user.id);
  const { data, error } = attemptId !== undefined
    ? await query.eq("id", requireAttemptId(attemptId)).maybeSingle()
    : await query.eq("test_id", requireTestId(testId)).maybeSingle();
  if (error) throw new HttpError(500, "Could not restore your attempt.");
  if (!data) throw new HttpError(404, "Test attempt not found.");
  return sendJson(res, 200, {
    attemptId: data.id, testId: data.test_id,
    startedAt: data.started_at, expiresAt: data.expires_at,
    submittedAt: data.submitted_at,
    answers: data.answers || {}, visited: data.visited || {}, reviewed: data.reviewed || {},
  });
});

export const listAttemptStatuses = handler("GET", async (req, res, user, supabase) => {
  const tierId = req.query?.tierId;
  if (typeof tierId !== "string" || !/^[a-z0-9-]{1,80}$/.test(tierId)) {
    throw new HttpError(400, "Invalid tier.");
  }

  const { data: tests, error: testsError } = await supabase
    .from("exambyte_tests").select("id")
    .eq("tier_id", tierId).eq("is_published", true);
  if (testsError) throw new HttpError(500, "Could not check available tests.");
  if (!tests?.length) return sendJson(res, 200, { attempts: [] });

  const { data: attempts, error: attemptsError } = await supabase
    .from("exambyte_test_attempts")
    .select("test_id,expires_at,submitted_at,started_at")
    .eq("user_id", user.id)
    .in("test_id", tests.map((test) => test.id))
    .order("started_at", { ascending: false });
  if (attemptsError) throw new HttpError(500, "Could not check your attempts.");

  const latest = new Map();
  const now = Date.now();
  for (const attempt of attempts || []) {
    if (!latest.has(attempt.test_id)) {
      latest.set(attempt.test_id, {
        testId: attempt.test_id,
        status: attempt.submitted_at || Date.parse(attempt.expires_at) <= now
          ? "completed" : "active",
      });
    }
  }
  return sendJson(res, 200, { attempts: [...latest.values()] });
});

export const saveTestResponse = handler("POST", async (req, res, user, supabase) => {
  const { attemptId, questionId, updateAnswer, selectedOption, markReview } = req.body || {};
  requireAttemptId(attemptId);
  if (
    typeof questionId !== "string" || !UUID.test(questionId) ||
    typeof updateAnswer !== "boolean" ||
    (updateAnswer && selectedOption !== null &&
      (!Number.isInteger(selectedOption) || selectedOption < 0 || selectedOption > 3)) ||
    (markReview !== null && typeof markReview !== "boolean")
  ) throw new HttpError(400, "Invalid response.");
  await ownedAttempt(supabase, user.id, attemptId);
  const { data, error } = await supabase.rpc("exambyte_save_test_response_v2", {
    p_attempt_id: attemptId, p_question_id: questionId,
    p_update_answer: updateAnswer,
    p_selected_option: updateAnswer ? selectedOption : null,
    p_mark_review: markReview,
  });
  if (error) throw new HttpError(500, "Could not save your response.");
  if (data !== true) throw new HttpError(409, "This section or attempt has ended.");
  return sendJson(res, 200, { saved: true });
});

export const getActiveSection = handler("POST", async (req, res, user, supabase) => {
  const attempt = await ownedAttempt(supabase, user.id, req.body?.attemptId);
  const definition = await loadTestDefinition(supabase, attempt.test_id);
  const now = Date.now();
  const started = Date.parse(attempt.started_at);
  if (attempt.submitted_at || !Number.isFinite(started) || now < started ||
    now >= Date.parse(attempt.expires_at)) {
    throw new HttpError(409, "This attempt is no longer active.");
  }
  let questionCursor = 0;
  let elapsedMinutes = 0;
  for (const [index, rule] of definition.sections.entries()) {
    const end = elapsedMinutes + rule.time_limit_minutes;
    if (now - started < end * 60_000) {
      const questions = definition.questions.slice(questionCursor, questionCursor + rule.question_count);
      return sendJson(res, 200, {
        sectionIndex: index, sectionName: rule.section_name,
        questions: questions.map((question) => ({
          ...publicQuestion(question), questionNumber: question.question_number,
        })),
      });
    }
    elapsedMinutes = end;
    questionCursor += rule.question_count;
  }
  throw new HttpError(409, "This attempt is no longer active.");
});

export const submitTest = handler("POST", async (req, res, user, supabase) => {
  const attempt = await ownedAttempt(supabase, user.id, req.body?.attemptId);
  // A student can still reopen a completed report if this test is later unpublished.
  // Ownership and database-enforced expiry are checked before answers are returned.
  const definition = await loadTestDefinition(supabase, attempt.test_id, { allowUnpublished: true });
  // The database clock decides expiry and atomically freezes answers.
  const { data: finished, error } = await supabase.rpc("exambyte_finish_test_attempt_v2", {
    p_attempt_id: attempt.id,
  });
  if (error) throw new HttpError(500, "Could not finish your attempt.");
  const completed = Array.isArray(finished) ? finished[0] : null;
  if (!completed) throw new HttpError(409, "Results are available when time is over.");
  if (completed.test_id !== definition.test.id) {
    throw new HttpError(500, "Attempt and test do not match.");
  }
  return sendJson(res, 200, calculateResult(definition, completed.answers));
});
